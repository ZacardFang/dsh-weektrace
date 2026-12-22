import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import readline from 'node:readline'
import {
  cleanText,
  clip,
  collectModifiedFiles,
  dayOf,
  extractHighlights,
  suggestStatus,
} from '../discover.js'
import {
  SOURCE_NAMES,
  bumpDaily,
  emptyDaily,
  makeSourceItem,
  projectFromCwd,
  toolList,
} from './common.js'

async function walkJsonl(dir, out) {
  let entries
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const child = path.join(dir, entry.name)
    if (entry.isDirectory()) await walkJsonl(child, out)
    else if (entry.isFile() && entry.name.endsWith('.jsonl')) out.push(child)
  }
}

function piAgentDir(homeDir, env = {}) {
  return env.PI_CODING_AGENT_DIR || path.join(homeDir, '.pi', 'agent')
}

/** Session roots Pi would use, including its settings/env overrides. */
export function piSessionRoots({ homeDir, env = {}, root } = {}) {
  const roots = []
  if (root) roots.push(path.resolve(root))
  else {
    if (env.PI_CODING_AGENT_SESSION_DIR) roots.push(path.resolve(env.PI_CODING_AGENT_SESSION_DIR))
    const agentDir = piAgentDir(homeDir, env)
    try {
      const settings = JSON.parse(fs.readFileSync(path.join(agentDir, 'settings.json'), 'utf8'))
      if (typeof settings.sessionDir === 'string' && path.isAbsolute(settings.sessionDir)) roots.push(settings.sessionDir)
    } catch {
      // settings.json is optional and may be absent on a fresh install.
    }
    roots.push(path.join(agentDir, 'sessions'))
    roots.push(path.join(homeDir, '.pi', 'agent', 'sessions'))
  }
  return [...new Set(roots)]
}

export function detectPi({ homeDir, env = {}, root } = {}) {
  if (root && fs.existsSync(root)) return true
  if (fs.existsSync(piAgentDir(homeDir, env))) return true
  const roots = piSessionRoots({ homeDir, env })
  return roots.some((dir) => fs.existsSync(dir))
}

function contentText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content.filter((block) => block && block.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('\n')
}

