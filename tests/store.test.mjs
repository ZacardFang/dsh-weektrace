import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { WeektraceStore } from '../src/store.js'
import { fakeQuery, rootSession, subagentSession, chatOnlySession, tempDir, NOW_AFTER_TRIGGER, TZ } from './helpers.mjs'

test('weekly trigger creates one draft, never overwrites it, and persists across restart', async () => {
  const tmp = await tempDir()
  try {
    const sessions = [rootSession(), subagentSession(), chatOnlySession()]
    const clock = { now: NOW_AFTER_TRIGGER }
    const store = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery(sessions), now: () => clock.now, config: { timezone: TZ } })
    await store.init()
    const first = await store.tick()
    assert.deepEqual({ processed: first.processed, created: first.created, skipped: first.skipped }, { processed: 1, created: 1, skipped: 0 })
    let state = await store.getState()
    assert.equal(state.reports.length, 1)
    assert.equal(state.report.id, '2026-12-14')
    assert.equal(state.report.status, 'draft')
    assert.equal(state.report.createdBy, 'schedule')
    assert.equal(state.report.rangeLabel, '12.14 — 12.20')
    assert.equal(state.report.draft.items.length, 1)
    assert.equal(state.report.draft.items[0].reviewStatus, 'pending')
    assert.equal(state.schedule.nextOccurrenceAt, '2026-12-28T03:00:00.000Z')
    assert.equal(state.report.draft.items[0].evidence.windowEndAt, state.report.scan.rangeEndAt)

    const second = await store.tick()
    assert.equal(second.created, 0)
    state = await store.getState()
    assert.equal(state.reports.length, 1)
    assert.equal(state.report.draft.items[0].reviewStatus, 'pending')

    const reloaded = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery(sessions), now: () => clock.now })
    const again = await reloaded.getState()
    assert.equal(again.report.id, '2026-12-14')
    assert.equal(again.report.draft.items[0].title, '给 Atlas 添上每周归档')
  } finally { await tmp.cleanup() }
})

