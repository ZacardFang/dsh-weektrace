import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  addDays,
  assertWeekStart,
  baselineOccurrence,
  compactRange,
  isoWeek,
  isValidTimeZone,
  lastCompletedWeekStart,
  latestOccurrence,
  nextOccurrence,
  normalizeSchedule,
  occurrencesAfter,
} from './time.js'
import {
  ITEM_STATUSES,
  autoHeadline,
  autoIntro,
  cleanText,
  clip,
  isLegacyAutoIntro,
  legacyAutoIntro,
  liveStats,
} from './discover.js'
import { detectSourceIds, discoverAllSources } from './sources/index.js'
import { SOURCE_NAMES } from './sources/common.js'
import { renderShare } from './share.js'
import { cleanProblem, cleanRisks, describeItem } from './summary.js'

const FORMAT = 1
const HISTORY_LIMIT = 36
const ITEM_STATUS_SET = new Set(ITEM_STATUSES)

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

function iso(ms) {
  return new Date(ms).toISOString()
}

function normalizeUserText(value, max, label) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim()
  if (!text) throw httpError(400, `${label}不能为空。`)
  if (text.length > max) throw httpError(400, `${label}不能超过 ${max} 个字符。`)
  return text
}

function normalizeProgress(value) {
  let raw = value
  if (typeof value === 'string') raw = value.split(/\r?\n/)
  if (!Array.isArray(raw)) raw = []
  const list = raw
    .map((line) => cleanText(line))
    .filter(Boolean)
  if (!list.length) throw httpError(400, '至少写一条进展。')
  if (list.length > 6) throw httpError(400, '进展要点最多 6 条，请合并或删去多余的行。')
  const tooLong = list.findIndex((line) => line.length > 220)
  if (tooLong >= 0) throw httpError(400, `第 ${tooLong + 1} 条进展超过 220 个字符，请精简后再保存。`)
  return list
}

function findReport(state, week) {
  return state.reports.find((report) => report.id === week)
}

function requireReport(state, week) {
  const report = findReport(state, week)
  if (!report) throw httpError(404, '没有找到这一期的周迹。')
  return report
}

function pushHistory(state, nowMs, entry) {
  state.scheduler.history.push({ at: iso(nowMs), ...entry })
  if (state.scheduler.history.length > HISTORY_LIMIT) {
    state.scheduler.history.splice(0, state.scheduler.history.length - HISTORY_LIMIT)
  }
}

function makeReport({ weekStart, weekEndDate, timezone, built, createdBy, nowMs }) {
  const found = isoWeek(weekStart)
  const rangeLabel = compactRange(weekStart, addDays(weekEndDate, -1))
  const createdAt = iso(nowMs)
  const stats = { ...built.stats }
  return {
    id: weekStart,
    weekStart,
    weekEnd: weekEndDate,
    timezone,
    weekNumber: found.week,
    weekYear: found.year,
    rangeLabel,
    createdBy,
    createdAt,
    updatedAt: createdAt,
    scan: { ...built.scan, stats },
    draft: {
      revision: 1,
      basedOnVersion: null,
      locked: false,
      headline: autoHeadline(stats),
      intro: autoIntro(stats, rangeLabel),
      items: built.items,
      createdAt,
      updatedAt: createdAt,
    },
    finals: [],
  }
}

function reportStatus(report) {
  return report.draft.locked ? 'final' : 'draft'
}

function mergeDiscoveredItems(report, built, nowMs) {
  const oldStats = liveStats(report)
  const oldHeadline = report.draft.headline
  const oldIntro = report.draft.intro
  const headlineWasAuto = oldHeadline === autoHeadline(oldStats)
  const introWasAuto = oldIntro === autoIntro(oldStats, report.rangeLabel) || oldIntro === legacyAutoIntro(oldStats, report.rangeLabel) || isLegacyAutoIntro(oldIntro)
  const existingIds = new Set(report.draft.items.map((item) => item.id))
  let added = 0
  for (const item of built.items) {
    if (existingIds.has(item.id)) continue
    report.draft.items.push(item)
    existingIds.add(item.id)
    added += 1
  }
  report.scan = { ...built.scan, stats: built.stats }
  if (headlineWasAuto) report.draft.headline = autoHeadline(liveStats(report))
  if (introWasAuto) report.draft.intro = autoIntro(liveStats(report), report.rangeLabel)
  report.draft.updatedAt = iso(nowMs)
  report.updatedAt = iso(nowMs)
  return added
}

