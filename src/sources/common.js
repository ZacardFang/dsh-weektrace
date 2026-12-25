import path from 'node:path'
import { clip, cleanText, dayKeys, dayOf } from '../discover.js'

export const SOURCE_NAMES = {
  dsh: 'DSH',
  opencode: 'OpenCode',
  codex: 'Codex',
  antigravity: 'Antigravity',
  pi: 'Pi',
  'claude-code': 'Claude Code',
  workbuddy: 'WorkBuddy',
}

export function emptyDaily(weekStart) {
  return dayKeys(weekStart).map((date) => ({ date, toolCalls: 0, turns: 0 }))
}

export function bumpDaily(daily, timeMs, timeZone, toolCalls = 0, turns = 0) {
  const date = dayOf(timeMs, timeZone)
  const bucket = daily.find((day) => day.date === date)
  if (bucket) {
    bucket.toolCalls += toolCalls
    bucket.turns += turns
  }
}

export function projectFromCwd(cwd) {
  if (!cwd) return '本机'
  const normalized = String(cwd).replace(/[\\/]+$/, '')
  return path.basename(normalized) || '本机'
}

export function toolList(counts, limit = 12) {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }))
}

export function mergeTools(dailyToolCounts) {
  const totals = {}
  for (const tools of dailyToolCounts) {
    for (const tool of tools || []) totals[tool.name] = (totals[tool.name] || 0) + tool.count
  }
  return toolList(totals, 12)
}

export function makeSourceItem({
  source, sessionId, title, project, status, progress, stats, evidence, nowMs, startMs, endMs,
}) {
  const nowIso = new Date(nowMs).toISOString()
  const safeTitle = clip(cleanText(title) || `${SOURCE_NAMES[source] || source} 会话`, 120)
  const safeProgress = (progress || []).map((line) => clip(line, 220)).filter(Boolean).slice(0, 4)
  const turnCount = stats.turns ?? 0
  const toolCalls = stats.toolCalls ?? 0
  const toolFailures = stats.toolFailures ?? 0
  const filesModified = evidence.filesModified ?? []
  const toolNames = evidence.toolNames ?? []
  return {
    id: `auto:${source}:${sessionId}`,
    source,
    title: safeTitle,
    project: project || '本机',
    status,
    progress: safeProgress.length ? safeProgress : [`完成 ${turnCount} 轮协作，调用 ${toolCalls} 次工具。`],
    origin: 'discovered',
    reviewStatus: 'pending',
    createdAt: nowIso,
    updatedAt: nowIso,
    reviewedAt: null,
    stats: {
      turns: turnCount,
      toolCalls,
      toolFailures,
      activeDays: stats.activeDays ?? 0,
      filesModified: stats.filesModified ?? filesModified.length,
    },
    evidence: {
      windowStartAt: new Date(startMs).toISOString(),
      windowEndAt: new Date(endMs).toISOString(),
      sessions: [{
        source,
        id: sessionId,
        title: clip(title || safeTitle, 160),
        cwd: evidence.cwd ?? null,
        project: project || '本机',
        createdAt: evidence.createdAt ?? null,
        firstSeq: evidence.firstSeq ?? null,
        lastSeq: evidence.lastSeq ?? null,
        firstAt: new Date(evidence.firstAt ?? startMs).toISOString(),
        lastAt: new Date(evidence.lastAt ?? endMs).toISOString(),
        turnCount,
        toolCalls,
        toolFailures,
        toolNames,
        filesModified,
        userPrompts: (evidence.userPrompts ?? []).filter(Boolean).slice(0, 4),
        assistantExcerpt: clip(cleanText(evidence.assistantExcerpt ?? ''), 1400),
        lastTurnReason: evidence.lastTurnReason ?? null,
        ...(evidence.extra ?? {}),
      }],
    },
  }
}

export function unavailableSource(source, reason = 'not installed') {
  return {
    source,
    sourceName: SOURCE_NAMES[source] || source,
    available: false,
    items: [],
    warnings: [],
    stats: {
      scanned: 0, candidates: 0, included: 0, skipped: 0, tooNew: 0,
      daily: [], toolTotals: [], reason,
    },
  }
}
