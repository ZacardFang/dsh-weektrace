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

async function readTitleIndex(file) {
  const titles = new Map()
  let raw
  try {
    raw = await fsp.readFile(file, 'utf8')
  } catch {
    return titles
  }
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    try {
      const row = JSON.parse(line)
      if (row?.id && row.thread_name) titles.set(row.id, row.thread_name)
    } catch {
      // A malformed index line must not hide the session files themselves.
    }
  }
  return titles
}

function blocksText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .filter((block) => block && typeof block.text === 'string' && block.type !== 'input_image')
    .map((block) => block.text)
    .join('\n')
}

function userPromptFromContent(content) {
  let value = cleanText(blocksText(content))
  const marker = value.match(/(?:^|\n)#+\s*My request:\s*([\s\S]+)$/i)
  if (marker) value = cleanText(marker[1])
  if (!value || /^<environment_context>|^<permissions instructions>/i.test(value)) return ''
  return clip(value, 180)
}

function isNonUserThread(meta) {
  if (meta.thread_source && meta.thread_source !== 'user') return true
  const src = meta.source
  if (src && typeof src === 'object' && (src.subagent || src.thread_spawn)) return true
  return false
}

function isToolCallPayload(payload) {
  if (!payload || typeof payload.type !== 'string') return false
  if (payload.type === 'custom_tool_call' || payload.type === 'function_call') return true
  return payload.type.endsWith('_call') && !payload.type.endsWith('_output')
}

function toolArgs(payload) {
  if (typeof payload.input === 'string') return payload.input
  if (payload.arguments !== undefined) return payload.arguments
  if (payload.action !== undefined) return payload.action
  return ''
}

function isToolFailure(payload) {
  if (!payload || payload.is_error !== true && payload.status !== 'failed' && !payload.error) return false
  return true
}

function newAccumulator(meta, rootKey) {
  return {
    id: rootKey,
    metaId: meta.id,
    title: '',
    cwd: meta.cwd || '',
    createdAt: meta.timestamp ? Date.parse(meta.timestamp) : null,
    originator: meta.originator || null,
    cliVersion: meta.cli_version || null,
    seenCalls: new Set(),
    seenUsers: new Set(),
    seenAssistant: new Set(),
    seenTurn: new Set(),
    toolCalls: 0,
    toolFailures: 0,
    toolNames: {},
    toolEvents: [],
    userPrompts: [],
    assistantMessages: [],
    files: new Set(),
    turnIds: new Set(),
    lastTurnReason: null,
    lastText: '',
    lastTextAt: 0,
    firstAt: null,
    lastAt: null,
    firstSeq: null,
    lastSeq: null,
  }
}

function touch(acc, time, ordinal) {
  if (Number.isFinite(time)) {
    if (acc.firstAt === null || time < acc.firstAt) acc.firstAt = time
    if (acc.lastAt === null || time > acc.lastAt) acc.lastAt = time
  }
  if (Number.isFinite(ordinal)) {
    if (acc.firstSeq === null || ordinal < acc.firstSeq) acc.firstSeq = ordinal
    if (acc.lastSeq === null || ordinal > acc.lastSeq) acc.lastSeq = ordinal
  }
}

async function scanFile(file, { startMs, endMs, accumulators, titles, warnings, counters }) {
  const stream = fs.createReadStream(file, { encoding: 'utf8' })
  const lines = readline.createInterface({ input: stream, crlfDelay: Infinity })
  let first = true
  let meta = null
  let acc = null
  let badLines = 0
  try {
    for await (const line of lines) {
      if (!line.trim()) continue
      let item
      try {
        item = JSON.parse(line)
      } catch {
        badLines += 1
        continue
      }
      if (first) {
        first = false
        if (item.type !== 'session_meta' || !item.payload) break
        meta = item.payload
        if (isNonUserThread(meta)) {
          counters.skipped += 1
          break
        }
        const rootKey = meta.session_id || meta.id
        if (!rootKey) break
        acc = accumulators.get(rootKey)
        if (!acc) {
          acc = newAccumulator(meta, rootKey)
          acc.title = titles.get(rootKey) || titles.get(meta.id) || ''
          accumulators.set(rootKey, acc)
        }
        continue
      }
      if (!acc) break
      const time = Date.parse(item.timestamp)
      if (!Number.isFinite(time)) continue
      if (time >= endMs) break
      if (time < startMs) continue
      const payload = item.payload || {}
      touch(acc, time, Number.isFinite(item.ordinal) ? item.ordinal : null)
      counters.sawWindowEvent = true

      if (item.type === 'event_msg') {
        const type = payload.type || ''
        if (type === 'task_started') {
          const turnId = payload.turn_id || payload.root_turn_id || payload.started_at
          if (turnId !== undefined) acc.seenTurn.add(String(turnId))
          acc.turnIds.add(String(turnId ?? type))
        } else if (type === 'task_complete') {
          acc.lastTurnReason = 'completed'
          if (typeof payload.last_agent_message === 'string' && (!acc.lastText || acc.lastTextAt <= time)) {
            acc.lastText = payload.last_agent_message
            acc.lastTextAt = time
          }
        } else if (type === 'turn_aborted') {
          acc.lastTurnReason = 'aborted'
        } else if (/error|failed/i.test(type) && !/complete/i.test(type)) {
          acc.lastTurnReason = 'error'
        }
        continue
      }
      if (item.type !== 'response_item') continue

      if (payload.type === 'message' && payload.role === 'user') {
        const key = payload.id || `user-${item.ordinal}`
        if (acc.seenUsers.has(key)) continue
        acc.seenUsers.add(key)
        const prompt = userPromptFromContent(payload.content)
        if (prompt) acc.userPrompts.push(prompt)
        continue
      }
      if (payload.type === 'message' && payload.role === 'assistant') {
        const key = payload.id || `assistant-${item.ordinal}`
        if (acc.seenAssistant.has(key)) continue
        acc.seenAssistant.add(key)
        const text = blocksText(payload.content).trim()
        if (text) {
          acc.assistantMessages.push({ turn: payload.id || item.ordinal, time, text, phase: payload.phase || null })
          if (time >= acc.lastTextAt) {
            acc.lastText = text
            acc.lastTextAt = time
          }
        }
        continue
      }
      if (isToolCallPayload(payload)) {
        const key = payload.call_id || payload.id || `call-${item.ordinal}`
        if (acc.seenCalls.has(key)) continue
        acc.seenCalls.add(key)
        const name = String(payload.name || payload.type.replace(/_call$/, '') || 'tool')
        const args = toolArgs(payload)
        acc.toolCalls += 1
        acc.toolNames[name] = (acc.toolNames[name] || 0) + 1
        for (const modified of collectModifiedFiles(name, args, acc.cwd)) acc.files.add(modified)
        const turnId = String(payload.internal_chat_message_metadata_passthrough?.turn_id || payload.call_id || key)
        acc.toolEvents.push({ time, turnId })
        continue
      }
      if (payload.type?.endsWith('_call_output') && isToolFailure(payload)) {
        acc.toolFailures += 1
      }
    }
  } finally {
    lines.close()
    stream.destroy()
  }
  if (badLines) {
    warnings.push({
      source: 'codex',
      sessionId: meta?.id || path.basename(file),
      message: `${badLines} 行记录无法解析，已跳过。`,
    })
  }
}

function finalizeAcc(acc, { weekStart, timeZone, nowMs, startMs, endMs }) {
  const daily = emptyDaily(weekStart)
  const dayTurnKeys = new Set()
  for (const event of acc.toolEvents) {
    const day = dayOf(event.time, timeZone)
    const key = `${day}|${event.turnId}`
    if (!dayTurnKeys.has(key)) {
      dayTurnKeys.add(key)
      bumpDaily(daily, event.time, timeZone, 0, 1)
    }
    bumpDaily(daily, event.time, timeZone, 1, 0)
  }
  const lastText = cleanText(acc.lastText)
  const lastTurnReason = acc.lastTurnReason === 'error'
    ? 'error'
    : (acc.lastTurnReason === 'aborted' ? 'aborted' : 'completed')
  const status = suggestStatus({ lastTurnReason, lastText })
  const finalMessages = acc.assistantMessages.filter((message) => message.phase === 'final_answer')
  const messages = finalMessages.length ? finalMessages : acc.assistantMessages
  const progress = extractHighlights(messages)
  const turns = acc.seenTurn.size || new Set(acc.toolEvents.map((event) => event.turnId)).size || acc.userPrompts.length
  const toolNames = toolList(acc.toolNames, 12)
  const filesModified = [...acc.files].slice(0, 30)
  const stats = {
    turns,
    toolCalls: acc.toolCalls,
    toolFailures: acc.toolFailures,
    activeDays: new Set(acc.toolEvents.map((event) => dayOf(event.time, timeZone))).size,
    filesModified: acc.files.size,
  }
  const title = acc.title || acc.userPrompts[0] || `${projectFromCwd(acc.cwd)} 的 Codex 会话`
  const item = makeSourceItem({
    source: 'codex',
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
      toolNames,
      filesModified,
      userPrompts: acc.userPrompts.slice(0, 4),
      assistantExcerpt: lastText,
      lastTurnReason,
      extra: {
        originator: acc.originator,
        cliVersion: acc.cliVersion,
        threadSource: 'user',
      },
    },
  })
  return { item, daily, toolTotals: toolNames }
}

