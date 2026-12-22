import test from 'node:test'
import assert from 'node:assert/strict'
import { assertWeekStart } from '../src/time.js'
import { buildItem, discoverWeek, extractHighlights, suggestStatus } from '../src/discover.js'
import { PRIOR_MONDAY, TZ, chatOnlySession, event, fakeQuery, rootSession, subagentSession } from './helpers.mjs'

const bounds = assertWeekStart(PRIOR_MONDAY, TZ)
const nowMs = Date.parse('2026-12-21T18:39:00+08:00')

test('one root session with tool calls becomes a reviewable evidence-backed item', async () => {
  const sessions = [
    rootSession(),
    subagentSession(),
    chatOnlySession(),
    { header: { version: 4, id: 'session-too-new', createdAt: Date.parse('2026-12-22T09:00:00+08:00'), cwd: '/tmp/new', isSeeded: false }, events: [event('tool/call', Date.parse('2026-12-22T09:01:00+08:00'), { name: 'bash', arguments: '{}' }, 1)] },
  ]
  const result = await discoverWeek({
    sessionQuery: fakeQuery(sessions), weekStart: PRIOR_MONDAY, weekEndDate: bounds.weekEndDate,
    startMs: bounds.startMs, endMs: bounds.endMs, timeZone: TZ, nowMs,
  })
  assert.equal(result.items.length, 1)
  assert.equal(result.scan.scannedSessions, 4)
  assert.equal(result.scan.skippedSubagents, 1)
  assert.equal(result.scan.candidateSessions, 1)
  const item = result.items[0]
  assert.equal(item.title, '给 Atlas 添上每周归档')
  assert.equal(item.project, 'atlas')
  assert.equal(item.origin, 'discovered')
  assert.equal(item.reviewStatus, 'pending')
  assert.equal(item.status, 'delivered')
  assert.equal(item.stats.turns, 2)
  assert.equal(item.stats.toolCalls, 4)
  assert.equal(item.stats.toolFailures, 1)
  assert.equal(item.stats.activeDays, 1)
  assert.equal(item.stats.filesModified, 2)
  assert.ok(item.progress[0].includes('已提交并推送到 GitHub'))
  assert.ok(item.progress.some((line) => /新增功能/.test(line)))
  assert.ok(!item.progress.some((line) => /仍需你确认|断言/.test(line)))
  assert.equal(item.evidence.sessions[0].id, 'session-root-1')
  assert.deepEqual(item.evidence.sessions[0].filesModified.sort(), ['README.md', 'src/report.js'])
  assert.equal(item.evidence.sessions[0].toolNames.find((tool) => tool.name === 'bash').count, 2)
  assert.equal(result.stats.turns, 2)
  assert.equal(result.stats.toolCalls, 4)
  assert.equal(result.stats.daily.length, 7)
  assert.equal(result.stats.daily.find((day) => day.date === '2026-12-17').toolCalls, 4)
  assert.equal(result.scan.warnings.length, 0)
})

test('work from outside the week is not counted', () => {
  const fixture = rootSession({ anchor: Date.parse('2026-12-10T10:00:00+08:00') })
  const item = buildItem({
    header: fixture.header, events: fixture.events, startMs: bounds.startMs, endMs: bounds.endMs,
    timeZone: TZ, nowIso: new Date(nowMs).toISOString(),
  })
  assert.equal(item.stats.toolCalls, 0)
  assert.equal(item.stats.turns, 0)
})

test('highlights are extractive, deduplicated and do not invent a score', () => {
  const lines = extractHighlights([
    { turn: 1, text: '## 目标已完成\n\n已经完成交付。\n\n### 核心成果\n- **新增批处理导出**：覆盖 12 个场景\n- **支持离线归档**：保留历史版本\n- 仍需你确认下个版本细节\n- mock 断言 61 项通过' },
    { turn: 2, text: '已提交并推送到 GitHub。\n\n- 提交：abc123 release v1.4.0' },
  ])
  assert.match(lines[0], /^已提交并推送到 GitHub/)
  assert.ok(lines.some((line) => /新增批处理导出/.test(line)))
  assert.ok(lines.some((line) => /支持离线归档/.test(line)))
  assert.ok(lines.length <= 4)
  assert.ok(!lines.some((line) => /仍需你确认|mock|断言|提交：/.test(line)))
})

test('status suggestion stays conservative and labels blocked work separately', () => {
  assert.equal(suggestStatus({ lastTurnReason: 'completed', lastText: '已发布并完成交付。' }), 'delivered')
  assert.equal(suggestStatus({ lastTurnReason: 'completed', lastText: '仍在实现中，下一次继续。' }), 'active')
  assert.equal(suggestStatus({ lastTurnReason: 'completed', lastText: '仍待你确认凭据后才能继续。' }), 'waiting')
  assert.equal(suggestStatus({ lastTurnReason: 'error', lastText: '已提交' }), 'waiting')
})
