import fs from 'node:fs'
import path from 'node:path'
import {
  cleanText,
  clip,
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

function parseDbTime(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return null
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})?$/.exec(raw)
  if (match) {
    const fraction = (match[3] || '').padEnd(3, '0').slice(0, 3)
    const zone = match[4] ? (match[4].length === 5 ? `${match[4].slice(0, 3)}:${match[4].slice(3)}` : match[4]) : 'Z'
    const ms = Date.parse(`${match[1]}T${match[2]}.${fraction}${zone}`)
    if (Number.isFinite(ms)) return ms
  }
  const fallback = Date.parse(raw.replace(' ', 'T'))
  return Number.isFinite(fallback) ? fallback : null
}

function asciiRuns(buffer) {
  const text = Buffer.from(buffer || []).toString('latin1')
  const runs = []
  let current = ''
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    if (code >= 32 && code <= 126) current += text[i]
    else {
      if (current.length >= 3) runs.push(current)
      current = ''
    }
  }
  if (current.length >= 3) runs.push(current)
  return runs
}

function antigravityTool(payload) {
  const runs = asciiRuns(payload)
  const callIndex = runs.findIndex((run) => /call_\d+/.test(run))
  let name = null
  if (callIndex >= 0) {
    for (const run of runs.slice(callIndex + 1, callIndex + 5)) {
      const match = run.match(/^[a-z][a-z0-9_.-]{1,40}/)
      if (match && match[0] !== 'call') {
        name = match[0]
        break
      }
      if (/^[a-z][a-z0-9_]{2,40}$/.test(run) && !run.startsWith('call_')) {
        name = run
        break
      }
    }
  }
  const latin = Buffer.from(payload || []).toString('latin1')
  const created = /Created At: (20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d))/.exec(latin)
  return {
    name: name || 'tool',
    at: created ? Date.parse(created[1]) : null,
  }
}

function workspaceInfo(raw) {
  let value = raw
  if (typeof raw === 'string') {
    try { value = JSON.parse(raw) } catch { value = [raw] }
  }
  const first = Array.isArray(value) ? value[0] : value
  if (typeof first !== 'string' || !first) return { cwd: null, project: '本机' }
  let cwd = first
  try {
    if (first.startsWith('file://')) cwd = decodeURIComponent(new URL(first).pathname)
  } catch {
    cwd = first
  }
  return { cwd, project: projectFromCwd(cwd) }
}