/**
 * Codex rollout JSONL files. A root thread may span more than one rollout
 * file, so files are folded by session id and tool call ids are deduplicated.
 * Subagent and guardian-review rollouts are never separate work items.
 */
export async function discoverCodex({ weekStart, startMs, endMs, timeZone, nowMs, homeDir, roots }) {
  const rootDirs = roots || [path.join(homeDir, '.codex', 'sessions'), path.join(homeDir, '.codex', 'archived_sessions')]
  const present = rootDirs.filter((dir) => fs.existsSync(dir))
  if (!present.length) {
    return {
      source: 'codex', sourceName: SOURCE_NAMES.codex, available: false, items: [], warnings: [],
      stats: { scanned: 0, candidates: 0, included: 0, skipped: 0, tooNew: 0, daily: [], toolTotals: [] },
    }
  }
  const files = []
  for (const dir of present) await walkJsonl(dir, files)
  const titles = await readTitleIndex(path.join(homeDir, '.codex', 'session_index.jsonl'))
  const accumulators = new Map()
  const warnings = []
  const counters = { skipped: 0 }
  let scannedFiles = 0
  for (const file of files) {
    let stat
    try {
      stat = await fsp.stat(file)
    } catch {
      continue
    }
    if (stat.mtimeMs < startMs) continue
    const marker = /rollout-(\d{4}-\d{2}-\d{2})T/.exec(path.basename(file))
    if (marker) {
      const startOfDay = Math.floor(Date.parse(`${marker[1]}T23:59:59.999Z`) / 1000)
      const markerTime = Date.parse(`${marker[1]}T00:00:00Z`)
      if (Number.isFinite(markerTime) && markerTime > endMs + 86_400_000) continue
    }
    scannedFiles += 1
    try {
      await scanFile(file, { startMs, endMs, accumulators, titles, warnings, counters })
    } catch (error) {
      warnings.push({ source: 'codex', sessionId: path.basename(file), message: clip(cleanText(error?.message ?? error), 200) })
    }
  }
  const rootsWithTools = [...accumulators.values()].filter((acc) => acc.toolCalls > 0 && acc.firstAt !== null)
  const daily = emptyDaily(weekStart)
  const combinedTools = {}
  const items = []
  for (const acc of rootsWithTools) {
    const built = finalizeAcc(acc, { weekStart, timeZone, nowMs, startMs, endMs })
    items.push(built.item)
    for (const day of built.daily) {
      const existing = daily.find((entry) => entry.date === day.date)
      if (existing) {
        existing.toolCalls += day.toolCalls
        existing.turns += day.turns
      }
    }
    for (const tool of built.toolTotals) combinedTools[tool.name] = (combinedTools[tool.name] || 0) + tool.count
  }
  items.sort((a, b) => b.evidence.sessions[0].lastAt.localeCompare(a.evidence.sessions[0].lastAt))
  return {
    source: 'codex',
    sourceName: SOURCE_NAMES.codex,
    available: true,
    items,
    warnings: warnings.slice(0, 12),
    stats: {
      scanned: accumulators.size,
      candidates: rootsWithTools.length,
      included: items.length,
      skipped: counters.skipped,
      tooNew: 0,
      filesRead: scannedFiles,
      daily,
      toolTotals: toolList(combinedTools, 12),
    },
  }
}
