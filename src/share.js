import { dateRangeForShare, addDays } from './time.js'
import { describeItem } from './summary.js'

const STATUS = {
  delivered: '已交付',
  active: '推进中',
  waiting: '待协同',
  exploring: '探索中',
}

const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const SOURCE_NAMES = { dsh: 'DSH', opencode: 'OpenCode', codex: 'Codex', antigravity: 'Antigravity', pi: 'Pi', 'claude-code': 'Claude Code', workbuddy: 'WorkBuddy' }

function sourceOf(value) {
  return value && SOURCE_NAMES[value] ? value : 'dsh'
}

function sourceBadge(value) {
  const source = sourceOf(value)
  return `<span class="source-pill source-${source}"><i></i>${escapeHtml(SOURCE_NAMES[source])}</span>`
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function safeDate(value, timeZone) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone,
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

function shortId(id) {
  return String(id ?? '').replace(/^session-/, '').slice(0, 8)
}

function statusBadge(status) {
  const safe = Object.hasOwn(STATUS, status) ? status : 'active'
  return `<span class="badge badge-${safe}"><i></i>${STATUS[safe]}</span>`
}

function evidenceHtml(item) {
  const sessions = item.evidence?.sessions ?? []
  if (!sessions.length) return ''
  const rows = sessions.map((session) => {
    const tools = (session.toolNames ?? []).slice(0, 8)
      .map((tool) => `<span class="tag">${escapeHtml(tool.name)} <b>${Number(tool.count) || 0}</b></span>`)
      .join('')
    const files = (session.filesModified ?? []).slice(0, 8)
      .map((file) => `<code class="file">${escapeHtml(file)}</code>`)
      .join('')
    return `
      <div class="evidence-session">
        <div class="evidence-head">
          <span class="evidence-label">来源会话</span>
          ${sourceBadge(session.source || item.source)}
          <code>${escapeHtml(shortId(session.id))}</code>
          <span class="evidence-time">${escapeHtml(safeDate(session.firstAt, item.evidence.timezone || 'Asia/Shanghai'))} — ${escapeHtml(safeDate(session.lastAt, item.evidence.timezone || 'Asia/Shanghai'))}</span>
        </div>
        ${session.assistantExcerpt ? `<blockquote>${escapeHtml(session.assistantExcerpt)}</blockquote>` : ''}
        ${tools ? `<div class="evidence-line"><span class="evidence-label">工具</span><div class="tags">${tools}</div></div>` : ''}
        ${files ? `<div class="evidence-line"><span class="evidence-label">改动文件</span><div class="files">${files}</div></div>` : ''}
      </div>`
  }).join('')
  return `
    <details class="evidence">
      <summary>
        <span>追溯这次进展</span>
        <span class="evidence-count">${sessions.length} 个会话 · ${Number(item.stats?.toolCalls) || 0} 次工具调用</span>
        <span class="plus" aria-hidden="true">＋</span>
      </summary>
      <div class="evidence-body">${rows}</div>
    </details>`
}

function rhythmHtml(stats, omitEvidence) {
  const daily = Array.isArray(stats.daily) && stats.daily.length === 7
    ? stats.daily
    : Array.from({ length: 7 }, (_, index) => ({ date: `day-${index}`, toolCalls: 0, turns: 0 }))
  const max = Math.max(1, ...daily.map((day) => day.toolCalls))
  const bars = daily.map((day, index) => {
    const calls = Number(day.toolCalls) || 0
    const height = calls > 0 ? Math.max(8, Math.round((calls / max) * 100)) : 2
    return `
      <div class="day ${calls ? 'has-work' : ''}" title="${escapeHtml(day.date)} · ${calls} 次工具调用">
        <span class="day-count">${calls || '·'}</span>
        <div class="bar-track"><div class="bar" style="height:${height}%"></div></div>
        <span class="day-name">${WEEKDAYS[index]}</span>
      </div>`
  }).join('')
  const tools = omitEvidence ? [] : (stats.toolTotals ?? []).slice(0, 6)
  const maximumTool = Math.max(1, ...tools.map((tool) => tool.count))
  const toolRows = tools.length
    ? tools.map((tool, index) => `
      <div class="tool-row">
        <span class="tool-name">${escapeHtml(tool.name)}</span>
        <div class="tool-track"><div class="tool-fill tone-${index % 3}" style="width:${Math.max(4, Math.round((tool.count / maximumTool) * 100))}%"></div></div>
        <span class="tool-count">${Number(tool.count) || 0}</span>
      </div>`).join('')
    : '<p class="empty-small">这一周没有留下工具调用记录。</p>'
  return `
    <section class="rhythm wrap" aria-labelledby="rhythm-title">
      <div class="section-heading">
        <span class="kicker">WEEKLY RHYTHM</span>
        <h2 id="rhythm-title">时间的形状</h2>
      </div>
      <div class="rhythm-grid">
        <div class="panel">
          <div class="panel-title"><span>每天的工具动作</span><span class="panel-hint">峰值 ${max === 1 && !daily.some((day) => day.toolCalls) ? 0 : max}</span></div>
          <div class="days">${bars}</div>
        </div>
        ${omitEvidence
    ? `<div class="panel"><div class="panel-title"><span>简洁分享版</span><span class="panel-hint">CONCISE</span></div><p class="empty-small">按导出时的选择，这一版只保留题眼、工作项与汇总数字。工具名称、文件路径、会话证据与 ID 均已略去。</p></div>`
    : `<div class="panel"><div class="panel-title"><span>工具光谱</span><span class="panel-hint">TOP ${tools.length || 0}</span></div><div class="tools">${toolRows}</div></div>`}
      </div>
    </section>`
}

/** 简洁分享版里，把「见 path/to/file.ts」这类文件路径引用去掉。 */
function redactPathRefs(text) {
  return String(text)
    .replace(/[。；]?\s*(?:见|详见|参考)\s*[\w./-]+\.(?:[a-z]{1,5})(?:、[\w./-]+)*…?$/u, '')
    .replace(/\b[\w.-]+\/[\w./-]+\.[a-z]{1,5}\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

function itemsHtml(items, timezone, omitEvidence) {
  if (!items.length) {
    return `
      <section class="items wrap" aria-labelledby="items-title">
        <div class="section-heading">
          <span class="kicker">WEEKLY EDITION / THE WORK</span>
          <h2 id="items-title">这一周，你推进了什么</h2>
        </div>
        <div class="empty-state">
          <span class="empty-mark">○</span>
          <p>这一页还没有工作项。<br>留白也是节奏，下一周再写。</p>
        </div>
      </section>`
  }
  const cards = items.map((item, index) => {
    const stats = item.stats ?? {}
    const meta = item.origin === 'manual'
      ? '本人补充 · 未关联会话'
      : `${escapeHtml(item.project || '本机')} · ${stats.turns ?? 0} 轮协作 · ${stats.toolCalls ?? 0} 次工具 · ${stats.filesModified ?? 0} 个改动文件`
    const description = describeItem(item)
    const capabilities = description.capabilities ?? []
    const risks = (description.risks ?? []).map((line) => (omitEvidence ? redactPathRefs(line) : line))
    const riskIcon = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.8l9.1 15.8H2.9z"/><path d="M12 9.6v4.4"/><path d="M12 16.9v.1"/></svg>'
    const points = capabilities.map((line) => `<li>${escapeHtml(line)}</li>`).join('')
    const riskPoints = risks.map((line) => `<li class="desc-risk"><span class="desc-sr">风险项</span><span class="desc-risk-mark" aria-hidden="true">${riskIcon}</span><span>${escapeHtml(line)}</span></li>`).join('')
    const problem = description.problem ? `<p class="desc-lede">${escapeHtml(description.problem)}</p>` : ''
    const evidence = item.origin === 'manual' || omitEvidence ? '' : evidenceHtml({ ...item, evidence: { ...(item.evidence ?? {}), timezone } })
    const source = item.source || item.evidence?.sessions?.[0]?.source
    const sourceTag = !omitEvidence && item.origin !== 'manual' && source ? sourceBadge(source) : ''
    return `
      <article class="item">
        <div class="item-index" aria-hidden="true">${String(index + 1).padStart(2, '0')}</div>
        <div class="item-main">
          <header class="item-top">
            ${sourceTag}
            ${statusBadge(item.status)}
            <span class="item-meta">${meta}</span>
          </header>
          <h3>${escapeHtml(item.title)}</h3>
          <div class="desc">
            ${problem}
            ${points || riskPoints ? `<ol class="desc-points">${points}${riskPoints}</ol>` : '<p class="desc-empty">暂未记录</p>'}
          </div>
          ${evidence}
        </div>
      </article>`
  }).join('')
  return `
    <section class="items wrap" aria-labelledby="items-title">
      <div class="section-heading">
        <span class="kicker">WEEKLY EDITION / THE WORK / ${String(items.length).padStart(2, '0')} ITEMS</span>
        <h2 id="items-title">这一周，你推进了什么</h2>
      </div>
      <div class="item-list">${cards}</div>
    </section>`
}

function sourcesHtml(snapshot) {
  const scan = snapshot.scan ?? {}
  const sessions = snapshot.items.flatMap((item) => item.evidence?.sessions ?? [])
  const unique = [...new Map(sessions.map((session) => [session.id, session])).values()]
  const listedSources = Array.isArray(scan.sources) && scan.sources.length
    ? scan.sources
    : [{ id: 'dsh', name: 'DSH', available: true, included: scan.includedSessions ?? unique.length }]
  const activeSources = listedSources.filter((source) => source.available !== false)
  const includedSources = activeSources.filter((source) => Number(source.included) > 0)
  const sourceNames = activeSources.map((source) => source.name).filter(Boolean).join('、') || 'DSH'
  const includedFacts = includedSources.map((source) => `<span><b>${Number(source.included) || 0}</b> 项 · ${escapeHtml(source.name)}</span>`).join('')
  return `
    <section class="sources wrap">
      <div class="source-card">
        <div>
          <span class="kicker">METHOD / 透明的方法</span>
          <h3>每一项，都能回到当时。</h3>
        </div>
        <div class="source-copy">
          <p>周迹只读取保存在这台电脑上的 ${escapeHtml(sourceNames)} 会话日志：上周内至少调用过一次工具的根会话会被整理为工作项；子 Agent 的工作归回父会话，不会重复计数。摘要全部摘录自当时助手的汇报，不调用模型、不补写事实，也不会连接第三方服务。</p>
          <div class="source-facts">
            <span><b>${activeSources.length}</b> 个工具来源已检查</span>
            ${includedFacts}
            <span><b>${Number(scan.scannedSessions) || 0}</b> 个本机会话被扫描</span>
          </div>
        </div>
      </div>
    </section>`
}

const CSS = `
:root{--paper:#f1ecdf;--raised:#faf6eb;--ink:#172119;--muted:#566158;--line:rgba(23,33,25,.17);--acid:#c8f46a;--forest:#19372c;--ember:#a64624;--soft:#e8e1d0;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--paper:#111712;--raised:#19221b;--ink:#edf1e5;--muted:#a0ad9e;--line:rgba(233,240,226,.17);--acid:#c8f46a;--forest:#1d3a2e;--ember:#ff8968;--soft:#252f27}}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--paper);color:var(--ink);font-family:ui-sans-serif,-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
body:before{content:"";position:fixed;inset:0;pointer-events:none;z-index:-1;background:radial-gradient(ellipse 70% 50% at 75% 4%,color-mix(in srgb,var(--acid) 22%,transparent),transparent 70%),repeating-linear-gradient(0deg,transparent 0,transparent 4px,color-mix(in srgb,var(--ink) 2%,transparent) 4px,color-mix(in srgb,var(--ink) 2%,transparent) 5px)}
.wrap{width:min(1160px,calc(100% - 48px));margin-inline:auto}
.top{display:flex;justify-content:space-between;align-items:center;min-height:90px;border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:12px;font-weight:750;letter-spacing:-.02em;font-size:20px}
.brand svg{width:34px;height:34px;border-radius:10px;flex:none}
.brand em{font-style:normal;font:600 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.16em;color:var(--muted);margin-left:3px}
.issue{font:600 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.15em;color:var(--muted)}
.issue span{color:var(--ember);padding:0 6px}
.hero{display:grid;grid-template-columns:minmax(0,1.42fr) minmax(270px,.64fr);gap:64px;align-items:end;padding:74px 0 68px}
.eyebrow{display:flex;align-items:center;gap:10px;font:600 11px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.12em;color:var(--muted);text-transform:uppercase}
.eyebrow i{width:7px;height:7px;border-radius:99px;background:var(--ember);display:inline-block}
h1,h2,h3,p{margin-top:0}
h1{font-family:"Iowan Old Style","Baskerville","Songti SC","STSong",serif;font-size:clamp(48px,7.5vw,102px);line-height:1.03;letter-spacing:-.055em;font-weight:600;margin:26px 0 28px;text-wrap:balance}
.lede{font-size:clamp(16px,1.45vw,20px);line-height:1.85;max-width:40em;margin-bottom:30px;color:color-mix(in srgb,var(--ink) 86%,var(--muted))}
.byline{display:flex;align-items:center;gap:12px;color:var(--muted);font-size:12px;line-height:1.6}
.avatar{display:grid;place-items:center;width:34px;height:34px;border-radius:99px;background:var(--acid);color:#172119;font-family:Georgia,serif;font-weight:700;font-size:15px;flex:none}
.cover{position:relative;height:452px;margin-bottom:-4px}
.sheet{position:absolute;width:274px;height:388px;right:10px;border-radius:20px;transform-origin:50% 90%}
.sheet.back{top:42px;right:52px;background:var(--soft);border:1px solid var(--line);transform:rotate(-9deg)}
.sheet.mid{top:32px;right:22px;background:var(--raised);border:1px solid var(--line);transform:rotate(6deg)}
.sheet.front{top:20px;right:32px;padding:30px 28px;background:var(--forest);color:#eef7df;transform:rotate(2.5deg);box-shadow:0 28px 58px rgba(15,25,18,.26);overflow:hidden}
.sheet.front:after{content:"";position:absolute;width:230px;height:230px;border:1px solid rgba(200,244,106,.28);border-radius:99px;right:-112px;bottom:-88px}
.cover-kicker{font:600 10px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.17em;color:var(--acid);display:block}
.cover-num{font-family:"Iowan Old Style","Baskerville",Georgia,serif;font-size:162px;line-height:.87;letter-spacing:-.08em;color:var(--acid);display:block;margin:34px 0 30px -8px;font-weight:500}
.cover-label{font-family:"Iowan Old Style","Baskerville","Songti SC",serif;font-size:24px;letter-spacing:.015em;display:block}
.cover-foot{position:absolute;left:28px;bottom:28px;font:600 9px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.12em;color:rgba(238,247,223,.62)}
.orbit{position:absolute;width:142px;height:142px;right:16px;bottom:20px;opacity:.8}
.stats{display:grid;grid-template-columns:repeat(4,1fr);border-block:1px solid var(--line)}
.stat{padding:27px 22px 26px 0}
.stat+.stat{padding-left:26px;border-left:1px solid var(--line)}
.stat b{display:block;font-family:"Iowan Old Style","Baskerville",Georgia,serif;font-size:clamp(38px,5vw,58px);font-weight:500;line-height:1;letter-spacing:-.045em}
.stat span{display:block;margin-top:12px;font:600 10px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.11em;color:var(--muted);text-transform:uppercase}
.rhythm{padding-top:92px}
.section-heading .kicker,.kicker{font:600 10px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.14em;color:var(--ember);text-transform:uppercase}
.section-heading h2{font-family:"Iowan Old Style","Baskerville","Songti SC","STSong",serif;font-weight:600;font-size:clamp(32px,4vw,48px);letter-spacing:-.04em;line-height:1.15;margin:15px 0 32px}
.rhythm-grid{display:grid;grid-template-columns:1.04fr .96fr;gap:20px}
.panel{border:1px solid var(--line);border-radius:22px;background:color-mix(in srgb,var(--raised) 84%,transparent);padding:24px 28px 25px}
.panel-title{display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:650;margin-bottom:20px}
.panel-hint{font:600 9px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.1em;color:var(--muted)}
.days{display:grid;grid-template-columns:repeat(7,1fr);gap:12px;height:184px}
.day{display:flex;flex-direction:column;min-width:0;justify-content:flex-end;gap:8px}
.day-count{font:600 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted);height:12px;text-align:center}
.day.has-work .day-count{color:var(--ink)}
.bar-track{flex:1;min-height:56px;display:flex;align-items:flex-end}
.bar{width:100%;border-radius:11px 11px 4px 4px;background:var(--soft)}
.day.has-work .bar{background:linear-gradient(180deg,var(--acid),color-mix(in srgb,var(--acid) 58%,var(--forest)));box-shadow:inset 0 0 0 1px rgba(25,55,44,.12)}
.day-name{text-align:center;font-size:11px;color:var(--muted)}
.tools{display:flex;flex-direction:column;gap:14px;padding-top:3px}
.tool-row{display:grid;grid-template-columns:96px minmax(0,1fr) 30px;align-items:center;gap:14px;font-size:12px}
.tool-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:var(--ink)}
.tool-track{height:8px;border-radius:99px;background:var(--soft);overflow:hidden}
.tool-fill{height:100%;border-radius:99px;background:var(--ink)}
.tool-fill.tone-1{background:var(--ember)}
.tool-fill.tone-2{background:color-mix(in srgb,var(--acid) 68%,var(--ink))}
.tool-count{font:600 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;text-align:right;color:var(--muted)}
.empty-small{color:var(--muted);font-size:13px;line-height:1.7;margin:0;padding:28px 0}
.items{padding-top:104px}
.item-list{border-bottom:1px solid var(--line)}
.item{display:grid;grid-template-columns:92px minmax(0,1fr);gap:22px;padding:38px 0 40px;border-top:1px solid var(--line)}
.item-index{font-family:"Iowan Old Style","Baskerville",Georgia,serif;font-size:64px;font-weight:500;line-height:1;letter-spacing:-.06em;color:var(--ember)}
.item-main{min-width:0}
.item-top{display:flex;align-items:center;flex-wrap:wrap;gap:10px 14px;margin-bottom:13px}
.badge{display:inline-flex;align-items:center;gap:7px;border-radius:99px;padding:6px 11px;font-size:11px;line-height:1;font-weight:700;letter-spacing:.02em}
.badge i{display:block;width:6px;height:6px;border-radius:99px;background:currentColor}
.badge-delivered{background:var(--acid);color:#172119}
.badge-active{background:var(--ink);color:var(--paper)}
.badge-waiting{background:color-mix(in srgb,var(--ember) 16%,transparent);color:var(--ember);border:1px solid color-mix(in srgb,var(--ember) 35%,transparent)}
.badge-exploring{background:var(--soft);color:var(--ink)}
.source-pill{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line);border-radius:99px;padding:5px 8px;font:600 9px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.04em;color:var(--muted);background:color-mix(in srgb,var(--raised) 74%,transparent);white-space:nowrap}
.source-pill i{display:block;width:5px;height:5px;border-radius:99px;background:var(--ink);flex:none}
.source-opencode i{background:var(--ember)}
.source-codex i{background:#1c8c66}
.source-antigravity i{background:#7864d5}
.source-pi i{background:#b77734}
.source-claude-code i{background:#b56b4d}
.source-workbuddy i{background:#4b78e8}
.item-meta{font:500 10px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.03em;color:var(--muted)}
.item h3{font-family:"Iowan Old Style","Baskerville","Songti SC","STSong",serif;font-size:clamp(27px,3vw,38px);line-height:1.25;font-weight:600;letter-spacing:-.035em;margin-bottom:18px;text-wrap:balance}
.desc{margin:0 0 22px;display:flex;flex-direction:column;gap:12px}
.desc-lede{margin:0;font-family:"Iowan Old Style","Baskerville","Songti SC","STSong",serif;font-size:18px;line-height:1.62;letter-spacing:-.005em;color:color-mix(in srgb,var(--ink) 82%,var(--muted))}
.desc-points{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;counter-reset:wt-pt}
.desc-points li{counter-increment:wt-pt;position:relative;padding-left:27px;font-size:15px;line-height:1.68;color:color-mix(in srgb,var(--ink) 87%,var(--muted));overflow-wrap:anywhere}
.desc-points li:before{content:counter(wt-pt) ".";position:absolute;left:0;top:0;width:20px;font-family:"Iowan Old Style","Baskerville","Songti SC",serif;font-size:15px;line-height:1.68;color:var(--ember);font-variant-numeric:tabular-nums}
.desc-points li.desc-risk{counter-increment:none}
.desc-points li.desc-risk:before{content:none}
.desc-risk-mark{position:absolute;left:0;top:5px;display:inline-flex;color:var(--ember)}
.desc-empty{margin:0;color:var(--muted);font-size:15px;line-height:1.68}
.desc-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.evidence{border-top:1px dashed var(--line);padding-top:16px}
.evidence summary{display:flex;align-items:center;gap:12px;cursor:pointer;list-style:none;font-size:12px;font-weight:650}
.evidence summary::-webkit-details-marker{display:none}
.evidence-count{font:500 10px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted);font-weight:400}
.evidence summary .plus{margin-left:auto;color:var(--ember);font-size:20px;line-height:1;transition:transform .2s}
.evidence[open] summary .plus{transform:rotate(45deg)}
.evidence-body{padding-top:18px;display:flex;flex-direction:column;gap:16px}
.evidence-session{border-left:2px solid var(--acid);padding:2px 0 2px 18px}
.evidence-head{display:flex;flex-wrap:wrap;gap:7px 12px;align-items:center;font-size:11px}
.evidence-label{font:600 9px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.1em;color:var(--muted);text-transform:uppercase}
.evidence-head code,.file{font:500 11px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--soft);border-radius:5px;padding:3px 6px;color:var(--ink)}
.evidence-time{color:var(--muted)}
blockquote{margin:13px 0;padding:0;font-family:"Iowan Old Style","Baskerville","Songti SC",serif;font-size:16px;line-height:1.74;color:color-mix(in srgb,var(--ink) 86%,var(--muted));overflow-wrap:anywhere}
.evidence-line{display:flex;gap:10px;align-items:flex-start;margin-top:10px}
.tags,.files{display:flex;flex-wrap:wrap;gap:6px}
.tag{font:500 10px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;border:1px solid var(--line);border-radius:99px;padding:3px 8px;color:var(--muted)}
.tag b{font-weight:700;color:var(--ink)}
.file{overflow-wrap:anywhere;max-width:100%}
.sources{padding-top:22px;padding-bottom:76px}
.source-card{border:1px solid var(--line);border-radius:26px;background:var(--forest);color:#ecf3df;padding:36px 40px;display:grid;grid-template-columns:.9fr 1.1fr;gap:44px}
.source-card .kicker{color:var(--acid)}
.source-card h3{font-family:"Iowan Old Style","Baskerville","Songti SC",serif;font-size:clamp(27px,3vw,38px);line-height:1.25;letter-spacing:-.03em;font-weight:500;margin:15px 0 0}
.source-copy p{font-size:14px;line-height:1.85;color:rgba(236,243,223,.8);margin-bottom:21px}
.source-facts{display:flex;flex-wrap:wrap;gap:8px}
.source-facts span{font-size:11px;line-height:1.4;padding:8px 11px;border:1px solid rgba(200,244,106,.28);border-radius:99px;color:rgba(236,243,223,.82)}
.source-facts b{color:var(--acid);font-family:"Iowan Old Style",Georgia,serif;font-size:15px;font-weight:500;margin-right:2px}
.empty-state{display:flex;align-items:center;gap:22px;padding:36px 0 42px;border-block:1px solid var(--line);color:var(--muted);font-family:"Iowan Old Style","Baskerville","Songti SC",serif;font-size:23px;line-height:1.5}
.empty-state p{margin:0}
.empty-mark{font-size:60px;color:var(--acid);line-height:1}
footer{border-top:1px solid var(--line);padding:28px 0 38px}
.footer-inner{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;color:var(--muted);font-size:11px;line-height:1.6}
.footer-inner em{font-style:normal;font-family:"Iowan Old Style","Baskerville",serif;font-size:15px;color:var(--ink)}
@media(max-width:880px){.hero{grid-template-columns:1fr;gap:36px;padding-top:52px}.cover{height:340px;width:min(100%,360px);margin:0 auto}.sheet{width:224px;height:316px;right:16px}.sheet.back{right:54px}.sheet.front{right:28px;padding:23px}.sheet.mid{right:48px}.cover-num{font-size:124px;margin:26px 0 24px}.cover-label{font-size:20px}.rhythm-grid{grid-template-columns:1fr}.source-card{grid-template-columns:1fr;gap:20px;padding:28px 26px}.item{grid-template-columns:70px minmax(0,1fr);gap:12px}.item-index{font-size:50px}}
@media(max-width:620px){.wrap{width:calc(100% - 30px)}.top{min-height:74px}.brand em{display:none}.hero{padding:42px 0 48px}.hero .cover{display:none}h1{font-size:clamp(43px,12vw,68px)}.stats{grid-template-columns:1fr 1fr}.stat{padding:22px 12px 21px 0}.stat+.stat{padding-left:16px}.stat:nth-child(3){border-left:0;padding-left:0;border-top:1px solid var(--line)}.stat:nth-child(4){border-top:1px solid var(--line)}.rhythm,.items{padding-top:68px}.item{grid-template-columns:1fr;padding:30px 0}.item-index{font-size:48px}.item-top{gap:8px}.panel{padding:20px 18px}.days{gap:7px;height:160px}.tool-row{grid-template-columns:82px minmax(0,1fr) 26px;gap:9px}.source-card{padding:26px 22px}.evidence-head{align-items:flex-start}.evidence-time{flex-basis:100%}.section-heading h2{font-size:34px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important}}
@media print{body:before{display:none}.cover{display:none}.hero{display:block;padding:34px 0}.rhythm{padding-top:44px}.items{padding-top:52px}.source-card{background:#fff;color:#111;border-color:#bbb}.source-card .kicker,.source-copy b{color:#111}.source-copy p,.source-facts span{color:#333}.source-facts span{border-color:#bbb}.source-card h3{color:#111}.item,.panel,.source-card{break-inside:avoid}.evidence{display:none}}
`

function brandMark() {
  return `<svg viewBox="0 0 40 40" role="img" aria-label="周迹 Weektrace"><rect width="40" height="40" rx="11" fill="#c8f46a"/><path d="M9.5 12 16 29 20 20.5 24 29 30.5 12" fill="none" stroke="#172119" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><g fill="#f7f3e8" stroke="#172119" stroke-width="1.35"><circle cx="9.5" cy="12" r="2.5"/><circle cx="20" cy="20.5" r="2.5"/><circle cx="30.5" cy="12" r="2.5"/></g></svg>`
}

function orbit() {
  return `<svg class="orbit" viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="55" fill="none" stroke="#c8f46a" stroke-opacity=".36" stroke-width="1"/><circle cx="70" cy="70" r="39" fill="none" stroke="#c8f46a" stroke-opacity=".2" stroke-width="1" stroke-dasharray="3 6"/><g fill="#c8f46a"><circle cx="116" cy="48" r="4"/><circle cx="52" cy="117" r="2.5" fill-opacity=".6"/><circle cx="37" cy="38" r="2" fill-opacity=".45"/></g><path d="M96 46l15 22-25 38-33 8" fill="none" stroke="#c8f46a" stroke-width="1.1" stroke-opacity=".6" stroke-linecap="round"/></svg>`
}

export function renderShare({ report, snapshot, options = {} }) {
  const omitEvidence = options.omitEvidence === true
  const stats = snapshot.stats ?? {}
  const items = snapshot.items ?? []
  const rangeLabel = dateRangeForShare(report.weekStart, addDays(report.weekEnd, -1))
  const versionLabel = `v${snapshot.version}`
  const weekNumber = String(report.weekNumber).padStart(2, '0')
  const finalized = safeDate(snapshot.finalizedAt, report.timezone)
  const title = `${snapshot.headline} · 周迹 Weektrace`
  const description = String(snapshot.intro ?? '').slice(0, 140)
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="noindex,nofollow">
<meta name="description" content="${escapeHtml(description)}">
<meta property="og:title" content="${escapeHtml(snapshot.headline)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>${escapeHtml(title)}</title>
<style>${CSS}</style>
</head>
<body>
<header class="top wrap">
  <div class="brand">${brandMark()}<span>周迹</span><em>WEEKTRACE</em></div>
  <div class="issue">VOL. ${weekNumber} <span>/</span> ${report.weekYear}</div>
</header>
<main>
  <section class="hero wrap">
    <div class="hero-copy">
      <div class="eyebrow"><i></i>${escapeHtml(rangeLabel)} · ${escapeHtml(versionLabel)}</div>
      <h1>${escapeHtml(snapshot.headline)}</h1>
      <p class="lede">${escapeHtml(snapshot.intro)}</p>
      <div class="byline"><span class="avatar">W</span><span>由本机 Agent 的工作痕迹整理<br>经本人审核定稿 · ${escapeHtml(finalized)}</span></div>
    </div>
    <aside class="cover" aria-hidden="true">
      <div class="sheet back"></div><div class="sheet mid"></div>
      <div class="sheet front">
        <span class="cover-kicker">WEEKLY / 周迹</span>
        <span class="cover-num">${weekNumber}</span>
        <span class="cover-label">${escapeHtml(report.rangeLabel)}</span>
        <span class="cover-foot">ONE WEEK · ONE PAGE<br>TRACED LOCALLY</span>
        ${orbit()}
      </div>
    </aside>
  </section>
  <section class="stats wrap" aria-label="本周数据">
    <div class="stat"><b>${Number(stats.itemCount) || 0}</b><span>工作项 / ITEMS</span></div>
    <div class="stat"><b>${Number(stats.turns) || 0}</b><span>协作轮次 / TURNS</span></div>
    <div class="stat"><b>${Number(stats.toolCalls) || 0}</b><span>工具动作 / TOOL CALLS</span></div>
    <div class="stat"><b>${Number(stats.activeDays) || 0}</b><span>活跃日 / ACTIVE DAYS</span></div>
  </section>
  ${rhythmHtml(stats, omitEvidence)}
  ${itemsHtml(items, report.timezone, omitEvidence)}
  ${omitEvidence ? '' : sourcesHtml(snapshot)}
</main>
<footer>
  <div class="footer-inner wrap">
    <span><em>周迹 Weektrace</em> · 你的工作，有迹可循。</span>
    <span>${omitEvidence ? '简洁分享版 · 已略去证据与工具明细' : '单文件离线分享'} · 不含脚本、不联网 · 定稿 ${escapeHtml(versionLabel)} · ${escapeHtml(finalized)}</span>
  </div>
</footer>
</body>
</html>`
}