function latestFinal(report) {
  return report.finals.length ? report.finals[report.finals.length - 1] : null
}

function reportSummary(report) {
  const stats = liveStats(report)
  const final = latestFinal(report)
  return {
    id: report.id,
    weekStart: report.weekStart,
    weekEnd: report.weekEnd,
    timezone: report.timezone,
    weekNumber: report.weekNumber,
    weekYear: report.weekYear,
    rangeLabel: report.rangeLabel,
    status: reportStatus(report),
    revision: report.draft.revision,
    currentVersion: final?.version ?? 0,
    itemCount: stats.itemCount,
    reviewedCount: report.draft.items.filter((item) => item.reviewStatus !== 'pending').length,
    pendingCount: report.draft.items.filter((item) => item.reviewStatus === 'pending').length,
    deliveredCount: stats.statusCounts?.delivered ?? 0,
    bySource: stats.bySource ?? {},
    sourceNames: stats.sourceNames ?? [],
    headline: final && report.draft.locked ? final.headline : report.draft.headline,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
    finalizedAt: final?.finalizedAt ?? null,
  }
}

function withDescriptions(report) {
  const view = structuredClone(report)
  const decorate = (items) => (items ?? []).map((item) => ({ ...item, description: describeItem(item) }))
  if (view.draft) view.draft.items = decorate(view.draft.items)
  for (const entry of view.finals ?? []) entry.items = decorate(entry.items)
  return view
}

function reportView(report) {
  const stats = liveStats(report)
  const final = latestFinal(report)
  return {
    ...withDescriptions(report),
    status: reportStatus(report),
    currentVersion: final?.version ?? 0,
    stats,
  }
}

function defaultState(nowMs, config = {}) {
  const schedule = normalizeSchedule({}, {
    enabled: config.enabled,
    dayOfWeek: config.dayOfWeek ?? config.weekday,
    time: config.time,
    timezone: config.timezone,
    maxCatchUpWeeks: config.maxCatchUpWeeks,
  })
  return {
    format: FORMAT,
    createdAt: iso(nowMs),
    updatedAt: iso(nowMs),
    schedule,
    scheduler: {
      lastHandledOccurrenceAt: baselineOccurrence(nowMs, schedule),
      lastAutoAt: null,
      lastError: null,
      nextRetryAt: null,
      history: [],
    },
    reports: [],
  }
}

