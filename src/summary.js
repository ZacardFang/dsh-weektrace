// 每个工作项的「汇报式描述」：解决了什么问题 / 实现了什么能力 / 还有什么风险。
// 只做确定性的摘录、过滤与剪裁，不调用模型，每一句都来自会话证据或工作项自己的进展。

export const PROBLEM_MAX = 200
export const RISK_MAX = 220
export const MAX_RISKS = 3

const MAX_PROBLEM = 110
const HARD_PROBLEM = 150
const MAX_FRAGMENT = 220
const MAX_CAPABILITIES = 3

const PROMPT_NOISE = /(?:^|\s)(?:AGENTS\.md\b|PROJECT KNOWLEDGE BASE\b|Files mentioned by the user:|Here (?:is|are) the files|<environment\b|#+\s*AGENTS\b)/i
const PROMPT_FOLLOWUP = /^(?:continue|ok(?:ay)?|yes|no|thanks?|继续|好的?|可以|行|嗯+|确认|是的|对|谢谢|收到|明白|go on)[。.!！?？…\s]*$/i

// 用户是在布置做法步骤，不是在陈述要解决的问题。
const ASK_PROCESS = /^(?:先|然后|最后|接着|过程中|请你?先|请帮我|帮我|你(?:可以|先|要|需要|来)|注意|记住|不要|别|接下来)/
const WISH_PREFIX = /^(?:我(?:想要|想|希望|需要|要)|我希望|我想|我想要|期望(?:能够?)?|希望(?:能够?)?|目标(?:是|为)?|我发现|发现|帮我|请你?)\s*/
const URL_REFERENCE = /(?:对比竞品为|竞品(?:为|是)?|参考(?:链接)?|见)?\s*https?:\/\/\S+/gi

// 汇报里不该出现的：提交流程、测试执行、分支/仓库这类过程信息。
const META_LINE = /(?:已提交|已推送|已同步|已合并|已归档|代码审查通过|提交[:：]|分支[:：]|仓库[:：]|^commit\b|^git\b|^push\b|^tests?[\/ ](?:.*(?:通过|项))?$|\d+\s*项(?:测试|断言)?\s*通过|^验证\b|^npm |^pnpm |^yarn |^改动\s*\d+\s*个文件)/i
// 还在讨论、约束或计划中的话，不是已实现的能力（它们属于「风险项」）。
const PLAN_LINE = /(?:确认方案|需要先|必须先|请先|不要自行|不得|如发现|仍待|仍需|待你|下一步|接下来|待确认|未完成|尚未|不包含|不涉及|并不|仍未|未传|会误|会漏|可能|导致|风险|无法|失败时|出错)/
const META_TAIL = /(?:远端检查|当前本地|本地与\s*origin|提交钩子|运行提示|已同步\s*origin).*$/

// 只有测试文件的行是在记录验证，不是在说交付了什么。
const TEST_ONLY = /^(?:新增|添加|补充|编写|更新)?\s*(?:tests?\/|test_[^\s]+|[\w./-]+\.test\.[a-z]+)/
// 英文 conventional-commit 标题属于提交记录，不是给汇报读者看的成果。
const COMMIT_TITLE = /^(?:feat|fix|style|chore|refactor|docs|test|build|ci|perf)(?:\([^)]*\))?:\s/i

const RESULT_WORD = /(?:已发布|上线|交付|落地|完成|实现|支持|新增|修复|优化|重构|替换|统一|打通|收敛|接入)/
const DELIVERABLE_WORD = /(?:工作台|插件|模块|功能|指标|接口|规则|规范|视觉|组件|页面|工具|脚本|平台|标签页|按钮|表单|表格|配色|主题|卡片|店铺|后台|登录|模型|服务|任务|能力|流程|体系|方案|清单|门禁|测试)/
const WEAK_WORD = /(?:文档|测试|记录|代码|会话|配置)/

// 风险句：会出错 / 会被误拦 / 做不到 / 有前提 / 还要注意。
const RISK_STRONG = /(?:风险|会误|会漏|误拦|漏拦|漏掉|无法|不能|不支持|仅支持|只支持|只覆盖|只作用|只能|尚未|暂未|暂不|仍未|未回填|不回填|未传|未填|未带|需(?:要)?(?:完整)?重启|必须先|需先|请先|冲突|限制|前提|失败时|出错|发现不了|读不出|未覆盖|未处理|未适配|未实现|未完成|未通过|待确认|遗留|取决于|依赖|不得|导致|检不到|找不到|看不到)/
const RISK_WEAK = /(?:可能|如果|注意|后续|下一步|边界|风险)/
// 「无冲突」「没有风险」是在说没事，不能当风险。
const RISK_NEGATED = /(?:无|没有|不存在)(?:阻塞)?冲突|无风险|没有风险|(?:零|无|不)依赖|无阻塞/g

