import fs from 'node:fs'
import path from 'node:path'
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

function parseJson(value) {
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

function emptyResult(available, warning) {
  return {
    source: 'opencode',
    sourceName: SOURCE_NAMES.opencode,
    available,
    items: [],
    warnings: warning ? [{ source: 'opencode', sessionId: null, message: warning }] : [],
    stats: { scanned: 0, candidates: 0, included: 0, skipped: 0, tooNew: 0, daily: [], toolTotals: [] },
  }
}

/**
 * OpenCode's current SQLite store (session_v2 + session_message + session_part).
 * Root sessions become items; child sessions stay folded into their parent.
 */
export async function discoverOpenCode({ weekStart, startMs, endMs, timeZone, nowMs, homeDir, root }) {
  const dbPath = root || path.join(homeDir, '.local', 'share', 'opencode', 'opencode.db')
  if (!fs.existsSync(dbPath)) return unavailableSource('opencode')
  let sqlite
  try {
    sqlite = await import('node:sqlite')
  } catch (error) {
    return emptyResult(true, `当前 Node 不支持 node:sqlite：${String(error?.message || error)}`)
  }
  let db = null
  const warnings = []
  try {
    db = new sqlite.DatabaseSync(dbPath, { readOnly: true })
    const tables = new Set(db.prepare("select name from sqlite_master where type='table'").all().map((row) => row.name))
    if (!tables.has('session_v2') || !tables.has('session_message') || !tables.has('session_part')) {
      return emptyResult(true, 'OpenCode 数据库版本不包含 session_v2 会话表，已跳过这个来源。')
    }
    const sessions = db.prepare(`
      select id, parent_id, title, directory, agent, time_created, time_updated, time_archived
      from session_v2
      where time_updated >= ? and time_created < ?
      order by time_updated desc
    `).all(startMs, endMs)
    const roots = sessions.filter((session) => !session.parent_id)
    const skipped = sessions.length - roots.length
    const tooNew = roots.filter((session) => session.time_created >= endMs).length
    const daily = emptyDaily(weekStart)
    const toolTotals = {}
    const items = []
    let candidates = 0

    const toolStatement = db.prepare(`
      select p.message_id, p.ordinal, p.time_created, p.data, m.seq
      from session_part p join session_message m on m.id = p.message_id
      where p.session_id = ? and p.type = 'tool' and p.time_created >= ? and p.time_created < ?
      order by p.time_created, p.ordinal
    `)
    const userStatement = db.prepare(`
      select id, seq, time_created, data from session_message
      where session_id = ? and type = 'user' and time_created >= ? and time_created < ?
      order by time_created, seq
    `)
    const textStatement = db.prepare(`
      select m.id as message_id, m.seq, p.time_created, p.ordinal, p.data
      from session_part p join session_message m on m.id = p.message_id
      where p.session_id = ? and p.type = 'text' and m.type = 'assistant'
        and p.time_created >= ? and p.time_created < ?
      order by p.time_created, m.seq, p.ordinal
    `)
    const finishStatement = db.prepare(`
      select json_extract(data, '$.finish') as finish
      from session_message where session_id = ? and type = 'assistant'
      order by time_created desc, seq desc limit 1
    `)

    for (const session of roots) {
      const toolRows = toolStatement.all(session.id, startMs, endMs)
      if (!toolRows.length) continue
      candidates += 1
      const toolNames = {}
      const modifiedFiles = new Set()
      let toolFailures = 0
      let firstAt = null
      let lastAt = null
      let firstSeq = null
      let lastSeq = null
      const touch = (time, seq) => {
        const numeric = Number(time)
        if (Number.isFinite(numeric)) {
          if (firstAt === null || numeric < firstAt) firstAt = numeric
          if (lastAt === null || numeric > lastAt) lastAt = numeric
        }
        const s = Number(seq)
        if (Number.isFinite(s)) {
          if (firstSeq === null || s < firstSeq) firstSeq = s
          if (lastSeq === null || s > lastSeq) lastSeq = s
        }
      }
      for (const row of toolRows) {
        const part = parseJson(row.data)
        const name = String(part?.name || 'tool')
        toolNames[name] = (toolNames[name] || 0) + 1
        toolTotals[name] = (toolTotals[name] || 0) + 1
        if (part?.state?.status === 'error' || part?.state?.error) toolFailures += 1
        for (const file of collectModifiedFiles(name, part?.state?.input, session.directory)) modifiedFiles.add(file)
        touch(row.time_created, row.seq)
        bumpDaily(daily, Number(row.time_created), timeZone, 1, 0)
      }
      const userRows = userStatement.all(session.id, startMs, endMs)
      const userPrompts = []
      for (const row of userRows) {
        const data = parseJson(row.data)
        const prompt = clip(cleanText(data?.text ?? ''), 180)
        if (prompt) userPrompts.push(prompt)
        touch(row.time_created, row.seq)
        bumpDaily(daily, Number(row.time_created), timeZone, 0, 1)
      }
      const turns = userRows.length || 1
      if (!userRows.length) bumpDaily(daily, Number(toolRows[0].time_created), timeZone, 0, 1)
      const textRows = textStatement.all(session.id, startMs, endMs)
      const assistantMessages = []
      for (const row of textRows) {
        const part = parseJson(row.data)
        const text = String(part?.text || '').trim()
        if (text) assistantMessages.push({ turn: row.seq, time: Number(row.time_created), text })
        touch(row.time_created, row.seq)
      }
      if (firstAt === null || lastAt === null) continue
      const lastText = assistantMessages[assistantMessages.length - 1]?.text || ''
      const title = cleanText(session.title || '') || userPrompts[0] || `${projectFromCwd(session.directory)} 的会话`
      const lastFinish = finishStatement.get(session.id)?.finish || null
      const lastTurnReason = lastFinish === 'error' ? 'error' : 'completed'
      const status = suggestStatus({ lastTurnReason, lastText })
      const progress = extractHighlights(assistantMessages)
      const toolListForItem = toolList(toolNames, 12)
      const filesModified = [...modifiedFiles].slice(0, 30)
      const stats = {
        turns,
        toolCalls: toolRows.length,
        toolFailures,
        activeDays: new Set(toolRows.map((row) => dayOf(Number(row.time_created), timeZone))).size,
        filesModified: modifiedFiles.size,
      }
      items.push(makeSourceItem({
        source: 'opencode',
        sessionId: session.id,
        title,
        project: projectFromCwd(session.directory),
        status,
        progress,
        stats,
        nowMs,
        startMs,
        endMs,
        evidence: {
          cwd: session.directory,
          createdAt: session.time_created,
          firstSeq,
          lastSeq,
          firstAt,
          lastAt,
          toolNames: toolListForItem,
          filesModified,
          userPrompts: userPrompts.slice(0, 4),
          assistantExcerpt: lastText,
          lastTurnReason,
          extra: { agent: session.agent || null, finish: lastFinish, archived: Boolean(session.time_archived) },
        },
      }))
    }
    items.sort((a, b) => b.evidence.sessions[0].lastAt.localeCompare(a.evidence.sessions[0].lastAt))
    return {
      source: 'opencode',
      sourceName: SOURCE_NAMES.opencode,
      available: true,
      items,
      warnings,
      stats: {
        scanned: roots.length,
        candidates,
        included: items.length,
        skipped,
        tooNew,
        daily,
        toolTotals: toolList(toolTotals, 12),
      },
    }
  } catch (error) {
    return {
      ...emptyResult(true),
      warnings: [{ source: 'opencode', sessionId: null, message: clip(cleanText(error?.message ?? error), 240) }],
      stats: { scanned: 0, candidates: 0, included: 0, skipped: 0, tooNew: 0, daily: [], toolTotals: [] },
    }
  } finally {
    try { db?.close() } catch { /* best-effort read-only close */ }
  }
}