function normalizeLoadedState(state) {
  if (!state || state.format !== FORMAT || !Array.isArray(state.reports)) {
    throw new Error('unrecognised Weektrace state')
  }
  state.schedule = normalizeSchedule(state.schedule)
  state.scheduler ??= {}
  state.scheduler.history ??= []
  state.scheduler.lastHandledOccurrenceAt ??= baselineOccurrence(Date.now(), state.schedule)
  state.scheduler.lastAutoAt ??= null
  state.scheduler.lastError ??= null
  state.scheduler.nextRetryAt ??= null
  for (const report of state.reports) {
    report.finals ??= []
    report.draft.revision ??= 1
    report.weekNumber ??= isoWeek(report.weekStart).week
    report.weekYear ??= isoWeek(report.weekStart).year
    report.rangeLabel ??= compactRange(report.weekStart, addDays(report.weekEnd, -1))
    report.timezone ??= state.schedule.timezone
    report.scan.stats ??= {
      itemCount: report.draft.items.length,
      turns: 0,
      toolCalls: 0,
      toolFailures: 0,
      activeDays: 0,
      filesModified: 0,
      projects: 0,
      daily: [],
      toolTotals: [],
      statusCounts: {},
    }
    report.scan.sources ??= [{
      id: 'dsh',
      name: 'DSH',
      available: true,
      included: report.scan.includedSessions ?? report.draft.items.length,
      scanned: report.scan.scannedSessions ?? 0,
      candidates: report.scan.candidateSessions ?? 0,
      skipped: report.scan.skippedSubagents ?? 0,
      warnings: report.scan.warnings?.length ?? 0,
    }]
    const migrateItem = (item) => {
      if (!item || item.origin === 'manual') return
      if (item.id?.startsWith('auto:') && !/^auto:(?:dsh|opencode|codex|antigravity|claude-code|workbuddy):/.test(item.id)) {
        item.id = `auto:dsh:${item.id.slice(5)}`
      }
      item.source ??= item.evidence?.sessions?.[0]?.source ?? 'dsh'
      for (const session of item.evidence?.sessions ?? []) session.source ??= item.source
    }
    for (const item of report.draft.items) migrateItem(item)
    for (const final of report.finals) for (const item of final.items) migrateItem(item)
  }
  return state
}

export class WeektraceStore {
  constructor({
    dataDir, sessionQuery, now = () => Date.now(), config = {}, log = () => {},
    homeDir = os.homedir(), roots = {}, sources = ['dsh'], legacyFiles = [],
  }) {
    if (!dataDir) throw new Error('WeektraceStore needs a dataDir')
    this.dataDir = dataDir
    this.file = path.join(dataDir, 'weektrace.json')
    this.legacyFiles = Array.isArray(legacyFiles) ? legacyFiles : []
    this.sessionQuery = sessionQuery
    this.homeDir = homeDir
    this.roots = roots && typeof roots === 'object' ? roots : {}
    this.sources = Array.isArray(sources) && sources.length ? sources : ['dsh']
    this.now = now
    this.config = config
    this.log = log
    this.state = null
    this._queue = Promise.resolve()
    this._ready = null
    this._recovered = null
  }

  async init() {
    if (!this._ready) {
      this._ready = (async () => {
        await fs.mkdir(this.dataDir, { recursive: true })
        let raw = null
        try {
          raw = await fs.readFile(this.file, 'utf8')
        } catch (error) {
          if (error?.code !== 'ENOENT') throw error
        }
        let migratedFrom = null
        if (raw === null) {
          for (const legacy of this.legacyFiles) {
            try {
              raw = await fs.readFile(legacy, 'utf8')
              migratedFrom = legacy
              break
            } catch (error) {
              if (error?.code !== 'ENOENT') continue
            }
          }
        }
        if (raw === null) {
          this.state = defaultState(this.now(), this.config)
          await this._write(this.state)
          return
        }
        try {
          this.state = normalizeLoadedState(JSON.parse(raw))
        } catch (error) {
          const stamp = new Date(this.now()).toISOString().replace(/[:.]/g, '-')
          const backup = path.join(this.dataDir, `weektrace.broken-${stamp}.json`)
          await fs.writeFile(backup, raw, 'utf8')
          this.state = defaultState(this.now(), this.config)
          this.state.scheduler.lastError = `数据文件无法读取，已备份为 ${path.basename(backup)} 并重新开始。`
          this._recovered = backup
          this.log(`weektrace: moved unreadable state to ${backup}: ${String(error?.message ?? error)}`)
          await this._write(this.state)
        }
        if (migratedFrom) {
          this._migratedFrom = migratedFrom
          await this._write(this.state)
          this.log(`weektrace: migrated state from ${migratedFrom}`)
        }
      })().catch((error) => {
        this._ready = null
        throw error
      })
    }
    return this._ready
  }

  async _write(state) {
    await fs.mkdir(this.dataDir, { recursive: true })
    const temporary = `${this.file}.${process.pid}.${randomUUID()}.tmp`
    await fs.writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
    await fs.rename(temporary, this.file)
  }