test('review, supplement, finalize, revise and version history work as one durable flow', async () => {
  const tmp = await tempDir()
  try {
    const sessions = [rootSession()]
    const clock = { now: NOW_AFTER_TRIGGER }
    const store = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery(sessions), now: () => clock.now, config: { timezone: TZ } })
    await store.tick()
    const week = '2026-12-14'
    let state = await store.getState(week)
    const autoId = state.report.draft.items[0].id

    await assert.rejects(() => store.finalize(week, { confirm: true }), /等待你逐项确认/)
    await assert.rejects(() => store.finalize(week), /需要确认/)

    state = await store.itemAction(week, { action: 'approve', itemId: autoId })
    assert.equal(state.report.draft.items[0].reviewStatus, 'approved')
    assert.equal(state.report.draft.items[0].reviewedAt !== null, true)

    state = await store.itemAction(week, { action: 'add', title: '整理客户反馈并给出下一步', project: '客户成功', status: 'waiting', progress: '完成访谈 5 人\n整理三条优先建议' })
    assert.equal(state.report.draft.items.length, 2)
    const manual = state.report.draft.items.find((item) => item.origin === 'manual')
    assert.equal(manual.reviewStatus, 'edited')
    assert.equal(manual.stats.toolCalls, 0)
    assert.equal(manual.progress.length, 2)

    state = await store.updateMeta(week, { headline: '把客户的声音带进下周。', intro: '手动编入的一条补充记录。' })
    assert.equal(state.report.draft.headline, '把客户的声音带进下周。')
    state = await store.finalize(week, { confirm: true })
    assert.equal(state.report.status, 'final')
    assert.equal(state.report.draft.locked, true)
    assert.equal(state.report.finals.length, 1)
    assert.equal(state.report.finals[0].version, 1)
    assert.equal(state.report.finals[0].headline, '把客户的声音带进下周。')
    assert.equal(state.report.finals[0].items.length, 2)

    await assert.rejects(() => store.itemAction(week, { action: 'approve', itemId: autoId }), /先点「修订这一期」/)
    await assert.rejects(() => store.updateMeta(week, { headline: 'x' }), /先点「修订这一期」/)

    const htmlV1 = await store.exportReport(week)
    assert.equal(htmlV1.version, 1)
    assert.match(htmlV1.html, /<!doctype html>/i)
    assert.match(htmlV1.html, /把客户的声音带进下周/)
    assert.match(htmlV1.html, /整理客户反馈并给出下一步/)
    assert.match(htmlV1.html, /Content-Security-Policy/)
    assert.ok(!/<script\b/i.test(htmlV1.html), 'share page must stay script-free')

    state = await store.reopen(week)
    assert.equal(state.report.status, 'draft')
    assert.equal(state.report.draft.revision, 2)
    assert.equal(state.report.draft.basedOnVersion, 1)
    assert.equal(state.report.finals.length, 1)
    state = await store.itemAction(week, { action: 'update', itemId: autoId, title: '给 Atlas 添上每周归档与分享', status: 'active', progress: '完成第一版\n补齐分享页' })
    assert.equal(state.report.draft.items.find((item) => item.id === autoId).reviewStatus, 'edited')
    state = await store.finalize(week, { confirm: true })
    assert.deepEqual(state.report.finals.map((entry) => entry.version), [1, 2])
    assert.equal(state.report.status, 'final')
    assert.equal(state.report.finals[0].items.find((item) => item.id === autoId).title, '给 Atlas 添上每周归档')
    assert.equal(state.report.finals[1].items.find((item) => item.id === autoId).title, '给 Atlas 添上每周归档与分享')
    const oldHtml = await store.exportReport(week, 1)
    const newHtml = await store.exportReport(week, 2)
    assert.notEqual(oldHtml.html, newHtml.html)
    assert.ok(!oldHtml.html.includes('归档与分享'))
    assert.ok(newHtml.html.includes('归档与分享'))

    const reloaded = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery(sessions), now: () => clock.now })
    const reloadedState = await reloaded.getState(week)
    assert.equal(reloadedState.report.currentVersion, 2)
    assert.equal(reloadedState.report.finals.length, 2)
  } finally { await tmp.cleanup() }
})

test('discovery covers missing weeks up to the catch-up cap and never duplicates', async () => {
  const tmp = await tempDir()
  try {
    const sessions = [rootSession()]
    const clock = { now: NOW_AFTER_TRIGGER }
    const store = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery(sessions), now: () => clock.now, config: { timezone: TZ, maxCatchUpWeeks: 2 } })
    await store.tick()
    clock.now += 28 * 86_400_000
    const result = await store.tick()
    assert.equal(result.created, 2)
    const state = await store.getState()
    const weeks = state.reports.map((report) => report.id)
    assert.equal(weeks.length, 3)
    assert.ok(weeks.includes('2027-01-04'))
    assert.ok(weeks.includes('2027-01-11'))
    assert.ok(!weeks.includes('2027-01-18'))
    assert.ok(state.scheduler.history.some((entry) => entry.action === 'skipped' && /补发 2 周/.test(entry.message)))
    const again = await store.tick()
    assert.equal(again.created, 0)
    assert.equal((await store.getState()).reports.length, 3)
  } finally { await tmp.cleanup() }
})

