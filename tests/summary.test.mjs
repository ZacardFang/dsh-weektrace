import test from 'node:test'
import assert from 'node:assert/strict'
import { WeektraceStore } from '../src/store.js'
import { describeItem, deriveCapabilities, deriveProblem, deriveRisks, cleanProblem, cleanRisks } from '../src/summary.js'
import { fakeQuery, rootSession, tempDir, NOW_AFTER_TRIGGER, TZ } from './helpers.mjs'

function item(overrides = {}) {
  return {
    title: '示例工作项',
    progress: [],
    problem: '',
    evidence: { sessions: [] },
    ...overrides,
  }
}

test('deriveProblem skips injected instructions and follow-ups, takes the real ask', () => {
  const it = item({
    evidence: {
      sessions: [{
        userPrompts: [
          'AGENTS.md instructions for /Users/demo/project PROJECT KNOWLEDGE BASE Generated: 2026-03-16',
          'continue',
          '我想把每周的工作整理成可以审核、可以分享的周报。',
          '再补一句',
        ],
      }],
    },
  })
  assert.equal(deriveProblem(it), '把每周的工作整理成可以审核、可以分享的周报')
})

test('deriveProblem drops how-to questions and trims trailing punctuation', () => {
  const it = item({
    evidence: { sessions: [{ userPrompts: ['我想重做管理后台的视觉，功能保持不变；如何高质量完成这个任务？要求有设计感'] }] },
  })
  assert.equal(deriveProblem(it), '重做管理后台的视觉，功能保持不变；要求有设计感')
})

test('deriveProblem compacts a real ask into a report-ready sentence', () => {
  const it = item({
    evidence: {
      sessions: [{
        userPrompts: [
          '目标实现一个电商套图的dsh插件： 对比竞品为https://ai.linkfox.com/draw/product-image-suite 期望能复刻linkfox 的套图功能和生成效果； 先梳理处理详细需求；过程中你可以安装依赖的插件辅助分析竞品软件功能；目标先制定完整方案',
        ],
      }],
    },
  })
  assert.equal(deriveProblem(it), '实现一个电商套图的 DSH 插件；复刻 Linkfox 的套图功能和生成效果')
})

test('deriveProblem cuts a long ask at the first semicolon inside the window', () => {
  const ask = `实现一个电商套图插件，对比竞品并复刻它的套图功能和生成效果，同时要照顾到多平台规范；${'后续细节'.repeat(40)}`
  const it = item({ evidence: { sessions: [{ userPrompts: [ask] }] } })
  const problem = deriveProblem(it)
  assert.ok(problem.length <= 150)
  assert.ok(problem.startsWith('实现一个电商套图插件'))
  assert.ok(!problem.endsWith('；'))
})

test('deriveProblem returns an empty string when there is nothing real to quote', () => {
  assert.equal(deriveProblem(item()), '')
  assert.equal(deriveProblem(item({ evidence: { sessions: [{ userPrompts: ['ok', '继续'] }] } })), '')
})

test('deriveCapabilities keeps delivered capabilities and drops process and risk lines', () => {
  const it = item({
    progress: [
      '已提交并推送到 GitHub',
      '14 个 Agent 工具 + 侧边栏「电商套图」工作台（5 个标签页）',
      '新增 拼多多、抖音电商、淘宝 3 个平台（共 15 个平台档案）',
      '确认方案后再实现，从一个主要页面开始。',
      '覆盖率门禁会误拦，也会漏拦，导致审批被挡。',
      'tests/cs 8 项通过',
    ],
  })
  assert.deepEqual(deriveCapabilities(it), [
    '14 个 Agent 工具 + 侧边栏「电商套图」工作台（5 个标签页）',
    '新增 拼多多、抖音电商、淘宝 3 个平台（共 15 个平台档案）',
  ])
})

test('deriveCapabilities ignores an English commit title but picks a Chinese delivered sentence', () => {
  const commitOnly = item({
    progress: ['已提交并推送到 origin/dev。', '视觉调整不得隐藏用户完成任务所需的功能。'],
    evidence: {
      sessions: [{
        assistantExcerpt: '已提交并推送到 origin/dev。 提交：61c5ee5 — style: refine admin console visual system 远端检查钩子通过，当前本地与 origin/dev 同步。',
      }],
    },
  })
  assert.deepEqual(deriveCapabilities(commitOnly), [])

  const delivered = item({
    progress: ['已提交并推送到 origin/dev。'],
    evidence: { sessions: [{ assistantExcerpt: '已提交并推送到 origin/dev。 新增 统一的视觉规范，覆盖 6 个页面。' }] },
  })
  assert.deepEqual(deriveCapabilities(delivered), ['新增 统一的视觉规范，覆盖 6 个页面'])
})

test('deriveCapabilities keeps a feature line that says 零依赖 instead of reading it as a risk', () => {
  const it = item({ progress: ['独立平台库：零依赖，支持 15 个平台规范'] })
  assert.deepEqual(deriveCapabilities(it), ['独立平台库：零依赖，支持 15 个平台规范'])
  assert.deepEqual(deriveRisks(it), [])
})

test('deriveRisks keeps stated limits from progress and ignores confirmations and advice', () => {
  const it = item({
    progress: [
      '已同步 origin/dev 最新代码，无冲突。',
      '工作台的“今日会话”和“首次响应”接口支持取值，但当前前端请求只传 shop_id，未传这两个指标的值。',
      '视觉调整不得隐藏用户完成任务所需的功能。',
    ],
    evidence: { sessions: [{ assistantExcerpt: '持久化异常时仍会按发送成功时间补记。' }] },
  })
  const risks = deriveRisks(it)
  assert.ok(risks.some((line) => line.includes('只传 shop_id')))
  assert.ok(risks.includes('视觉调整不得隐藏用户完成任务所需的功能'))
  assert.ok(!risks.some((line) => line.includes('无冲突')))
  assert.ok(!risks.some((line) => line.includes('异常时')))
})