function progressFromAgentBody(agentBody) {
  const text = String(agentBody || '').trim()
  if (!text) return []
  const paragraphs = text.split(/\n\s*\n/).map((part) => part.trim()).filter((part) => part && !/^```/.test(part))
  const tail = paragraphs.slice(-18)
  const extracted = extractHighlights(tail.map((part, index) => ({ turn: index, text: part })))
  if (extracted.length) return extracted.slice(0, 4)
  const last = cleanText(paragraphs[paragraphs.length - 1] || '')
  return last ? [clip(last, 180)] : []
}

function emptyStats() {
  return { scanned: 0, candidates: 0, included: 0, skipped: 0, tooNew: 0, daily: [], toolTotals: [], note: 'summary-fts' }
}

/**
 * Antigravity keeps summaries and indexed conversation bodies in
 * conversation_summaries.db, with per-step protobuf records in
 * conversations/<id>.db. The adapter reads both, never writes them.
 */
export async function discoverAntigravity({ weekStart, startMs, endMs, timeZone, nowMs, homeDir, root }) {
  const baseDir = root || path.join(homeDir, '.gemini', 'antigravity')
  const summariesPath = path.join(baseDir, 'conversation_summaries.db')
  const conversationsDir = path.join(baseDir, 'conversations')
  if (!fs.existsSync(summariesPath)) return unavailableSource('antigravity')
  let sqlite
  try {
    sqlite = await import('node:sqlite')
  } catch (error) {
    return {
      source: 'antigravity', sourceName: SOURCE_NAMES.antigravity, available: true, items: [],
      warnings: [{ source: 'antigravity', sessionId: null, message: `当前 Node 不支持 node:sqlite：${String(error?.message || error)}` }],
      stats: emptyStats(),
    }
  }
  let summariesDb = null
  const warnings = []
  const daily = emptyDaily(weekStart)
  const combinedToolCounts = {}
  const items = []
  let rootRows = []
  let skipped = 0
  let candidates = 0
  let scanned = 0
  try {
    summariesDb = new sqlite.DatabaseSync(summariesPath, { readOnly: true })
    const summaries = summariesDb.prepare(`
      select conversation_id, title, step_count, last_modified_time, last_user_input_time,
             workspace_uris, status, source, agent_name, parent_conversation_id, nesting_depth
      from conversation_summaries
    `).all()
    rootRows = summaries.filter((row) => !row.parent_conversation_id && !(Number(row.nesting_depth) > 0))
    skipped = summaries.length - rootRows.length
    scanned = rootRows.length
    for (const summary of rootRows) {
      const lastModified = parseDbTime(summary.last_modified_time)
      if (lastModified !== null && lastModified < startMs) continue
      candidates += 1
      const id = summary.conversation_id
      const convPath = path.join(conversationsDir, `${id}.db`)
      let convDb = null
      try {
        let userSteps = 0
        let allTools = 0
        let allToolFailures = 0
        const toolRows = []
        if (fs.existsSync(convPath)) {
          convDb = new sqlite.DatabaseSync(convPath, { readOnly: true })
          const counts = convDb.prepare('select step_type, status, count(*) as n from steps group by step_type, status').all()
          for (const row of counts) {
            if (Number(row.step_type) === 14) userSteps += Number(row.n)
            if (Number(row.step_type) === 132) {
              allTools += Number(row.n)
              if (Number(row.status) !== 3) allToolFailures += Number(row.n)
            }
          }
          const rows = convDb.prepare('select idx, status, step_payload from steps where step_type = 132 order by idx').all()
          for (const row of rows) {
            const tool = antigravityTool(row.step_payload)
            toolRows.push({ ...tool, status: Number(row.status), idx: row.idx })
          }
        }
        const hasTimes = toolRows.some((row) => Number.isFinite(row.at))
        const inWindow = toolRows.filter((row) => Number.isFinite(row.at) && row.at >= startMs && row.at < endMs)
        const summaryInWindow = lastModified !== null && lastModified >= startMs && lastModified < endMs
        let activeRows
        if (hasTimes) activeRows = inWindow
        else if (summaryInWindow) activeRows = toolRows.map((row) => ({ ...row, at: lastModified }))
        else activeRows = []
        if (!activeRows.length) continue

        const toolNames = {}
        let toolFailures = 0
        const dates = new Set()
        for (const row of activeRows) {
          toolNames[row.name] = (toolNames[row.name] || 0) + 1
          if (row.status !== 3) toolFailures += 1
          const day = dayOf(row.at, timeZone)
          dates.add(day)
          bumpDaily(daily, row.at, timeZone, 1, 0)
        }
        for (const [name, count] of Object.entries(toolNames)) combinedToolCounts[name] = (combinedToolCounts[name] || 0) + count
        const turnCount = userSteps || new Set(activeRows.map((row) => dayOf(row.at, timeZone))).size || 1
        const dailyFirst = activeRows.reduce((min, row) => Math.min(min, row.at), Infinity)
        bumpDaily(daily, Number.isFinite(dailyFirst) ? dailyFirst : (lastModified || startMs), timeZone, 0, turnCount)

        let userBody = ''
        let agentBody = ''
        let firstSeq = null
        let lastSeq = null
        try {
          const chunks = summariesDb.prepare(`
            select chunk_index, chunk_first_step, chunk_last_step, user_body, agent_body
            from conversations_fts where conversation_id = ? and chunk_index >= 0 order by chunk_index
          `).all(id)
          userBody = chunks.map((chunk) => chunk.user_body || '').join('\n\n')
          agentBody = chunks.map((chunk) => chunk.agent_body || '').join('\n\n')
          for (const chunk of chunks) {
            if (chunk.chunk_first_step !== null && chunk.chunk_first_step !== undefined) {
              firstSeq = firstSeq === null ? Number(chunk.chunk_first_step) : Math.min(firstSeq, Number(chunk.chunk_first_step))
            }
            if (chunk.chunk_last_step !== null && chunk.chunk_last_step !== undefined) {
              lastSeq = lastSeq === null ? Number(chunk.chunk_last_step) : Math.max(lastSeq, Number(chunk.chunk_last_step))
            }
          }
        } catch (error) {
          warnings.push({ source: 'antigravity', sessionId: id, message: `摘要索引不可读：${clip(cleanText(error?.message ?? error), 180)}` })
        }
        const workspace = workspaceInfo(summary.workspace_uris)
        const tail = agentBody.slice(-7000)
        const lastText = cleanText(tail)
        const progress = progressFromAgentBody(agentBody)
        const summaryStatus = String(summary.status || '')
        const lastTurnReason = /fail|error|abort/i.test(summaryStatus) ? 'error' : 'completed'
        const status = suggestStatus({ lastTurnReason, lastText })
        const times = activeRows.map((row) => row.at).filter(Number.isFinite)
        const activeDays = dates.size
        const stats = {
          turns: turnCount,
          toolCalls: activeRows.length,
          toolFailures,
          activeDays,
          filesModified: 0,
        }
        const title = cleanText(summary.title || '') || cleanText(userBody).slice(0, 80) || `${workspace.project} 的 Antigravity 会话`
        items.push(makeSourceItem({
          source: 'antigravity',
          sessionId: id,
          title,
          project: workspace.project,
          status,
          progress,
          stats,
          nowMs,
          startMs,
          endMs,
          evidence: {
            cwd: workspace.cwd,
            createdAt: null,
            firstSeq,
            lastSeq,
            firstAt: times.length ? Math.min(...times) : startMs,
            lastAt: times.length ? Math.max(...times) : (lastModified || endMs - 1),
            toolNames: toolList(toolNames, 12),
            filesModified: [],
            userPrompts: userBody ? [clip(cleanText(userBody), 1800)] : [],
            assistantExcerpt: lastText,
            lastTurnReason,
            extra: {
              stepCount: Number(summary.step_count) || allTools + userSteps,
              conversationStatus: summary.status || null,
              agentName: summary.agent_name || null,
              sourceGranularity: hasTimes ? 'tool-step timestamps' : 'conversation last-modified',
            },
          },
        }))
      } catch (error) {
        warnings.push({ source: 'antigravity', sessionId: id, message: clip(cleanText(error?.message ?? error), 200) })
      } finally {
        try { convDb?.close() } catch { /* best-effort close */ }
      }
    }
    items.sort((a, b) => b.evidence.sessions[0].lastAt.localeCompare(a.evidence.sessions[0].lastAt))
    return {
      source: 'antigravity',
      sourceName: SOURCE_NAMES.antigravity,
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
        toolTotals: toolList(combinedToolCounts, 12),
        note: 'summary-fts',
      },
    }
  } catch (error) {
    return {
      source: 'antigravity', sourceName: SOURCE_NAMES.antigravity, available: true, items: [],
      warnings: [{ source: 'antigravity', sessionId: null, message: clip(cleanText(error?.message ?? error), 240) }],
      stats: emptyStats(),
    }
  } finally {
    try { summariesDb?.close() } catch { /* best-effort close */ }
  }
}
