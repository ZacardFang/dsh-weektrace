import path from 'node:path'

const DAY_MS = 86_400_000
const STATUSES = new Set(['delivered', 'active', 'waiting', 'exploring'])

export const ITEM_STATUSES = [...STATUSES]

function contentText(message) {
  if (!message || !Array.isArray(message.content)) return ''
  return message.content
    .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
}

export function cleanText(raw) {
  return String(raw ?? '')
    .replace(/!\[([^\]]*)\]\((?:<[^>]*>|[^)]*)\)/g, '$1')
    .replace(/\[([^\]]+)\]\((?:<[^>]*>|[^)]*)\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/^\s*(?:#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/[✅✓✔️]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([，。；：！？])/g, '$1')
    .trim()
}

export function clip(value, max) {
  const text = String(value ?? '').trim()
  if (text.length <= max) return text
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`
}

function safeJson(raw) {
  try {
    const value = JSON.parse(raw)
    return value && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}

function patchFiles(input) {
  const files = []
  if (typeof input !== 'string') return files
  const normalized = input.replace(/\\n/g, '\n').replace(/\\r/g, '\r')
  for (const match of normalized.matchAll(/\*\*\*\s+(?:Add|Update|Delete) File:\s*([^\n\r]+)/g)) {
    files.push(match[1].trim())
  }
  for (const match of normalized.matchAll(/^\+\+\+\s+b\/([^\n\r]+)$/gm)) files.push(match[1].trim())
  return files
}

export function collectModifiedFiles(toolName, rawArgs, cwd) {
  const rawText = typeof rawArgs === 'string' ? rawArgs : JSON.stringify(rawArgs ?? '')
  if (!/write|edit|apply_patch|patch|create_file|replace/i.test(toolName) && !/apply_patch|\*\*\*\s+(?:Add|Update|Delete) File/.test(rawText)) return []
  const args = typeof rawArgs === 'string' ? safeJson(rawArgs) : (rawArgs && typeof rawArgs === 'object' ? rawArgs : null)
  const result = []
  if (args) {
    for (const key of ['file_path', 'path', 'target_file', 'filePath', 'filename']) {
      if (typeof args[key] === 'string' && args[key].trim()) result.push(args[key].trim())
    }
    if (typeof args.input === 'string') result.push(...patchFiles(args.input))
    if (typeof args.patch === 'string') result.push(...patchFiles(args.patch))
    if (typeof args.patchText === 'string') result.push(...patchFiles(args.patchText))
    if (typeof args.patch_text === 'string') result.push(...patchFiles(args.patch_text))
  }
  if (/apply_patch|\*\*\*\s+(?:Add|Update|Delete) File/.test(rawText)) result.push(...patchFiles(rawText))
  return [...new Set(result)].map((file) => {
    if (path.isAbsolute(file) && cwd) {
      const relative = path.relative(cwd, file)
      if (!relative.startsWith('..') && !path.isAbsolute(relative)) return relative
    }
    return file.replace(/^\.\//, '')
  }).filter((file) => file && file.length < 260)
}

function bulletsFrom(text) {
  const out = []
  let section = ''
  for (const raw of text.split('\n')) {
    const heading = raw.match(/^\s*#{1,6}\s+(.+)$/)
    if (heading) {
      section = cleanText(heading[1])
      continue
    }
    if (/^\s*\|/.test(raw)) continue
    const match = raw.match(/^\s*(?:[-*+]|\d+[.)])\s+(.+)$/)
    if (!match) continue
    const line = cleanText(match[1])
    if (line.length < 8 || line.length > 190) continue
    out.push({ line, section })
  }
  return out
}

const NEGATIVE_SECTION = /需要你|需要留意|待办|下一步|阻塞|风险|限制|尚未|未完成|仍需|仍待|注意事项/
const NEGATIVE_LINE = /^(?:仍待|仍需|仍阻塞|尚未|未完成|未实现|未提交|已知边界|需要你|待你|下一步|注[：:]|说明[：:]|注意[：:]|限制[：:]|仍需你|其余|其他)/i
const OUTCOME = /已发布|发布成功|已推送|已提交|已交付|全部通过|验收通过|已解决|已修复|已落地|已完成|新增|支持|独立|上线|实现|完成|通过|迁移/

function scoreBullet(candidate, sectionAllows) {
  const { line } = candidate
  if (!sectionAllows || NEGATIVE_LINE.test(line)) return -99
  if (/mock|断言|application: applied|REST|CSS|HTML|Node 模拟|schema|字段|参数|文件路径|重载生效|冒烟测试|HTTP 冒烟|\.js\b|\.css\b/i.test(line)) return -6
  let score = 0
  if (OUTCOME.test(line)) score += 2.5
  if (/\d/.test(line)) score += 0.8
  if (/v\d+\.\d+|GitHub|发布包|平台|工具|工作台|测试/.test(line)) score += 0.7
  if (/平台|工具|工作台|功能|插件|模块|模板|页面|历史记录|下载|规范|体验|能力/.test(line) && OUTCOME.test(line)) score += 0.8
  if (/^(?:已发布包|发布包|GitHub 仓库|GitHub Actions|提交|分支|仓库|标签|路径|目录|文件|版本)[：:]/.test(line)) score -= 4
  if (line.length < 20) score -= 0.8
  if (line.length > 110) score -= 1
  if (/仍需|待你|尚未|未实现|未提交|不计划|不包含/.test(line)) score -= 3
  return score
}

function messageQuality(message, index, total) {
  const bulletCount = bulletsFrom(message.text).length
  let score = (bulletCount ? Math.min(4, bulletCount * 0.35) : 0) + Math.max(0, Math.min(2, message.text.length / 900))
  if (/目标已完成|核心成果|关键成果|交付总结|本轮完成|本轮进展|版本已发布成功|已完整交付|全部里程碑|目标完成/.test(message.text)) score += 6
  if (/新版本已发布成功|已发布并完成|推送与发布已全部成功|全部落地/.test(message.text)) score += 3
  if (/^(?:#+\s*)?(?:已优化|已精简|已调整)/.test(message.text)) score -= 3
  if (/仍需你|仍待你|仍阻塞|待你配合/.test(message.head)) score -= 1
  if (bulletCount >= 2) score += 0.8
  score += (index / Math.max(1, total - 1)) * 1.5
  return score
}

function latestLead(text) {
  const blocks = text.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean)
  for (const block of blocks) {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean)
    if (!lines.length) continue
    if (/^#{1,6}\s/.test(lines[0]) || /^\|/.test(lines[0]) || /^[-*+]\s/.test(lines[0])) continue
    const line = cleanText(lines[0]).replace(/[：:]$/, '')
    if (line.length >= 4) return clip(line, 120)
  }
  return ''
}

/**
 * Build human-readable progress highlights from the assistant's own wrap-ups.
 * This is deliberately extractive: no model call, no invented facts.
 */
export function extractHighlights(texts) {
  if (!texts.length) return []
  const messages = texts
    .map((item) => ({ ...item, paragraph: latestLead(item.text) }))
    .filter((item) => item.text.trim())
  if (!messages.length) return []

  const latest = messages[messages.length - 1]
  const rankedMessages = messages
    .map((message, index) => ({ ...message, quality: messageQuality(message, index, messages.length) }))
    .sort((a, b) => b.quality - a.quality)
  const looksLikeWrapUp = (message) => {
    const bullets = bulletsFrom(message.text).length
    return message.text.length >= 250 && bullets >= 2
      && /目标已完成|核心成果|交付总结|新版本已发布成功|全部里程碑|目标完成|本轮完成|本轮进展|交付完成|已发布并|已完成并|已完整交付/.test(message.text)
  }
  // For a multi-day session the latest real wrap-up is the best "what happened".
  const wrapUp = [...messages].reverse().find(looksLikeWrapUp) ?? rankedMessages[0]
  const otherMessages = messages
    .filter((message) => !(message.turn === wrapUp.turn && message.time === wrapUp.time))
    .map((message, index) => ({ ...message, quality: messageQuality(message, index, messages.length) }))
    .sort((a, b) => b.quality - a.quality)

  const collect = (item) => {
    const found = []
    for (const candidate of bulletsFrom(item.text)) {
      const sectionAllows = !NEGATIVE_SECTION.test(candidate.section)
      const score = scoreBullet(candidate, sectionAllows)
      if (score <= 0 || NEGATIVE_LINE.test(candidate.line)) continue
      const line = clip(candidate.line, 150)
      const key = line.replace(/[，。；：、\s]/g, '').slice(0, 64)
      if (!found.some((existing) => existing.key === key)) found.push({ line, key, score })
    }
    return found.sort((a, b) => b.score - a.score)
  }
  // The wrap-up the model chose as the best weekly handoff comes first; other
  // assistant messages only fill remaining slots when it is sparse.
  const primary = collect(wrapUp)
  const secondary = otherMessages
    .slice(0, 4)
    .flatMap((message) => collect(message))
    .sort((a, b) => b.score - a.score)
  const candidates = [...primary, ...secondary]

  const result = []
  if (latest.paragraph) result.push(latest.paragraph)
  for (const candidate of candidates) {
    if (result.length >= 4) break
    if (result.length === 1 && latest.paragraph === candidate.line) continue
    if (result.some((line) => line === candidate.line)) continue
    // Avoid three highlights that all say "v0.2.0 已发布".
    const comparable = result.map((line) => line.replace(/\s+/g, ''))
    if (comparable.some((line) => line.slice(0, 38) === candidate.line.replace(/\s+/g, '').slice(0, 38))) continue
    const version = candidate.line.match(/v\d+\.\d+(?:\.\d+)?/)
    if (version && result.some((line) => line.includes(version[0]))) continue
    result.push(candidate.line)
  }
  if (result.length === 0) {
    const fallback = latestLead(latest.text) || cleanText(latest.text)
    if (fallback) result.push(clip(fallback, 160))
  }
  return result
}

export function suggestStatus({ lastTurnReason, lastText }) {
  const text = String(lastText ?? '')
  if (lastTurnReason === 'error') return 'waiting'
  if (lastTurnReason === 'blocked') return 'waiting'
  const positive = /已(?:经)?(?:提交|推送|发布|完成|解决|通过|交付|上线|落地)|目标已完成|全部通过|全部落地|发布成功|验收通过/.test(text)
  const waiting = /仍待你|仍需你|需要你(?:确认|配合|提供)|待你(?:确认|配合)|仍阻塞|被阻塞|尚未解决/.test(text)
  if (waiting) return 'waiting'
  if (positive) return 'delivered'
  return 'active'
}

export function dayKeys(weekStart) {
  const keys = []
  for (let i = 0; i < 7; i += 1) {
    const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(weekStart)
    const date = new Date(Date.UTC(Number(parsed[1]), Number(parsed[2]) - 1, Number(parsed[3]) + i))
    keys.push(date.toISOString().slice(0, 10))
  }
  return keys
}

export function dayOf(ms, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(ms))
  const value = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]))
  return `${value.year}-${value.month}-${value.day}`
}

function fallbackTitle(userMessages, project) {
  const first = userMessages.find((text) => cleanText(text).length > 2)
  if (!first) return `${project} · 一次安静的推进`
  return clip(cleanText(first).replace(/^[#\s]+/, ''), 46)
}

/** Derive one reviewable work item from one root session's in-window events. */
export function buildItem({ header, events, startMs, endMs, timeZone, nowIso }) {
  const all = Array.isArray(events) ? events : []
  const inWindow = all.filter((event) => event && Number.isFinite(event.time) && event.time >= startMs && event.time < endMs)
  const toolCalls = inWindow.filter((event) => event.type === 'tool/call')
  const toolErrors = inWindow.filter((event) => event.type === 'tool/result' && event.data?.error)
  const userMessages = inWindow.filter((event) => event.type === 'user/message' && event.data?.source?.kind === 'user')
  const assistantMessages = []
  for (const event of inWindow) {
    if (event.type !== 'assistant/message') continue
    const text = contentText(event.data?.message).trim()
    if (text) assistantMessages.push({ turn: event.data?.turn ?? 0, time: event.time, text })
  }
  const turnEnds = inWindow.filter((event) => event.type === 'turn/end')
  const turns = new Set(toolCalls.map((event) => event.data?.turn).filter((value) => value !== undefined))

  const toolNames = {}
  const modifiedFiles = new Set()
  for (const call of toolCalls) {
    const name = String(call.data?.name ?? 'tool')
    toolNames[name] = (toolNames[name] ?? 0) + 1
    for (const file of collectModifiedFiles(name, call.data?.arguments, header.cwd)) modifiedFiles.add(file)
  }
  const sortedToolNames = Object.entries(toolNames).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const lastTurn = turnEnds[turnEnds.length - 1]
  const lastTurnReason = lastTurn?.data?.reason?.kind ?? null
  const texts = assistantMessages.map((message) => message.text)
  const lastText = texts[texts.length - 1] ?? ''
  const highlights = extractHighlights(assistantMessages)
  const project = header.cwd ? path.basename(header.cwd) : '本机'

  let title = ''
  for (const event of all) {
    if (event.type === 'session/title' && event.time < endMs && typeof event.data?.title === 'string' && event.data.title.trim()) {
      title = event.data.title.trim()
    }
  }
  title = clip(cleanText(title) || fallbackTitle(userMessages.map((event) => contentText(event.data)), project), 120)

  const first = inWindow[0]
  const last = inWindow[inWindow.length - 1]
  const prompts = userMessages.map((event) => clip(cleanText(contentText(event.data)), 180)).filter(Boolean)
  const stats = {
    turns: turns.size,
    toolCalls: toolCalls.length,
    toolFailures: toolErrors.length,
    activeDays: new Set(toolCalls.map((event) => dayOf(event.time, timeZone))).size,
    filesModified: modifiedFiles.size,
  }
  const toolList = sortedToolNames.slice(0, 12).map(([name, count]) => ({ name, count }))

  return {
    id: `auto:dsh:${header.id}`,
    source: 'dsh',
    title: clip(title, 120),
    project,
    status: suggestStatus({ lastTurnReason, lastText }),
    progress: highlights.length ? highlights.slice(0, 4) : [clip(cleanText(lastText) || `完成 ${stats.turns} 轮协作，调用 ${stats.toolCalls} 次工具。`, 160)],
    origin: 'discovered',
    reviewStatus: 'pending',
    createdAt: nowIso,
    updatedAt: nowIso,
    reviewedAt: null,
    stats,
    evidence: {
      windowStartAt: new Date(startMs).toISOString(),
      windowEndAt: new Date(endMs).toISOString(),
      sessions: [{
        source: 'dsh',
        id: header.id,
        title,
        cwd: header.cwd ?? null,
        project,
        createdAt: header.createdAt,
        firstSeq: first?.seq ?? null,
        lastSeq: last?.seq ?? null,
        firstAt: new Date(first ? first.time : startMs).toISOString(),
        lastAt: new Date(last ? last.time : endMs).toISOString(),
        turnCount: stats.turns,
        toolCalls: stats.toolCalls,
        toolFailures: stats.toolFailures,
        toolNames: toolList,
        filesModified: [...modifiedFiles].slice(0, 30),
        userPrompts: prompts.slice(0, 4),
        assistantExcerpt: clip(cleanText(lastText), 1400),
        lastTurnReason,
      }],
    },
  }
}

async function mapPool(items, concurrency, worker) {
  const results = new Array(items.length)
  let cursor = 0
  async function run() {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      results[index] = await worker(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => run()))
  return results
}

/**
 * Discover every root session that ran at least one tool call in the local week.
 * Delegated subagent sessions fold into their parent; they are not separate work items.
 */
export async function discoverWeek({ sessionQuery, weekStart, weekEndDate, startMs, endMs, timeZone, nowMs, log }) {
  const warnings = []
  let records
  try {
    records = await sessionQuery.listSessions()
  } catch (error) {
    throw new Error(`无法读取本机会话索引：${String(error?.message ?? error)}`)
  }
  const entries = (Array.isArray(records) ? records : []).map((record) => record?.header ? record : { header: record }).filter((record) => record.header?.id)
  const prefiltered = []
  let skippedSubagents = 0
  let tooNew = 0
  for (const record of entries) {
    const header = record.header
    if (header.origin === 'subagent' || (Number.isFinite(header.delegationDepth) && header.delegationDepth > 0)) {
      skippedSubagents += 1
      continue
    }
    if (Number.isFinite(header.createdAt) && header.createdAt >= endMs) {
      tooNew += 1
      continue
    }
    prefiltered.push(header)
  }

  const light = await mapPool(prefiltered, 6, async (header) => {
    try {
      const events = await sessionQuery.listEvents(header.id)
      const calls = events.filter((event) => event.type === 'tool/call' && event.time >= startMs && event.time < endMs)
      return calls.length ? { header, firstAt: calls[0].time, lastAt: calls[calls.length - 1].time } : null
    } catch (error) {
      warnings.push({ sessionId: header.id, message: clip(cleanText(error?.message ?? error), 200) })
      return null
    }
  })
  const candidates = light.filter(Boolean)

  const built = await mapPool(candidates, 4, async (candidate) => {
    try {
      const snapshot = await sessionQuery.readSession(candidate.header.id)
      const events = Array.isArray(snapshot?.events) ? snapshot.events : []
      const header = snapshot?.session ?? snapshot?.header ?? candidate.header
      if (!events.some((event) => event?.type === 'tool/call' && event.time >= startMs && event.time < endMs)) return null
      return {
        item: buildItem({ header, events, startMs, endMs, timeZone, nowIso: new Date(nowMs).toISOString() }),
        events: events.filter((event) => event && event.time >= startMs && event.time < endMs),
      }
    } catch (error) {
      warnings.push({ sessionId: candidate.header.id, message: clip(cleanText(error?.message ?? error), 200) })
      return null
    }
  })
  const included = built.filter(Boolean)
  included.sort((a, b) => b.item.evidence.sessions[0].lastAt.localeCompare(a.item.evidence.sessions[0].lastAt))
  const items = included.map((entry) => entry.item)
  const allEvents = included.flatMap((entry) => entry.events)

  const daily = dayKeys(weekStart, timeZone).map((date) => ({ date, toolCalls: 0, turns: 0 }))
  const byDate = new Map(daily.map((day) => [day.date, day]))
  const toolTotals = {}
  const turnSets = new Map(daily.map((day) => [day.date, new Set()]))
  for (const event of allEvents) {
    const date = dayOf(event.time, timeZone)
    const day = byDate.get(date)
    if (event.type === 'tool/call') {
      if (day) day.toolCalls += 1
      const name = String(event.data?.name ?? 'tool')
      toolTotals[name] = (toolTotals[name] ?? 0) + 1
    }
    if (event.type === 'turn/start' && day) turnSets.get(date)?.add(event.data?.turn)
  }
  for (const day of daily) day.turns = turnSets.get(day.date)?.size ?? 0
  const statusCounts = {}
  for (const item of items) statusCounts[item.status] = (statusCounts[item.status] ?? 0) + 1
  const stats = {
    itemCount: items.length,
    sessionCount: items.length,
    projects: new Set(items.map((item) => item.project)).size,
    turns: items.reduce((sum, item) => sum + item.stats.turns, 0),
    toolCalls: items.reduce((sum, item) => sum + item.stats.toolCalls, 0),
    toolFailures: items.reduce((sum, item) => sum + item.stats.toolFailures, 0),
    activeDays: daily.filter((day) => day.toolCalls > 0).length,
    filesModified: items.reduce((sum, item) => sum + (item.stats.filesModified ?? 0), 0),
    statusCounts,
    daily,
    toolTotals: Object.entries(toolTotals).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12).map(([name, count]) => ({ name, count })),
  }
  const scan = {
    source: 'dsh',
    sourceName: 'DSH',
    startedAt: new Date(nowMs).toISOString(),
    finishedAt: new Date().toISOString(),
    scannedSessions: entries.length,
    candidateSessions: candidates.length,
    includedSessions: items.length,
    skippedSubagents,
    tooNew,
    warnings: warnings.slice(0, 12).map((warning) => ({ source: 'dsh', ...warning })),
    timezone: timeZone,
    rangeStartAt: new Date(startMs).toISOString(),
    rangeEndAt: new Date(endMs).toISOString(),
  }
  log?.(`weektrace discovery ${weekStart}: ${items.length} item(s), ${entries.length} session(s) scanned, ${warnings.length} warning(s)`)
  return { items, stats, scan }
}

export function liveStats(report) {
  const items = report.draft.items
  const statusCounts = {}
  const bySource = {}
  for (const item of items) statusCounts[item.status] = (statusCounts[item.status] ?? 0) + 1
  for (const item of items) {
    if (item.origin === 'manual') continue
    const source = item.source || item.evidence?.sessions?.[0]?.source || 'dsh'
    bySource[source] = (bySource[source] ?? 0) + 1
  }
  const scannedSourceNames = (report.scan.sources || [])
    .filter((source) => source.included > 0)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((source) => source.name)
  return {
    ...report.scan.stats,
    itemCount: items.length,
    projects: new Set(items.map((item) => item.project).filter((project) => project !== '我的补充')).size,
    statusCounts,
    bySource,
    sourceNames: report.scan.stats?.sourceNames?.length ? report.scan.stats.sourceNames : scannedSourceNames,
  }
}

export function autoHeadline(stats) {
  if (!stats.itemCount) return '这一周留白，也是节奏。'
  if (stats.statusCounts?.delivered > 0) return `把 ${stats.turns} 轮协作，折成 ${stats.statusCounts.delivered} 次交付。`
  return `把 ${stats.turns} 轮协作，折成 ${stats.itemCount} 项进展。`
}

export function autoIntro(stats, rangeLabel) {
  if (!stats.itemCount) return `${rangeLabel} 没有发现带工具调用的对话。你可以补上一笔，或者把这一页留给下一周。`
  const delivered = stats.statusCounts?.delivered ?? 0
  const origins = Array.isArray(stats.sourceNames) && stats.sourceNames.length ? `，足迹来自 ${stats.sourceNames.join('、')}` : ''
  return `本周在 ${stats.projects} 个项目中留下 ${stats.toolCalls} 次工具动作${origins}。${delivered ? `${delivered} 项工作迎来交付。` : `${stats.itemCount} 项工作继续向前。`}每一项都能回到原始对话。`
}

/** The pre-multi-source opening note, used only to recognise old auto text during upgrade. */
export function legacyAutoIntro(stats, rangeLabel) {
  if (!stats.itemCount) return `${rangeLabel} 没有发现带工具调用的会话。你可以补上一笔，或者把这一页留给下一周。`
  const delivered = stats.statusCounts?.delivered ?? 0
  return `本周在 ${stats.projects} 个项目中留下 ${stats.toolCalls} 次工具动作，${delivered ? `${delivered} 项工作迎来交付。` : `${stats.itemCount} 项工作继续向前。`}每一项都能回到原始会话。`
}

/** Recognise the old generated template even after the stats beside it have changed. */
export function isLegacyAutoIntro(text) {
  return typeof text === 'string' && (
    /^本周在 \d+ 个项目中留下 \d+ 次工具动作，(?:[1-9]\d* 项工作迎来交付。|[1-9]\d* 项工作继续向前。)每一项都能回到原始会话。$/.test(text)
    || /^.+ 没有发现带工具调用的会话。你可以补上一笔，或者把这一页留给下一周。$/.test(text)
  )
}

export { DAY_MS }