test('manual discovery works with the schedule off; schedule edits persist and do not backfill', async () => {
  const tmp = await tempDir()
  try {
    const sessions = [rootSession()]
    const clock = { now: NOW_AFTER_TRIGGER }
    const store = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery(sessions), now: () => clock.now, config: { timezone: TZ } })
    await store.tick()
    let state = await store.getState()
    const original = state.report
    const unchanged = await store.discover({ weekStart: '2026-12-14' })
    assert.equal(unchanged.created, false)
    assert.equal((await store.getState()).report.draft.updatedAt, original.draft.updatedAt)
    state = await store.updateSchedule({ enabled: false, time: '09:15', timezone: 'Asia/Tokyo' })
    assert.equal(state.schedule.enabled, false)
    assert.equal(state.schedule.time, '09:15')
    assert.equal(state.schedule.timezone, 'Asia/Tokyo')
    await store.tick()
    assert.equal((await store.getState()).reports.length, 1)
    const manual = await store.discover({ weekStart: '2026-12-07' })
    assert.equal(manual.created, true)
    assert.equal(manual.report.id, '2026-12-07')
    assert.equal(manual.report.draft.items.length, 0)
    assert.equal(manual.report.draft.headline, '这一周留白，也是节奏。')
    await assert.rejects(() => store.discover({ weekStart: '2026-12-22' }), /周一/)
    await assert.rejects(() => store.updateSchedule({ timezone: 'Bad/Zone' }), /时区/)
    const reloaded = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery(sessions), now: () => clock.now })
    const saved = await reloaded.getState()
    assert.equal(saved.schedule.enabled, false)
    assert.equal(saved.schedule.time, '09:15')
    assert.equal(saved.schedule.timezone, 'Asia/Tokyo')
  } finally { await tmp.cleanup() }
})

test('user text is escaped in the standalone share page', async () => {
  const tmp = await tempDir()
  try {
    const store = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery([]), now: () => NOW_AFTER_TRIGGER, config: { timezone: TZ } })
    await store.tick()
    const week = '2026-12-14'
    await store.updateMeta(week, { headline: 'A <script>alert(1)</script> week', intro: 'Intro with <img src=x onerror=1> & "quotes".' })
    await store.itemAction(week, { action: 'add', title: '<b>not bold</b>', progress: '<i>x</i> & y', project: 'demo', status: 'active' })
    await store.finalize(week, { confirm: true })
    const exported = await store.exportReport(week)
    assert.ok(!exported.html.includes('<script>alert'))
    assert.ok(exported.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
    assert.ok(exported.html.includes('&lt;b&gt;not bold&lt;/b&gt;'))
    assert.ok(!/<img\s+src=x/i.test(exported.html))
    assert.ok(exported.html.includes('WEEKLY EDITION / THE WORK'))
    assert.ok(!exported.html.includes('03 — THE WORK'))
    assert.ok(!exported.html.includes('WEEKLY EDITION ·'))
  } finally { await tmp.cleanup() }
})

test('progress limits reject overlong or excessive input instead of silently truncating', async () => {
  const tmp = await tempDir()
  try {
    const store = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery([rootSession()]), now: () => NOW_AFTER_TRIGGER, config: { timezone: TZ } })
    await store.tick()
    const week = '2026-12-14'
    const before = await store.getState(week)
    const item = before.report.draft.items[0]
    await assert.rejects(
      () => store.itemAction(week, { action: 'update', itemId: item.id, progress: '一\n二\n三\n四\n五\n六\n七' }),
      /最多 6 条/,
    )
    await assert.rejects(
      () => store.itemAction(week, { action: 'update', itemId: item.id, progress: '长'.repeat(221) }),
      /220/,
    )
    await assert.rejects(
      () => store.itemAction(week, { action: 'add', title: 'x', status: 'active', progress: '一\n二\n三\n四\n五\n六\n七' }),
      /最多 6 条/,
    )
    const after = await store.getState(week)
    assert.equal(after.report.draft.items.length, 1)
    assert.equal(after.report.draft.items[0].title, item.title)
    assert.equal(after.report.draft.items[0].reviewStatus, 'pending')
    const state = await store.itemAction(week, { action: 'update', itemId: item.id, progress: '一\n二\n三\n四\n五\n六' })
    assert.equal(state.report.draft.items[0].progress.length, 6)
  } finally { await tmp.cleanup() }
})