export function tidy(text) {
  return String(text ?? '')
    .replace(/\s+/g, ' ')
    .replace(/([：，。；！？])\s+/g, '$1')
    .trim()
}

function trimPunctuation(text) {
  return text.replace(/[；;，,、:：。.\s]+$/u, '')
}

function clip(text, max) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

function dedupe(list) {
  return [...new Set(list)]
}

function humanizeBrands(text) {
  return text
    .replace(/([\u4e00-\u9fff])(?=(?:dsh|linkfox|codex)\b)/gi, '$1 ')
    .replace(/\bdsh\b/gi, 'DSH')
    .replace(/\blinkfox\b/gi, 'Linkfox')
    .replace(/\bcodex\b/gi, 'Codex')
    .replace(/\b(DSH|Linkfox|Codex)(?=[\u4e00-\u9fff])/g, '$1 ')
}

/** 去掉「如何使用…？」这类方法性提问，留下真正要解决的问题。 */
function dropQuestions(text) {
  const kept = text.replace(/(?:如何|怎么|怎样)[^。！？?]*[？?]/g, '').trim()
  return kept.length >= 8 ? kept : text
}

/** 把用户的口语诉求压成一句汇报用的「问题陈述」。 */
function compactAsk(text) {
  const plain = dropQuestions(text)
  const pieces = []
  for (const sentence of plain.split(/[；;。\n]+/)) {
    let chunk = sentence.replace(URL_REFERENCE, '')
    chunk = chunk.replace(/^参[考照]\s*\S+?[，,]\s*/, '')
    chunk = chunk.replace(/^[\s:：]+/, '').trim()
    for (let piece of chunk.split(/[：:]+/)) {
      piece = piece.trim()
      if (piece.length < 4) continue
      if (ASK_PROCESS.test(piece) || ASK_PROCESS.test(piece.replace(WISH_PREFIX, ''))) continue
      piece = trimPunctuation(piece.replace(WISH_PREFIX, '').replace(/^[，,、\s]+/, '').trim())
      if (piece) pieces.push(piece)
    }
  }
  return humanizeBrands(pieces.join('；')) || humanizeBrands(plain)
}

/**
 * 从会话里用户真正提出的第一个问题，得到「解决了什么问题」。
 */
export function deriveProblem(item) {
  for (const session of item?.evidence?.sessions ?? []) {
    for (const raw of session.userPrompts ?? []) {
      const text = tidy(raw)
      if (text.length < 8 || PROMPT_NOISE.test(text) || PROMPT_FOLLOWUP.test(text)) continue
      const plain = compactAsk(text)
      if (!plain) continue
      if (plain.length <= MAX_PROBLEM) return trimPunctuation(plain)
      const cut = plain.indexOf('；')
      if (cut >= 30 && cut <= MAX_PROBLEM) return trimPunctuation(plain.slice(0, cut))
      return trimPunctuation(clip(plain, HARD_PROBLEM))
    }
  }
  return ''
}

function score(text) {
  if (text.length < 8 || text.length > MAX_FRAGMENT) return -1
  if (META_LINE.test(text) || PLAN_LINE.test(text) || COMMIT_TITLE.test(text) || TEST_ONLY.test(text)) return -1
  // 限制、风险、建议都是在说「没做到 / 还要注意」，算风险项不算能力。
  if (looksLikeRisk(text)) return -1
  const result = RESULT_WORD.test(text)
  const deliverable = DELIVERABLE_WORD.test(text)
  if (!result && !deliverable) return -1
  const weak = WEAK_WORD.test(text)
  const digit = /\d/.test(text)
  if (result && !(deliverable || weak || digit)) return -1
  return (result ? 3 : 0) + (deliverable ? 2 : 0) + (weak ? 1 : 0) + (digit ? 1 : 0)
}

function stripMeta(raw) {
  let text = tidy(raw)
  text = text.replace(/^提交[:：]\s*[0-9a-f]{4,}\s*[—–-]\s*/i, '')
  text = text.replace(META_TAIL, '')
  return trimPunctuation(text)
}