  async _idle() {
    await this._queue
  }

  enqueue(mutator) {
    const task = this._queue.then(async () => {
      await this.init()
      const draft = structuredClone(this.state)
      const result = await mutator(draft)
      draft.updatedAt = iso(this.now())
      await this._write(draft)
      this.state = draft
      return result
    })
    this._queue = task.catch(() => {})
    return task
  }

  async snapshot() {
    await this.init()
    await this._idle()
    return this.state
  }

  _scheduleView(state, nowMs) {
    const next = nextOccurrence(nowMs, state.schedule)
    return {
      ...state.schedule,
      nextOccurrenceAt: iso(next.at),
      nextEditionStart: next.editionStart,
      latestCompletedWeekStart: lastCompletedWeekStart(nowMs, state.schedule.timezone),
    }
  }

  _view(state, week, nowMs) {
    let selected = null
    if (week) {
      try {
        assertWeekStart(week, state.schedule.timezone)
      } catch (error) {
        throw httpError(400, error.message)
      }
      selected = findReport(state, week) ?? null
    } else {
      const sorted = [...state.reports].sort((a, b) => b.id.localeCompare(a.id))
      selected = sorted[0] ?? null
    }
    let detectedSources = []
    try {
      detectedSources = detectSourceIds({
        homeDir: this.homeDir,
        roots: this.roots,
        sources: this.sources,
        sessionQuery: this.sessionQuery,
      }).map((id) => ({ id, name: SOURCE_NAMES[id] || id }))
    } catch {
      detectedSources = []
    }
    return {
      ok: true,
      now: iso(nowMs),
      schedule: this._scheduleView(state, nowMs),
      detectedSources,
      scheduler: {
        lastAutoAt: state.scheduler.lastAutoAt,
        lastError: state.scheduler.lastError,
        nextRetryAt: state.scheduler.nextRetryAt,
        history: state.scheduler.history.slice(-12),
      },
      reports: [...state.reports].sort((a, b) => b.id.localeCompare(a.id)).map(reportSummary),
      report: selected ? reportView(selected) : null,
      selectedWeek: selected?.id ?? null,
    }
  }

  async getState(week) {
    const state = await this.snapshot()
    return this._view(state, week ? String(week) : null, this.now())
  }

  async _scan(weekStart, nowMs) {
    if (!this.sessionQuery) throw new Error('会话索引不可用。')
    const timezone = this.state?.schedule?.timezone ?? this.config.timezone ?? 'Asia/Shanghai'
    const bounds = assertWeekStart(weekStart, timezone)
    const built = await discoverAllSources({
      sessionQuery: this.sessionQuery,
      homeDir: this.homeDir,
      roots: this.roots,
      sources: this.sources,
      weekStart,
      weekEndDate: bounds.weekEndDate,
      startMs: bounds.startMs,
      endMs: bounds.endMs,
      timeZone: timezone,
      nowMs,
      log: this.log,
    })
    return { built, bounds, timezone }
  }

  async discover({ weekStart, source = 'manual' } = {}) {
    await this.init()
    const nowMs = this.now()
    const timezone = this.state.schedule.timezone
    const target = weekStart ? String(weekStart) : lastCompletedWeekStart(nowMs, timezone)
    let bounds
    try {
      bounds = assertWeekStart(target, timezone)
    } catch (error) {
      throw httpError(400, error.message)
    }
    if (bounds.endMs > nowMs + 60_000) throw httpError(400, '这一周还没有结束，暂时不能编发。')
    let created = false
    await this.enqueue(async (state) => {
      if (findReport(state, target)) return
      const built = await discoverAllSources({
        sessionQuery: this.sessionQuery,
        homeDir: this.homeDir,
        roots: this.roots,
        sources: this.sources,
        weekStart: target,
        weekEndDate: bounds.weekEndDate,
        startMs: bounds.startMs,
        endMs: bounds.endMs,
        timeZone: timezone,
        nowMs,
        log: this.log,
      })
      state.reports.push(makeReport({
        weekStart: target,
        weekEndDate: bounds.weekEndDate,
        timezone,
        built,
        createdBy: source,
        nowMs,
      }))
      created = true
      pushHistory(state, nowMs, { action: 'discover', edition: target, message: created ? `手动编发：纳入 ${built.items.length} 项` : '已有记录' })
    })
    return { ...(await this.getState(target)), created }
  }