test('partial discovery is surfaced and must be acknowledged before finalizing', async () => {
  const tmp = await tempDir()
  try {
    const base = fakeQuery([
      rootSession(),
      { header: { version: 4, id: 'session-bad', createdAt: Date.parse('2026-12-16T09:00:00+08:00'), cwd: '/Users/demo/broken', isSeeded: false }, events: [] },
    ])
    base.listEvents = async (id) => {
      if (id === 'session-bad') throw new Error('permission denied by test')
      return base.sessions.find((session) => session.header.id === id).events
    }
    const store = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: base, now: () => NOW_AFTER_TRIGGER, config: { timezone: TZ } })
    await store.tick()
    const week = '2026-12-14'
    let state = await store.getState(week)
    assert.equal(state.report.scan.warnings.length, 1)
    assert.equal(state.report.scan.warnings[0].sessionId, 'session-bad')
    assert.match(state.report.scan.warnings[0].message, /permission denied/)
    const item = state.report.draft.items[0]
    await store.itemAction(week, { action: 'approve', itemId: item.id })
    await assert.rejects(() => store.finalize(week, { confirm: true }), /未能读取/)
    state = await store.finalize(week, { confirm: true, warningsAcknowledged: true })
    assert.equal(state.report.status, 'final')
    assert.equal(state.report.finals[0].scan.warnings, 1)
  } finally { await tmp.cleanup() }
})

test('a concise share omits evidence, tool names, files, IDs and scanned counts', async () => {
  const tmp = await tempDir()
  try {
    const store = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery([rootSession()]), now: () => NOW_AFTER_TRIGGER, config: { timezone: TZ } })
    await store.tick()
    const week = '2026-12-14'
    let state = await store.getState(week)
    await store.itemAction(week, { action: 'approve', itemId: state.report.draft.items[0].id })
    await store.finalize(week, { confirm: true })
    const full = await store.exportReport(week)
    const concise = await store.exportReport(week, undefined, { omitEvidence: true })
    assert.equal(full.omitEvidence, false)
    assert.equal(concise.omitEvidence, true)
    assert.ok(full.html.includes('来源会话'))
    assert.ok(full.html.includes('apply_patch'))
    assert.ok(full.html.includes('src/report.js'))
    assert.ok(full.html.includes('root-1'))
    assert.ok(!concise.html.includes('来源会话'))
    assert.ok(!concise.html.includes('apply_patch'))
    assert.ok(!concise.html.includes('src/report.js'))
    assert.ok(!concise.html.includes('root-1'))
    assert.ok(!concise.html.includes('class="evidence"'))
    assert.ok(!concise.html.includes('本机会话被扫描'))
    assert.ok(concise.html.includes('简洁分享版'))
    assert.ok(concise.html.includes('给 Atlas 添上每周归档'))
    assert.ok(concise.html.includes('批量归档与历史版本'))
    assert.ok(concise.html.includes('desc-lede'))
    assert.ok(concise.html.includes('desc-points'))
  } finally { await tmp.cleanup() }
})

test('previous Weekfold state is copied once into the new Weektrace data file', async () => {
  const tmp = await tempDir()
  try {
    const legacyDir = path.join(tmp.dir, 'weekfold')
    const oldStore = new WeektraceStore({ dataDir: legacyDir, sessionQuery: fakeQuery([rootSession()]), now: () => NOW_AFTER_TRIGGER, config: { timezone: TZ } })
    await oldStore.tick()
    const legacyFile = path.join(legacyDir, 'weekfold.json')
    await fs.rename(path.join(legacyDir, 'weektrace.json'), legacyFile)
    const newDir = path.join(tmp.dir, 'weektrace')
    const migrated = new WeektraceStore({
      dataDir: newDir, sessionQuery: fakeQuery([rootSession()]), now: () => NOW_AFTER_TRIGGER,
      config: { timezone: TZ }, legacyFiles: [legacyFile],
    })
    const state = await migrated.getState()
    assert.equal(state.report.id, '2026-12-14')
    assert.equal(state.report.draft.items.length, 1)
    const raw = JSON.parse(await fs.readFile(path.join(newDir, 'weektrace.json'), 'utf8'))
    assert.equal(raw.reports.length, 1)
    assert.equal((await fs.readFile(legacyFile, 'utf8')).length > 0, true, 'legacy file is left untouched')
  } finally { await tmp.cleanup() }
})