/** 「实现了什么能力」：先看工作项自己的进展，没有交付句时再去助手结论里找。 */
export function deriveCapabilities(item) {
  const fromProgress = dedupe((item?.progress ?? [])
    .map(tidy)
    .filter((line) => score(line) >= 3))
  if (fromProgress.length) return fromProgress.slice(0, MAX_CAPABILITIES)

  const fromExcerpt = []
  for (const session of item?.evidence?.sessions ?? []) {
    const excerpt = String(session.assistantExcerpt ?? '')
    for (const raw of excerpt.split(/[。\n]/)) {
      const text = stripMeta(raw)
      if (score(text) < 3) continue
      fromExcerpt.push(text)
      if (fromExcerpt.length >= MAX_CAPABILITIES) break
    }
    if (fromExcerpt.length >= MAX_CAPABILITIES) break
  }
  return dedupe(fromExcerpt)
}

function riskText(raw) {
  let text = tidy(raw)
  text = text.replace(/^[-—–*#\s]+/, '')
  text = text.replace(/^运行提示[:：]\s*/, '')
  text = text.replace(/^风险(?:项)?[:：]\s*/, '')
  text = text.replace(/^这?带来(?:两个|三个|几个)?(?:实际)?风险[:：]\s*/, '')
  text = text.replace(/^更麻烦的是/, '')
  text = text.replace(/^另外[，,]?\s*/, '')
  return trimPunctuation(text)
}

function looksLikeRisk(text) {
  if (text.length < 10) return false
  // 表格残片与「建议：…」是在给方案，不是陈述风险。
  if (/\|\s*-{2,}/.test(text) || /^建议[:：]|^另?建议/.test(text)) return false
  const probe = text.replace(RISK_NEGATED, '')
  return RISK_STRONG.test(probe) || RISK_WEAK.test(probe)
}

function riskWeight(text) {
  const probe = text.replace(RISK_NEGATED, '')
  let weight = RISK_STRONG.test(probe) ? 3 : 0
  if (RISK_WEAK.test(probe)) weight += 1
  weight += Math.min(3, (probe.match(/(?:误|漏|无法|不能|不得|需|未|仅|只|限)/g) ?? []).length)
  return weight
}

function bigrams(text) {
  const flat = text.replace(/[\s，。；：、！？,.!?;:()（）“”"'…—–\-≥≥]/g, '')
  const set = new Set()
  for (let i = 0; i < flat.length - 1; i++) set.add(flat.slice(i, i + 2))
  return set
}

function overlaps(a, b) {
  const left = bigrams(a)
  const right = bigrams(b)
  if (!left.size || !right.size) return false
  let shared = 0
  for (const gram of left) if (right.has(gram)) shared += 1
  return shared / Math.min(left.size, right.size) > 0.34
}

/** 「风险项」：进展句里写明的限制/风险优先，其次是助手结论里的提醒句。 */
export function deriveRisks(item) {
  const pool = []
  const consider = (raw, priority) => {
    const text = clip(riskText(raw), RISK_MAX)
    if (!looksLikeRisk(text)) return
    if (pool.some((entry) => overlaps(entry.text, text))) return
    pool.push({ text, priority, weight: riskWeight(text) })
  }
  for (const line of item?.progress ?? []) consider(line, 10)
  for (const session of item?.evidence?.sessions ?? []) {
    const excerpt = String(session.assistantExcerpt ?? '')
    for (const segment of excerpt.split(/[。\n]/)) {
      if (segment.includes('运行提示')) {
        for (const piece of segment.split(/运行提示[:：]/)) consider(piece, 0)
      } else {
        consider(segment, 0)
      }
    }
  }
  return pool
    .sort((a, b) => (b.weight + b.priority) - (a.weight + a.priority))
    .slice(0, MAX_RISKS)
    .map((entry) => entry.text)
}

export function cleanProblem(value) {
  if (value === undefined || value === null) return undefined
  const text = tidy(value)
  return text ? text.slice(0, PROBLEM_MAX) : ''
}

export function cleanRisks(value) {
  if (value === undefined || value === null) return undefined
  const raw = typeof value === 'string' ? value.split(/\r?\n/) : Array.isArray(value) ? value : []
  return raw
    .map((line) => tidy(line))
    .filter(Boolean)
    .slice(0, MAX_RISKS)
    .map((line) => line.slice(0, RISK_MAX))
}

/** 工作项在视图里的描述：用户写下的 problem / risks 优先，空则用派生的。 */
export function describeItem(item) {
  const own = tidy(item?.problem)
  const risks = cleanRisks(item?.risks) ?? []
  return {
    problem: own ? clip(own, PROBLEM_MAX) : deriveProblem(item),
    capabilities: deriveCapabilities(item),
    risks: risks.length ? risks : deriveRisks(item),
  }
}
