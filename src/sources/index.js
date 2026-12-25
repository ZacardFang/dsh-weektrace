import fs from 'node:fs'
import path from 'node:path'
import {
  cleanText,
  clip,
  discoverWeek as discoverDshWeek,
  liveStats,
} from '../discover.js'
import {
  SOURCE_NAMES,
  emptyDaily,
  toolList,
} from './common.js'
import { discoverOpenCode } from './opencode.js'
import { discoverCodex } from './codex.js'
import { discoverAntigravity } from './antigravity.js'
import { discoverClaudeCode } from './claude-code.js'
import { detectPi, discoverPi } from './pi.js'
import { detectWorkBuddy, discoverWorkBuddy } from './workbuddy.js'

export const ALL_SOURCE_IDS = ['dsh', 'opencode', 'codex', 'antigravity', 'pi', 'claude-code', 'workbuddy']

function commandExists(command, env) {
  const pathValue = env.PATH || env.Path || ''
  return pathValue.split(path.delimiter).some((dir) => {
    if (!dir) return false
    try { return fs.existsSync(path.join(dir, command)) } catch { return false }
  })
}

/**
 * Probe the machine rather than assume a fixed roster. Only detected agents
 * become sources in a report; a missing one is not shown as a dead placeholder.
 */
export function detectSourceIds({ homeDir, roots = {}, env = process.env, sources = ALL_SOURCE_IDS, sessionQuery } = {}) {
  const requested = new Set((sources || ALL_SOURCE_IDS).filter((id) => ALL_SOURCE_IDS.includes(id)))
  const detected = []
  if (requested.has('dsh') && sessionQuery) detected.push('dsh')
  if (requested.has('opencode')) {
    const db = roots.opencode || path.join(homeDir, '.local', 'share', 'opencode', 'opencode.db')
    if (fs.existsSync(db)) detected.push('opencode')
  }
  if (requested.has('codex')) {
    const dirs = roots.codex
      ? (Array.isArray(roots.codex) ? roots.codex : [roots.codex])
      : [path.join(homeDir, '.codex', 'sessions'), path.join(homeDir, '.codex', 'archived_sessions')]
    if (dirs.some((dir) => fs.existsSync(dir))) detected.push('codex')
  }
  if (requested.has('antigravity')) {
    const root = roots.antigravity || path.join(homeDir, '.gemini', 'antigravity')
    if (fs.existsSync(path.join(root, 'conversation_summaries.db'))) detected.push('antigravity')
  }
  if (requested.has('pi') && detectPi({ homeDir, env, root: roots.pi })) detected.push('pi')
  if (requested.has('claude-code')) {
    const configDir = env.CLAUDE_CONFIG_DIR || path.join(homeDir, '.claude')
    const projects = roots.claudeCode || path.join(configDir, 'projects')
    if (fs.existsSync(projects) || commandExists('claude', env)) detected.push('claude-code')
  }
  if (requested.has('workbuddy') && detectWorkBuddy({ homeDir, root: roots.workbuddy, env })) detected.push('workbuddy')
  return detected
}

async function runSource(id, work) {
  const started = Date.now()
  try {
    const result = await work()
    return { ...result, source: id, sourceName: result.sourceName || SOURCE_NAMES[id], durationMs: Date.now() - started }
  } catch (error) {
    return {
      source: id,
      sourceName: SOURCE_NAMES[id] || id,
      available: true,
      items: [],
      warnings: [{ source: id, sessionId: null, message: clip(cleanText(error?.message ?? error), 240) }],
      stats: { scanned: 0, candidates: 0, included: 0, skipped: 0, tooNew: 0, daily: [], toolTotals: [] },
      durationMs: Date.now() - started,
    }
  }
}

/**
 * One weekly scan across every local agent source. Adapters are independent:
 * a corrupt or missing source becomes a visible warning, never a broken issue.
 */