  /**
   * Re-scan every configured source and merge only new item ids into a draft.
   * Existing edits and review decisions stay untouched.
   */
  async refreshWeek(week) {
    const nowMs = this.now()
    let added = 0
    await this.enqueue(async (state) => {
      const report = requireReport(state, week)
      if (report.draft.locked) throw httpError(409, '本期已定稿；如需补充来源，请先点「修订这一期」。')
      const timezone = report.timezone || state.schedule.timezone
      let bounds
      try {
        bounds = assertWeekStart(week, timezone)
      } catch (error) {
        throw httpError(400, error.message)
      }
      const built = await discoverAllSources({
        sessionQuery: this.sessionQuery,
        homeDir: this.homeDir,
        roots: this.roots,
        sources: this.sources,
        weekStart: week,
        weekEndDate: bounds.weekEndDate,
        startMs: bounds.startMs,
        endMs: bounds.endMs,
        timeZone: timezone,
        nowMs,
        log: this.log,
      })
      added = mergeDiscoveredItems(report, built, nowMs)
      pushHistory(state, nowMs, {
        action: 'refresh',
        edition: week,
        message: `重新检查 ${built.scan.sources.length} 个来源，新增 ${added} 项`,
      })
    })
    return { ...(await this.getState(week)), added }
  }

  /**
   * One-time upgrade path for drafts made before a source adapter existed.
   * Final issues are never touched.
   */
  async autoUpgradeSources() {
    await this.init()
    await this._idle()
    const nowMs = this.now()
    const detected = new Set(detectSourceIds({
      homeDir: this.homeDir,
      roots: this.roots,
      sources: this.sources,
      sessionQuery: this.sessionQuery,
    }))
    const currentSources = this.sources.filter((id) => detected.has(id))
    const hasLegacyIntro = (report) => isLegacyAutoIntro(report.draft.intro)
    const needsUpgrade = () => this.state.reports.some((report) => (
      !report.draft.locked
      && (
        currentSources.some((id) => !(report.scan.sources || []).some((source) => source.id === id && source.available !== false && !source.disabled))
        || hasLegacyIntro(report)
      )
    ))
    if (!needsUpgrade()) return { upgraded: 0, added: 0 }
    let upgraded = 0
    let added = 0
    await this.enqueue(async (state) => {
      for (const report of state.reports) {
        if (report.draft.locked) continue
        const missing = currentSources.some((id) => !(report.scan.sources || []).some((source) => source.id === id && source.available !== false && !source.disabled))
        if (!missing && !hasLegacyIntro(report)) continue
        const timezone = report.timezone || state.schedule.timezone
        let bounds
        try {
          bounds = assertWeekStart(report.id, timezone)
        } catch (error) {
          this.log(`weektrace: skipped source upgrade for ${report.id}: ${String(error?.message ?? error)}`)
          continue
        }
        const built = await discoverAllSources({
          sessionQuery: this.sessionQuery,
          homeDir: this.homeDir,
          roots: this.roots,
          sources: this.sources,
          weekStart: report.id,
          weekEndDate: bounds.weekEndDate,
          startMs: bounds.startMs,
          endMs: bounds.endMs,
          timeZone: timezone,
          nowMs,
          log: this.log,
        })
        const count = mergeDiscoveredItems(report, built, nowMs)
        upgraded += 1
        added += count
        pushHistory(state, nowMs, {
          action: 'refresh',
          edition: report.id,
          message: `来源升级：新增 ${count} 项，已有审核内容保持不变`,
        })
      }
    })
    return { upgraded, added }
  }