async function readPiFile(file, { startMs, endMs, timeZone, weekStart, warnings, nowMs }) {
  const stream = fs.createReadStream(file, { encoding: 'utf8' })
  const lines = readline.createInterface({ input: stream, crlfDelay: Infinity })
  let header = null
  const entries = []
  const byId = new Map()
  let lastId = null
  let badLines = 0
  try {
    for await (const line of lines) {
      if (!line.trim()) continue
      let row
      try { row = JSON.parse(line) } catch { badLines += 1; continue }
      if (!header) {
        if (row.type !== 'session') break
        header = row
        continue
      }
      if (!row.id) continue
      const message = row.message || null
      let compact = null
      if (row.type === 'message' && message) {
        const toolCalls = []
        if (Array.isArray(message.content)) {
          for (const block of message.content) {
            if (block && block.type === 'toolCall') toolCalls.push({ id: block.id, name: block.name, args: block.arguments })
          }
        }
        compact = {
          role: message.role,
          text: contentText(message.content),
          toolCalls,
          isError: message.isError === true || message.isError === 'error',
          stopReason: message.stopReason || null,
        }
      }
      const entry = {
        id: row.id,
        parentId: row.parentId ?? null,
        type: row.type,
        timestamp: row.timestamp,
        name: typeof row.name === 'string' ? row.name : null,
        message: compact,
      }
      entries.push(entry)
      byId.set(entry.id, entry)
      lastId = entry.id
    }
  } finally {
    lines.close()
    stream.destroy()
  }
  if (badLines) warnings.push({ source: 'pi', sessionId: header?.id || path.basename(file), message: `${badLines} 行记录无法解析，已跳过。` })
  if (!header) return { skipped: 0 }
  if (header.parentSession) return { skipped: 1 }

  const branch = []
  const seen = new Set()
  let cursor = lastId
  while (cursor && byId.has(cursor) && !seen.has(cursor)) {
    seen.add(cursor)
    const entry = byId.get(cursor)
    branch.push(entry)
    cursor = entry.parentId
  }
  branch.reverse()

  const cwd = header.cwd || ''
  const title = [...branch].reverse().find((entry) => entry.type === 'session_info' && entry.name)?.name || ''
  const daily = emptyDaily(weekStart)
  const prompts = []
  const assistantMessages = []
  const toolCounts = {}
  const modifiedFiles = new Set()
  const toolTurnKeys = new Set()
  let toolCalls = 0
  let toolFailures = 0
  let userTurns = 0
  let firstAt = null
  let lastAt = null
  let firstSeq = null
  let lastSeq = null
  let lastText = ''
  let lastStopReason = null
  let sequence = 0
  for (const entry of branch) {
    sequence += 1
    const time = Date.parse(entry.timestamp)
    if (!Number.isFinite(time) || time >= endMs) continue
    if (time < startMs) continue
    if (firstAt === null || time < firstAt) firstAt = time
    if (lastAt === null || time > lastAt) lastAt = time
    firstSeq = firstSeq === null ? sequence : firstSeq
    lastSeq = sequence
    if (entry.type === 'message' && entry.message) {
      const m = entry.message
      if (m.role === 'user') {
        const prompt = clip(cleanText(m.text), 180)
        if (prompt) {
          prompts.push(prompt)
          userTurns += 1
          bumpDaily(daily, time, timeZone, 0, 1)
        }
      } else if (m.role === 'assistant') {
        if (m.text.trim()) {
          assistantMessages.push({ turn: sequence, time, text: m.text })
          lastText = m.text
        }
        lastStopReason = m.stopReason || null
        for (const call of m.toolCalls) {
          toolCalls += 1
          const name = String(call.name || 'tool')
          toolCounts[name] = (toolCounts[name] || 0) + 1
          toolTurnKeys.add(`${dayOf(time, timeZone)}|${entry.id}`)
          for (const file of collectModifiedFiles(name, call.args, cwd)) modifiedFiles.add(file)
          bumpDaily(daily, time, timeZone, 1, 0)
        }
      } else if (m.role === 'toolResult' && m.isError) {
        toolFailures += 1
      }
    }
  }
  if (firstAt === null || lastAt === null || !toolCalls) return { skipped: 0 }
  const turns = userTurns || new Set(toolTurnKeys).size || 1
  const lastTurnReason = lastStopReason === 'error' ? 'error' : (lastStopReason === 'aborted' ? 'aborted' : 'completed')
  const status = suggestStatus({ lastTurnReason, lastText })
  const progress = extractHighlights(assistantMessages)
  const stats = {
    turns,
    toolCalls,
    toolFailures,
    activeDays: new Set(branch.filter((entry) => {
      const time = Date.parse(entry.timestamp)
      return Number.isFinite(time) && time >= startMs && time < endMs && entry.message?.toolCalls?.length
    }).map((entry) => dayOf(Date.parse(entry.timestamp), timeZone))).size,
    filesModified: modifiedFiles.size,
  }
  const item = makeSourceItem({
    source: 'pi',
    sessionId: header.id || path.basename(file, '.jsonl'),
    title: title || prompts[0] || `${projectFromCwd(cwd)} 的 Pi 会话`,
    project: projectFromCwd(cwd),
    status,
    progress,
    stats,
    nowMs,
    startMs,
    endMs,
    evidence: {
      cwd,
      createdAt: Date.parse(header.timestamp) || null,
      firstSeq,
      lastSeq,
      firstAt,
      lastAt,
      toolNames: toolList(toolCounts, 12),
      filesModified: [...modifiedFiles].slice(0, 30),
      userPrompts: prompts.slice(0, 4),
      assistantExcerpt: lastText,
      lastTurnReason,
      extra: { sessionVersion: header.version, sourceFormat: 'pi-jsonl', file: path.basename(file) },
    },
  })
  return { item, daily, tools: toolList(toolCounts, 12), turns, skipped: 0 }
}

export async function discoverPi({ weekStart, startMs, endMs, timeZone, nowMs, homeDir, env = process.env, root }) {
  const roots = piSessionRoots({ homeDir, env, root })
  const files = []
  for (const dir of roots) await walkJsonl(dir, files)
  const unique = [...new Set(files)]
  if (!unique.length) {
    return {
      source: 'pi', sourceName: SOURCE_NAMES.pi, available: true, items: [], warnings: [],
      stats: { scanned: 0, candidates: 0, included: 0, skipped: 0, tooNew: 0, daily: [], toolTotals: [] },
    }
  }
  const daily = emptyDaily(weekStart)
  const combinedTools = {}
  const warnings = []
  const items = []
  let scanned = 0
  let skipped = 0
  let candidates = 0
  for (const file of unique) {
    let stat
    try { stat = await fsp.stat(file) } catch { continue }
    if (stat.mtimeMs < startMs) continue
    scanned += 1
    try {
      const result = await readPiFile(file, { startMs, endMs, timeZone, weekStart, warnings, nowMs })
      skipped += result.skipped || 0
      if (result.item) {
        candidates += 1
        items.push(result.item)
        for (const day of result.daily) {
          const bucket = daily.find((entry) => entry.date === day.date)
          if (bucket) {
            bucket.toolCalls += day.toolCalls
            bucket.turns += day.turns
          }
        }
        for (const tool of result.tools) combinedTools[tool.name] = (combinedTools[tool.name] || 0) + tool.count
      }
    } catch (error) {
      warnings.push({ source: 'pi', sessionId: path.basename(file), message: clip(cleanText(error?.message ?? error), 200) })
    }
  }
  items.sort((a, b) => b.evidence.sessions[0].lastAt.localeCompare(a.evidence.sessions[0].lastAt))
  return {
    source: 'pi',
    sourceName: SOURCE_NAMES.pi,
    available: true,
    items,
    warnings: warnings.slice(0, 12),
    stats: {
      scanned,
      candidates,
      included: items.length,
      skipped,
      tooNew: 0,
      daily,
      toolTotals: toolList(combinedTools, 12),
    },
  }
}