test('deriveRisks reads a 运行提示 line from the assistant excerpt', () => {
  const it = item({
    evidence: {
      sessions: [{
        assistantExcerpt: '验证 tests/cs 8 项通过 提交：cc79157 fix(cs): keep first response metric 运行提示：需完整重启 Electron 客户端以加载新主进程逻辑，启用前的请求不会回填。',
      }],
    },
  })
  assert.deepEqual(deriveRisks(it), ['需完整重启 Electron 客户端以加载新主进程逻辑，启用前的请求不会回填'])
})

test('describeItem prefers the user-written problem and clears back to the derived one', () => {
  const base = item({
    progress: ['新增 拼多多、抖音电商、淘宝 3 个平台（共 15 个平台档案）'],
    evidence: { sessions: [{ userPrompts: ['我想把每周的工作整理成可以审核的周报。'] }] },
  })
  assert.equal(describeItem({ ...base, problem: '周报难以审核与分享' }).problem, '周报难以审核与分享')
  assert.equal(describeItem({ ...base, problem: '' }).problem, '把每周的工作整理成可以审核的周报')
})

test('describeItem prefers user-written risks and falls back when cleared', () => {
  const base = item({ progress: ['视觉调整不得隐藏用户完成任务所需的功能。'] })
  assert.deepEqual(describeItem({ ...base, risks: [' 品牌色对比度不够 '] }).risks, ['品牌色对比度不够'])
  assert.deepEqual(describeItem({ ...base, risks: [] }).risks, ['视觉调整不得隐藏用户完成任务所需的功能'])
  assert.deepEqual(describeItem(base).risks, ['视觉调整不得隐藏用户完成任务所需的功能'])
})

test('cleanProblem trims and caps the override, blank becomes a clear marker', () => {
  assert.equal(cleanProblem(undefined), undefined)
  assert.equal(cleanProblem('  '), '')
  assert.equal(cleanProblem('  周报  难以审核 '), '周报 难以审核')
  assert.equal(cleanProblem('字'.repeat(300)).length, 200)
})

test('cleanRisks normalises lines and caps at three', () => {
  assert.equal(cleanRisks(undefined), undefined)
  assert.deepEqual(cleanRisks('  甲风险 \n\n 乙风险 '), ['甲风险', '乙风险'])
  assert.deepEqual(cleanRisks(['一', '二', '三', '四']), ['一', '二', '三'])
})

test('store reportView attaches descriptions and update / add keep problem and risks overrides', async () => {
  const tmp = await tempDir()
  try {
    const store = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery([rootSession()]), now: () => NOW_AFTER_TRIGGER, config: { timezone: TZ } })
    await store.tick()
    const week = '2026-12-14'
    let state = await store.getState(week)
    const auto = state.report.draft.items[0]
    assert.ok(auto.description, 'draft items carry a description')
    assert.equal(typeof auto.description.problem, 'string')
    assert.ok(Array.isArray(auto.description.capabilities))
    assert.ok(auto.description.capabilities.length > 0)
    assert.ok(Array.isArray(auto.description.risks))

    state = await store.itemAction(week, { action: 'approve', itemId: auto.id })
    state = await store.itemAction(week, { action: 'update', itemId: auto.id, problem: '周报难以审核与分享', risks: ['旧数据还没有回填', '需要手动刷新一次'] })
    let updated = state.report.draft.items.find((entry) => entry.id === auto.id)
    assert.equal(updated.problem, '周报难以审核与分享')
    assert.equal(updated.description.problem, '周报难以审核与分享')
    assert.deepEqual(updated.description.risks, ['旧数据还没有回填', '需要手动刷新一次'])

    state = await store.itemAction(week, { action: 'add', title: '整理客户反馈', project: '客户成功', status: 'waiting', progress: ['完成访谈 5 人\n整理三条优先建议'], problem: '客户反馈散落在群里', risks: ['访谈样本只有 6 人。见 docs/research/customer-interviews.md'] })
    const manual = state.report.draft.items.find((entry) => entry.origin === 'manual')
    assert.equal(manual.problem, '客户反馈散落在群里')
    assert.equal(manual.description.problem, '客户反馈散落在群里')
    assert.deepEqual(manual.description.risks, ['访谈样本只有 6 人。见 docs/research/customer-interviews.md'])

    state = await store.itemAction(week, { action: 'update', itemId: auto.id, problem: '', risks: [] })
    updated = state.report.draft.items.find((entry) => entry.id === auto.id)
    assert.equal(updated.problem, '')
    assert.ok(updated.description.problem.length > 0, 'clearing falls back to the derived problem')
    assert.deepEqual(updated.description.risks, deriveRisks(updated), 'clearing falls back to the derived risks')

    state = await store.finalize(week, { confirm: true })
    const snapshot = state.report.finals[0].items.find((entry) => entry.id === auto.id)
    assert.ok(snapshot.description, 'final snapshot items carry a description')
    const html = await store.exportReport(week)
    assert.match(html.html, /desc-lede/)
    assert.match(html.html, /desc-points/)
    assert.match(html.html, /desc-risk/)
    assert.match(html.html, /访谈样本只有 6 人/)
    assert.match(html.html, /整理客户反馈/)

    const concise = await store.exportReport(week, undefined, { omitEvidence: true })
    assert.match(concise.html, /风险项/)
    assert.match(concise.html, /访谈样本只有 6 人/)
    assert.ok(!concise.html.includes('customer-interviews.md'), 'concise share redacts file paths in risks')
  } finally {
    await tmp.cleanup()
  }
})