  async updateMeta(week, patch = {}) {
    const nowMs = this.now()
    let error = null
    await this.enqueue(async (state) => {
      try {
        const report = requireReport(state, week)
        if (report.draft.locked) throw httpError(409, '本期已定稿；如需调整，请先点「修订这一期」。')
        if (patch.headline !== undefined) report.draft.headline = normalizeUserText(patch.headline, 96, '标题')
        if (patch.intro !== undefined) report.draft.intro = normalizeUserText(patch.intro, 600, '导语')
        report.draft.updatedAt = iso(nowMs)
        report.updatedAt = iso(nowMs)
      } catch (caught) {
        error = caught
        throw caught
      }
    }).catch((caught) => {
      error = caught
    })
    if (error) throw error
    return this.getState(week)
  }

  async itemAction(week, payload = {}) {
    const nowMs = this.now()
    const action = String(payload.action ?? '')
    const stamp = iso(nowMs)
    await this.enqueue(async (state) => {
      const report = requireReport(state, week)
      if (report.draft.locked) throw httpError(409, '本期已定稿；如需调整，请先点「修订这一期」。')
      const items = report.draft.items
      let itemId = null
      if (action === 'add') {
        itemId = `manual:${randomUUID()}`
        const item = {
          id: itemId,
          title: normalizeUserText(payload.title, 120, '工作项标题'),
          project: normalizeUserText(payload.project || '我的补充', 40, '项目名'),
          status: ITEM_STATUS_SET.has(payload.status) ? payload.status : 'active',
          progress: normalizeProgress(payload.progress),
          ...(cleanProblem(payload.problem) ? { problem: cleanProblem(payload.problem) } : {}),
          ...(cleanRisks(payload.risks)?.length ? { risks: cleanRisks(payload.risks) } : {}),
          origin: 'manual',
          reviewStatus: 'edited',
          createdAt: stamp,
          updatedAt: stamp,
          reviewedAt: stamp,
          stats: { turns: 0, toolCalls: 0, toolFailures: 0, activeDays: 0, filesModified: 0 },
          evidence: { windowStartAt: report.scan.rangeStartAt, windowEndAt: report.scan.rangeEndAt, sessions: [] },
        }
        items.push(item)
      } else {
        const index = items.findIndex((item) => item.id === payload.itemId)
        if (index < 0) throw httpError(404, '没有找到要审核的工作项。')
        itemId = items[index].id
        if (action === 'approve') {
          if (items[index].reviewStatus === 'pending') items[index].reviewStatus = 'approved'
          items[index].reviewedAt = stamp
          items[index].updatedAt = stamp
        } else if (action === 'update') {
          if (payload.title !== undefined) items[index].title = normalizeUserText(payload.title, 120, '工作项标题')
          if (payload.status !== undefined) {
            if (!ITEM_STATUS_SET.has(payload.status)) throw httpError(400, '工作项状态无效。')
            items[index].status = payload.status
          }
          if (payload.project !== undefined) items[index].project = normalizeUserText(payload.project, 40, '项目名')
          if (payload.progress !== undefined) items[index].progress = normalizeProgress(payload.progress)
          if (payload.problem !== undefined) items[index].problem = cleanProblem(payload.problem) ?? ''
          if (payload.risks !== undefined) items[index].risks = cleanRisks(payload.risks) ?? []
          items[index].reviewStatus = 'edited'
          items[index].reviewedAt = stamp
          items[index].updatedAt = stamp
        } else if (action === 'remove') {
          items.splice(index, 1)
        } else {
          throw httpError(400, '未知的审核动作。')
        }
      }
      report.draft.updatedAt = stamp
      report.updatedAt = stamp
      return itemId
    })
    return this.getState(week)
  }

