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

const TEXT_BLOCKS = new Set(['input_text', 'output_text', 'text'])
const TOOL_BLOCKS = new Set(['tool_use', 'tool_call', 'function_call'])
const RESULT_BLOCKS = new Set(['tool_result', 'function_call_output'])
const SKIP_DIRS = new Set(['.file-rollback', 'editor-sdk-sandbox-ws', 'shell-snapshots'])

function emptyResult() {
  return {
    source: 'workbuddy',
    sourceName: SOURCE_NAMES.workbuddy,
    available: true,
    items: [],
    warnings: [],
    stats: { scanned: 0, candidates: 0, included: 0, skipped: 0, tooNew: 0, daily: [], toolTotals: [] },
  }
}

/** WorkBuddy desktop keeps its data in ~/.workbuddy (CN) or ~/.workbuddy-ai (international). */
export function workbuddyRoots({ homeDir, root, env = process.env } = {}) {
  if (root) return Array.isArray(root) ? root : [root]
  if (env.WORKBUDDY_CONFIG_DIR) return [env.WORKBUDDY_CONFIG_DIR]
  return [path.join(homeDir, '.workbuddy'), path.join(homeDir, '.workbuddy-ai')]
}

export function detectWorkBuddy({ homeDir, root, env = process.env } = {}) {
  return workbuddyRoots({ homeDir, root, env }).some((dir) => {
    try {
      return fs.existsSync(path.join(dir, 'projects')) || fs.existsSync(path.join(dir, 'workbuddy.db'))
    } catch {
      return false
    }
  })
}

async function collectFiles(dir, out) {
  let entries
  try { entries = await fsp.readdir(dir, { withFileTypes: true }) } catch { return }
  for (const entry of entries) {
    const child = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      await collectFiles(child, out)
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) out.push(child)
  }
}

/** Titles and cwd live in the SQLite session table; JSONL only carries the transcript. */
async function readSessionIndex(dbPath) {
  const index = new Map()
  if (!fs.existsSync(dbPath)) return index
  let sqlite
  try { sqlite = await import('node:sqlite') } catch { return index }
  let db = null
  try {
    db = new sqlite.DatabaseSync(dbPath, { readOnly: true })
    const rows = db.prepare('select id, custom_title, title, cwd, transport, deleted_at from sessions').all()
    for (const row of rows) {
      index.set(String(row.id), {
        title: cleanText(row.custom_title) || cleanText(row.title) || '',
        cwd: row.cwd || '',
        transport: row.transport || '',
        deleted: row.deleted_at != null && row.deleted_at !== -1,
      })
    }
  } catch {
    // An older WorkBuddy without this table still works from the JSONL files alone.
  } finally {
    try { db?.close() } catch {}
  }
  return index
}

function blockList(content) {
  if (typeof content === 'string') return [{ type: 'text', text: content }]
  return Array.isArray(content) ? content.filter((block) => block && typeof block === 'object') : []
}

function textFromBlocks(content) {
  return blockList(content)
    .filter((block) => TEXT_BLOCKS.has(block.type) && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
}

function promptText(content) {
  const raw = textFromBlocks(content).replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, ' ')
  const query = /<user_query>([\s\S]*?)<\/user_query>/.exec(raw)
  return clip(cleanText(query ? query[1] : raw), 180)
}

function parseTime(value) {
  if (value == null || value === '') return NaN
  if (typeof value === 'number') return value < 1e12 ? value * 1000 : value
  const text = String(value).trim()
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const numeric = Number(text)
    return numeric < 1e12 ? numeric * 1000 : numeric
  }
  return Date.parse(text)
}