export async function discoverAllSources({
  sessionQuery, weekStart, weekEndDate, startMs, endMs, timeZone, nowMs, homeDir, roots = {}, sources = ALL_SOURCE_IDS, env = process.env, log,
}) {
  const detected = detectSourceIds({ homeDir, roots, env, sources, sessionQuery })
  const requested = new Set(detected)
  const shared = { weekStart, weekEndDate, startMs, endMs, timeZone, nowMs, homeDir, log }
  const jobs = []

  if (requested.has('dsh')) {
    jobs.push(runSource('dsh', async () => {
      const result = await discoverDshWeek({ sessionQuery, weekStart, weekEndDate, startMs, endMs, timeZone, nowMs, log })
      return {
        source: 'dsh',
        sourceName: SOURCE_NAMES.dsh,
        available: true,
        items: result.items,
        warnings: result.scan.warnings || [],
        stats: {
          scanned: result.scan.scannedSessions,
          candidates: result.scan.candidateSessions,
          included: result.scan.includedSessions,
          skipped: result.scan.skippedSubagents,
          tooNew: result.scan.tooNew,
          daily: result.stats.daily,
          toolTotals: result.stats.toolTotals,
        },
      }
    }))
  }
  if (requested.has('opencode')) {
    jobs.push(runSource('opencode', () => discoverOpenCode({ ...shared, root: roots.opencode })))
  }
  if (requested.has('codex')) {
    jobs.push(runSource('codex', () => discoverCodex({ ...shared, roots: roots.codex })))
  }
  if (requested.has('antigravity')) {
    jobs.push(runSource('antigravity', () => discoverAntigravity({ ...shared, root: roots.antigravity })))
  }
  if (requested.has('pi')) {
    jobs.push(runSource('pi', () => discoverPi({ ...shared, env, root: roots.pi })))
  }
  if (requested.has('claude-code')) {
    jobs.push(runSource('claude-code', () => discoverClaudeCode({ ...shared, root: roots.claudeCode, env })))
  }
  if (requested.has('workbuddy')) {
    jobs.push(runSource('workbuddy', () => discoverWorkBuddy({ ...shared, root: roots.workbuddy, env })))
  }

  const results = await Promise.all(jobs)
  const items = results.flatMap((result) => result.items)
  items.sort((a, b) => {
    const at = a.evidence?.sessions?.[0]?.lastAt || ''
    const bt = b.evidence?.sessions?.[0]?.lastAt || ''
    return bt.localeCompare(at) || String(a.source).localeCompare(String(b.source))
  })
  const warnings = results.flatMap((result) => (result.warnings || []).map((warning) => ({ source: result.source, ...warning })))
  const sourceSummaries = results.map((result) => ({
    id: result.source,
    name: result.sourceName,
    available: result.available !== false,
    included: result.items.length,
    scanned: result.stats.scanned || 0,
    candidates: result.stats.candidates || 0,
    skipped: result.stats.skipped || 0,
    warnings: (result.warnings || []).length,
    durationMs: result.durationMs,
    ...(result.stats.reason ? { reason: result.stats.reason } : {}),
    ...(result.stats.note ? { note: result.stats.note } : {}),
  }))
  const daily = emptyDaily(weekStart)
  for (const result of results) {
    for (const day of result.stats.daily || []) {
      const bucket = daily.find((entry) => entry.date === day.date)
      if (bucket) {
        bucket.toolCalls += day.toolCalls || 0
        bucket.turns += day.turns || 0
      }
    }
  }
  const mergedToolCounts = {}
  for (const result of results) {
    for (const tool of result.stats.toolTotals || []) mergedToolCounts[tool.name] = (mergedToolCounts[tool.name] || 0) + tool.count
  }
  const bySource = {}
  for (const item of items) bySource[item.source] = (bySource[item.source] || 0) + 1
  const sourceNames = Object.keys(bySource).map((id) => SOURCE_NAMES[id] || id)
  const statusCounts = {}
  for (const item of items) statusCounts[item.status] = (statusCounts[item.status] || 0) + 1
  const stats = {
    itemCount: items.length,
    sessionCount: items.length,
    projects: new Set(items.map((item) => item.project)).size,
    turns: items.reduce((sum, item) => sum + (item.stats?.turns || 0), 0),
    toolCalls: items.reduce((sum, item) => sum + (item.stats?.toolCalls || 0), 0),
    toolFailures: items.reduce((sum, item) => sum + (item.stats?.toolFailures || 0), 0),
    activeDays: daily.filter((day) => day.toolCalls > 0).length,
    filesModified: items.reduce((sum, item) => sum + (item.stats?.filesModified || 0), 0),
    statusCounts,
    bySource,
    sourceNames,
    sources: sourceSummaries,
    daily,
    toolTotals: toolList(mergedToolCounts, 12),
  }
  const scan = {
    scannedSessions: sourceSummaries.reduce((sum, source) => sum + source.scanned, 0),
    candidateSessions: sourceSummaries.reduce((sum, source) => sum + source.candidates, 0),
    includedSessions: items.length,
    skippedSubagents: sourceSummaries.reduce((sum, source) => sum + source.skipped, 0),
    tooNew: 0,
    warnings,
    timezone: timeZone,
    rangeStartAt: new Date(startMs).toISOString(),
    rangeEndAt: new Date(endMs).toISOString(),
    startedAt: new Date(nowMs).toISOString(),
    finishedAt: new Date().toISOString(),
    sources: sourceSummaries,
    stats,
  }
  log?.(`weektrace discovery ${weekStart}: ${items.length} item(s) from ${sourceSummaries.filter((source) => source.included).map((source) => source.name).join(', ') || 'no tools'}; ${warnings.length} warning(s)`)
  return { items, stats, scan }
}

export { liveStats }