  async finalize(week, { confirm = false, warningsAcknowledged = false } = {}) {
    if (confirm !== true) throw httpError(400, '定稿前需要确认这一次审核结果。')
    const nowMs = this.now()
    const stamp = iso(nowMs)
    await this.enqueue(async (state) => {
      const report = requireReport(state, week)
      if (report.draft.locked) throw httpError(409, '本期已经定稿。')
      const pending = report.draft.items.filter((item) => item.reviewStatus === 'pending').length
      if (pending > 0) throw httpError(409, `还有 ${pending} 项工作等待你逐项确认或修改。`)
      if ((report.scan.warnings?.length ?? 0) > 0 && warningsAcknowledged !== true) {
        throw httpError(409, `有 ${report.scan.warnings.length} 个会话未能读取，请先确认已知悉可能不完整的发现结果。`)
      }
      if (report.finals.some((final) => final.version === report.draft.revision)) {
        throw httpError(409, '这个修订版本已经归档。')
      }
      const stats = liveStats(report)
      const snapshot = {
        version: report.draft.revision,
        basedOnVersion: report.draft.basedOnVersion ?? null,
        finalizedAt: stamp,
        headline: report.draft.headline,
        intro: report.draft.intro,
        items: structuredClone(report.draft.items),
        stats: structuredClone(stats),
        scan: {
          scannedSessions: report.scan.scannedSessions ?? 0,
          includedSessions: report.scan.includedSessions ?? 0,
          skippedSubagents: report.scan.skippedSubagents ?? 0,
          warnings: report.scan.warnings?.length ?? 0,
          sources: structuredClone(report.scan.sources ?? []),
          rangeStartAt: report.scan.rangeStartAt,
          rangeEndAt: report.scan.rangeEndAt,
        },
      }
      report.finals.push(snapshot)
      report.finals.sort((a, b) => a.version - b.version)
      report.draft.locked = true
      report.draft.updatedAt = stamp
      report.updatedAt = stamp
      pushHistory(state, nowMs, { action: 'finalize', edition: week, message: `定稿 v${snapshot.version}` })
    })
    return this.getState(week)
  }

  async reopen(week) {
    const nowMs = this.now()
    const stamp = iso(nowMs)
    await this.enqueue(async (state) => {
      const report = requireReport(state, week)
      if (!report.draft.locked) return
      const final = latestFinal(report)
      if (!final) throw httpError(409, '还没有可以修订的定稿。')
      report.draft = {
        revision: final.version + 1,
        basedOnVersion: final.version,
        locked: false,
        headline: final.headline,
        intro: final.intro,
        items: structuredClone(final.items),
        createdAt: stamp,
        updatedAt: stamp,
      }
      report.updatedAt = stamp
      pushHistory(state, nowMs, { action: 'reopen', edition: week, message: `开始修订 v${report.draft.revision}` })
    })
    return this.getState(week)
  }

  async updateSchedule(patch = {}) {
    const nowMs = this.now()
    await this.enqueue(async (state) => {
      let next
      try {
        next = normalizeSchedule({ ...state.schedule, ...patch }, state.schedule)
      } catch (error) {
        throw httpError(400, error.message)
      }
      state.schedule = next
      // A settings change starts a fresh cycle; it does not immediately backfill old weeks.
      state.scheduler.lastHandledOccurrenceAt = latestOccurrence(nowMs, next).at
      state.scheduler.lastError = null
      state.scheduler.nextRetryAt = null
      pushHistory(state, nowMs, {
        action: 'schedule',
        message: `${next.enabled ? '已启用' : '已停用'} · 每周${['', '一', '二', '三', '四', '五', '六', '日'][next.dayOfWeek]} ${next.time} · ${next.timezone}`,
      })
    })
    return { ...(await this.getState()), scheduleSaved: true }
  }

  async exportReport(week, version, options = {}) {
    const state = await this.snapshot()
    const report = requireReport(state, week)
    const final = version
      ? report.finals.find((entry) => entry.version === Number(version))
      : latestFinal(report)
    if (!final) throw httpError(404, '还没有定稿版本。完成审核并定稿后才能导出分享页。')
    const omitEvidence = options.omitEvidence === true
    const html = renderShare({ report, snapshot: final, options: { omitEvidence } })
    const fileName = `weektrace-${week}-v${final.version}.html`
    return { html, fileName, version: final.version, omitEvidence, report, snapshot: final }
  }

