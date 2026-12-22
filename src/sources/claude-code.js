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
  unavailableSource,
} from './common.js'

async function projectFiles(dir, out) {
  let entries
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const child = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'subagents') await projectFiles(child, out)
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) out.push(child)
  }
}

function contentText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content.filter((block) => block && block.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('\n')
}

function promptText(content) {
  const raw = typeof content === 'string'
    ? content
    : (Array.isArray(content) ? content.filter((block) => block && block.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('\n') : '')
  return clip(cleanText(raw.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')), 180)
}

async function readClaudeFile(file, { startMs, endMs, timeZone, weekStart, daily, warnings, counters }) {
  const base = path.basename(file, '.jsonl')
  const stream = fs.createReadStream(file, { encoding: 'utf8' })
  const lines = readline.createInterface({ input: stream, crlfDelay: Infinity })
  const acc = {
    id: base,
    cwd: '',
    createdAt: null,
    title: '',
    prompts: [],
    assistantMessages: [],
    toolCounts: {},
    modifiedFiles: new Set(),
    toolCalls: 0,
    toolFailures: 0,
    toolTimes: [],
    userTimes: [],
    lastText: '',
    lastTextAt: 0,
    firstSeq: null,
    lastSeq: null,
    firstAt: null,
    lastAt: null,
    seenToolIds: new Set(),
    seenUsers: new Set(),
    seenAssistant: new Set(),
    turns: 0,
  }
  let seenAny = false
  let badLines = 0
  const touch = (time, seq) => {
    if (!Number.isFinite(time)) return
    if (acc.firstAt === null || time < acc.firstAt) acc.firstAt = time
    if (acc.lastAt === null || time > acc.lastAt) acc.lastAt = time
    if (Number.isFinite(seq)) {
      if (acc.firstSeq === null || seq < acc.firstSeq) acc.firstSeq = seq
      if (acc.lastSeq === null || seq > acc.lastSeq) acc.lastSeq = seq
    }
  }
  try {
    for await (const line of lines) {
      if (!line.trim()) continue
      let item
      try { item = JSON.parse(line) } catch { badLines += 1; continue }
      if (item.isSidechain === true) continue
      const time = Date.parse(item.timestamp)
      if (Number.isFinite(time)) {
        if (time >= endMs) break
        if (time < startMs) continue
      } else continue
      if (item.sessionId) acc.id = item.sessionId
      if (item.cwd) acc.cwd = item.cwd
      if (!acc.createdAt && Number.isFinite(time)) acc.createdAt = time
      if (typeof item.summary === 'string' && item.summary.trim()) acc.title = item.summary.trim()
      if (typeof item.customTitle === 'string' && item.customTitle.trim()) acc.title = item.customTitle.trim()
      seenAny = true
      touch(time, Number.isFinite(item.sequence) ? item.sequence : null)
      const message = item.message
      if (!message || typeof message !== 'object') continue
      if (item.type === 'user' || message.role === 'user') {
        const key = item.uuid || `user-${time}`
        if (!acc.seenUsers.has(key)) {
          acc.seenUsers.add(key)
          const prompt = promptText(message.content)
          if (prompt) {
            acc.prompts.push(prompt)
            acc.turns += 1
            acc.userTimes.push(time)
            bumpDaily(daily, time, timeZone, 0, 1)
          }
        }
        if (Array.isArray(message.content)) {
          for (const block of message.content) {
            if (block?.type === 'tool_result' && (block.is_error === true || block.isError === true)) acc.toolFailures += 1
          }
        }
        continue
      }
      if (item.type !== 'assistant' && message.role !== 'assistant') continue
      const key = message.id || item.uuid || `assistant-${time}`
      if (!acc.seenAssistant.has(key)) {
        acc.seenAssistant.add(key)
        const text = contentText(message.content).trim()
        if (text) {
          acc.assistantMessages.push({ turn: key, time, text })
          if (time >= acc.lastTextAt) {
            acc.lastText = text
            acc.lastTextAt = time
          }
        }
      }
      if (Array.isArray(message.content)) {
        for (const block of message.content) {
          if (!block || block.type !== 'tool_use') continue
          const toolId = block.id || `${time}-${block.name}`
          if (acc.seenToolIds.has(toolId)) continue
          acc.seenToolIds.add(toolId)
          const name = String(block.name || 'tool')
          acc.toolCalls += 1
          acc.toolCounts[name] = (acc.toolCounts[name] || 0) + 1
          acc.toolTimes.push(time)
          bumpDaily(daily, time, timeZone, 1, 0)
          for (const file of collectModifiedFiles(name, block.input, acc.cwd)) acc.modifiedFiles.add(file)
        }
      }
    }
  } finally {
    lines.close()
    stream.destroy()
  }
  if (badLines) warnings.push({ source: 'claude-code', sessionId: base, message: `${badLines} 行记录无法解析，已跳过。` })
  if (!seenAny || !acc.toolCalls) return null
  const lastText = cleanText(acc.lastText)
  const status = suggestStatus({ lastTurnReason: 'completed', lastText })
  const progress = extractHighlights(acc.assistantMessages)
  const title = acc.title || acc.prompts[0] || `${projectFromCwd(acc.cwd)} 的 Claude Code 会话`
  const stats = {
    turns: acc.turns,
    toolCalls: acc.toolCalls,
    toolFailures: acc.toolFailures,
    activeDays: new Set(acc.toolTimes.map((time) => dayOf(time, timeZone))).size,
    filesModified: acc.modifiedFiles.size,
  }
  const item = makeSourceItem({
    source: 'claude-code',
    sessionId: acc.id,
    title,
    project: projectFromCwd(acc.cwd),
    status,
    progress,
    stats,
    nowMs: counters.nowMs,
    startMs: counters.startMs,
    endMs: counters.endMs,
    evidence: {
      cwd: acc.cwd,
      createdAt: acc.createdAt,
      firstSeq: acc.firstSeq,
      lastSeq: acc.lastSeq,
      firstAt: acc.firstAt,
      lastAt: acc.lastAt,
      toolNames: toolList(acc.toolCounts, 12),
      filesModified: [...acc.modifiedFiles].slice(0, 30),
      userPrompts: acc.prompts.slice(0, 4),
      assistantExcerpt: lastText,
      lastTurnReason: 'completed',
      extra: { agent: 'Claude Code' },
    },
  })
  return item
}

export async function discoverClaudeCode({ weekStart, startMs, endMs, timeZone, nowMs, homeDir, root, env = process.env }) {
  const baseDir = root || path.join(env.CLAUDE_CONFIG_DIR || path.join(homeDir, '.claude'), 'projects')
  if (!fs.existsSync(baseDir)) {
    return {
      source: 'claude-code', sourceName: SOURCE_NAMES['claude-code'], available: true, items: [], warnings: [],
      stats: { scanned: 0, candidates: 0, included: 0, skipped: 0, tooNew: 0, daily: [], toolTotals: [] },
    }
  }
  const files = []
  await projectFiles(baseDir, files)
  const daily = emptyDaily(weekStart)
  const warnings = []
  const combinedTools = {}
  const items = []
  const counters = { startMs, endMs, nowMs, skipped: 0 }
  let scanned = 0
  for (const file of files) {
    if (file.includes(`${path.sep}subagents${path.sep}`)) continue
    let stat
    try { stat = await fsp.stat(file) } catch { continue }
    if (stat.mtimeMs < startMs) continue
    scanned += 1
    try {
      const item = await readClaudeFile(file, { startMs, endMs, timeZone, weekStart, daily, warnings, counters })
      if (item) {
        items.push(item)
        for (const tool of item.evidence.sessions[0].toolNames) combinedTools[tool.name] = (combinedTools[tool.name] || 0) + tool.count
      }
    } catch (error) {
      warnings.push({ source: 'claude-code', sessionId: path.basename(file), message: clip(cleanText(error?.message ?? error), 200) })
    }
  }
  items.sort((a, b) => b.evidence.sessions[0].lastAt.localeCompare(a.evidence.sessions[0].lastAt))
  return {
    source: 'claude-code',
    sourceName: SOURCE_NAMES['claude-code'],
    available: true,
    items,
    warnings: warnings.slice(0, 12),
    stats: {
      scanned,
      candidates: items.length,
      included: items.length,
      skipped: 0,
      tooNew: 0,
      daily,
      toolTotals: toolList(combinedTools, 12),
    },
  }
}