async function readWorkBuddyFile(file, { startMs, endMs, timeZone, nowMs, daily, warnings, sessionIndex }) {
  const base = path.basename(file, '.jsonl')
  const meta = sessionIndex.get(base)
  const stream = fs.createReadStream(file, { encoding: 'utf8' })
  const lines = readline.createInterface({ input: stream, crlfDelay: Infinity })
  const acc = {
    id: base,
    cwd: meta?.cwd || '',
    title: meta?.title || '',
    createdAt: null,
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
  const touch = (time) => {
    if (!Number.isFinite(time)) return
    if (acc.firstAt === null || time < acc.firstAt) acc.firstAt = time
    if (acc.lastAt === null || time > acc.lastAt) acc.lastAt = time
  }
  try {
    for await (const line of lines) {
      if (!line.trim()) continue
      let item
      try { item = JSON.parse(line) } catch { badLines += 1; continue }
      if (!item || typeof item !== 'object') continue
      if (item.type === 'session-meta') {
        if (item.cwd) acc.cwd = item.cwd
        if (item.title && !acc.title) acc.title = cleanText(item.title)
        continue
      }
      if (item.type === 'ai-title') {
        const title = cleanText(item.title || item.text || item.content)
        if (title && !acc.title) acc.title = title
        continue
      }
      if (item.type !== 'message' && item.type !== 'reasoning') continue
      const time = parseTime(item.timestamp ?? item.createdAt ?? item.created_at)
      if (!Number.isFinite(time)) continue
      if (time >= endMs) continue
      if (time < startMs) continue
      seenAny = true
      touch(time)
      if (acc.createdAt === null) acc.createdAt = time
      if (item.type === 'reasoning') continue
      const content = item.content
      const blocks = blockList(content)
      if (item.role === 'user') {
        const key = item.id || `user-${time}`
        if (!acc.seenUsers.has(key)) {
          acc.seenUsers.add(key)
          const prompt = promptText(content)
          if (prompt) {
            acc.prompts.push(prompt)
            acc.turns += 1
            acc.userTimes.push(time)
            bumpDaily(daily, time, timeZone, 0, 1)
          }
        }
        for (const block of blocks) {
          if (RESULT_BLOCKS.has(block.type) && (block.is_error === true || block.isError === true)) acc.toolFailures += 1
        }
        continue
      }
      if (item.role === 'assistant') {
        const key = item.id || `assistant-${time}`
        if (!acc.seenAssistant.has(key)) {
          acc.seenAssistant.add(key)
          const text = textFromBlocks(content).trim()
          if (text) {
            acc.assistantMessages.push({ turn: key, time, text })
            if (time >= acc.lastTextAt) {
              acc.lastText = text
              acc.lastTextAt = time
            }
          }
        }
        for (const block of blocks) {
          if (!TOOL_BLOCKS.has(block.type)) continue
          const toolId = block.id || block.call_id || block.callId || `${time}-${block.name}`
          if (acc.seenToolIds.has(toolId)) continue
          acc.seenToolIds.add(toolId)
          const name = String(block.name || 'tool')
          acc.toolCalls += 1
          acc.toolCounts[name] = (acc.toolCounts[name] || 0) + 1
          acc.toolTimes.push(time)
          bumpDaily(daily, time, timeZone, 1, 0)
          for (const file of collectModifiedFiles(name, block.input ?? block.arguments, acc.cwd)) acc.modifiedFiles.add(file)
        }
      }
    }
  } finally {
    lines.close()
    stream.destroy()
  }
  if (badLines) warnings.push({ source: 'workbuddy', sessionId: base, message: `${badLines} 行记录无法解析，已跳过。` })
  if (!seenAny || !acc.toolCalls) return null
  const lastText = cleanText(acc.lastText)
  const status = suggestStatus({ lastTurnReason: 'completed', lastText })
  const progress = extractHighlights(acc.assistantMessages)
  const title = acc.title || acc.prompts[0] || `${projectFromCwd(acc.cwd)} 的 WorkBuddy 会话`
  const stats = {
    turns: acc.turns,
    toolCalls: acc.toolCalls,
    toolFailures: acc.toolFailures,
    activeDays: new Set(acc.toolTimes.map((time) => dayOf(time, timeZone))).size,
    filesModified: acc.modifiedFiles.size,
  }
  return makeSourceItem({
    source: 'workbuddy',
    sessionId: acc.id,
    title,
    project: projectFromCwd(acc.cwd),
    status,
    progress,
    stats,
    nowMs,
    startMs,
    endMs,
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
      extra: { agent: 'WorkBuddy' },
    },
  })
}

export async function discoverWorkBuddy({ weekStart, startMs, endMs, timeZone, nowMs, homeDir, root, env = process.env }) {
  const roots = workbuddyRoots({ homeDir, root, env })
  const daily = emptyDaily(weekStart)
  const warnings = []
  const combinedTools = {}
  const items = []
  const seenIds = new Set()
  let scanned = 0
  for (const base of roots) {
    const projectDir = path.join(base, 'projects')
    if (!fs.existsSync(projectDir)) continue
    const sessionIndex = await readSessionIndex(path.join(base, 'workbuddy.db'))
    const files = []
    await collectFiles(projectDir, files)
    for (const file of files) {
      const id = path.basename(file, '.jsonl')
      const meta = sessionIndex.get(id)
      if (meta?.deleted || meta?.transport === 'cloud') continue
      if (seenIds.has(id)) continue
      let stat
      try { stat = await fsp.stat(file) } catch { continue }
      if (stat.mtimeMs < startMs) continue
      scanned += 1
      try {
        const item = await readWorkBuddyFile(file, { startMs, endMs, timeZone, nowMs, daily, warnings, sessionIndex })
        if (item) {
          seenIds.add(id)
          items.push(item)
          for (const tool of item.evidence.sessions[0].toolNames) combinedTools[tool.name] = (combinedTools[tool.name] || 0) + tool.count
        }
      } catch (error) {
        warnings.push({ source: 'workbuddy', sessionId: id, message: clip(cleanText(error?.message ?? error), 200) })
      }
    }
  }
  items.sort((a, b) => b.evidence.sessions[0].lastAt.localeCompare(a.evidence.sessions[0].lastAt))
  return {
    source: 'workbuddy',
    sourceName: SOURCE_NAMES.workbuddy,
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