  async buildBackup() {
    const state = await this.snapshot()
    return JSON.stringify(state, null, 2)
  }

  async tick() {
    await this.init()
    const precheckNow = this.now()
    if (!this.state.schedule.enabled) return { processed: 0, created: 0, skipped: 0 }
    if (this.state.scheduler.nextRetryAt && precheckNow < this.state.scheduler.nextRetryAt) {
      return { processed: 0, created: 0, skipped: 0 }
    }
    const preDue = occurrencesAfter(this.state.scheduler.lastHandledOccurrenceAt, precheckNow, this.state.schedule, 600)
    if (!preDue.length) return { processed: 0, created: 0, skipped: 0 }
    let outcome = { processed: 0, created: 0, skipped: 0 }
    await this.enqueue(async (state) => {
      const nowMs = this.now()
      const outcomeLocal = { processed: 0, created: 0, skipped: 0, failed: 0 }
      if (!state.schedule.enabled) return
      if (state.scheduler.nextRetryAt && nowMs < state.scheduler.nextRetryAt) return
      const due = occurrencesAfter(state.scheduler.lastHandledOccurrenceAt, nowMs, state.schedule, 600)
      if (!due.length) return
      const max = state.schedule.maxCatchUpWeeks
      let selected = due
      if (due.length > max) {
        const older = due.slice(0, due.length - max)
        selected = due.slice(-max)
        for (const occurrence of older) {
          pushHistory(state, nowMs, {
            action: 'skipped',
            edition: occurrence.editionStart,
            message: `错过 ${Math.round((nowMs - occurrence.at) / 86_400_000)} 天，超出最多补发 ${max} 周的上限`,
          })
        }
        state.scheduler.lastHandledOccurrenceAt = older[older.length - 1].at
      }
      for (const occurrence of selected) {
        const weekStart = occurrence.editionStart
        if (findReport(state, weekStart)) {
          state.scheduler.lastHandledOccurrenceAt = occurrence.at
          pushHistory(state, nowMs, { action: 'skipped', edition: weekStart, message: '这一期已有记录，不覆盖你的审核内容' })
          outcomeLocal.skipped += 1
          outcomeLocal.processed += 1
          continue
        }
        try {
          const bounds = assertWeekStart(weekStart, state.schedule.timezone)
          const built = await discoverAllSources({
            sessionQuery: this.sessionQuery,
            homeDir: this.homeDir,
            roots: this.roots,
            sources: this.sources,
            weekStart,
            weekEndDate: bounds.weekEndDate,
            startMs: bounds.startMs,
            endMs: bounds.endMs,
            timeZone: state.schedule.timezone,
            nowMs,
            log: this.log,
          })
          state.reports.push(makeReport({
            weekStart,
            weekEndDate: bounds.weekEndDate,
            timezone: state.schedule.timezone,
            built,
            createdBy: 'schedule',
            nowMs,
          }))
          state.scheduler.lastAutoAt = iso(nowMs)
          state.scheduler.lastError = null
          state.scheduler.nextRetryAt = null
          state.scheduler.lastHandledOccurrenceAt = occurrence.at
          pushHistory(state, nowMs, {
            action: 'created',
            edition: weekStart,
            message: `周一编发：自动整理 ${built.items.length} 项，等待审核`,
          })
          outcomeLocal.created += 1
          outcomeLocal.processed += 1
        } catch (error) {
          state.scheduler.lastError = clip(cleanText(error?.message ?? error), 300)
          state.scheduler.nextRetryAt = nowMs + 5 * 60_000
          pushHistory(state, nowMs, { action: 'failed', edition: weekStart, message: state.scheduler.lastError })
          outcomeLocal.failed += 1
          break
        }
      }
      outcome = outcomeLocal
    })
    return outcome
  }
}

export { FORMAT, normalizeProgress }
