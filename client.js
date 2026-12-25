/* global window, document, fetch, navigator */
// Weektrace Client half. One generated main panel, one original sidebar glyph,
// and a token-driven editorial review desk that talks to /api/weektrace.
window.__ModuleLoader__.load({
  id: '@zacardfang/dsh-weektrace',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState, useCallback, useMemo } = React

    const API = '/api/weektrace'
    const NS = 'weektrace'
    const ART = { acid: '#c8f46a', ink: '#172119', forest: '#19372c', ember: '#ec6b45' }
    const SOURCE_LABELS = { dsh: 'DSH', opencode: 'OpenCode', codex: 'Codex', antigravity: 'Antigravity', pi: 'Pi', 'claude-code': 'Claude Code', workbuddy: 'WorkBuddy' }
    const SOURCE_INITIALS = { dsh: 'D', opencode: 'OC', codex: 'CX', antigravity: 'AG', pi: 'PI', 'claude-code': 'CC', workbuddy: 'WB' }
    const SOURCE_ORDER = ['dsh', 'codex', 'opencode', 'pi', 'antigravity', 'claude-code', 'workbuddy']

    function sourceOf(value) {
      return value && SOURCE_LABELS[value] ? value : 'dsh'
    }

    function sourceLabelOf(value) {
      return SOURCE_LABELS[sourceOf(value)]
    }

    const ZH = {
      panel: '周迹',
      tagline: '你的工作，有迹可循。',
      loading: '正在翻开上周…',
      loadError: '没能翻开这一页',
      retry: '再试一次',
      'status.delivered': '已交付',
      'status.active': '推进中',
      'status.waiting': '待协同',
      'status.exploring': '探索中',
      'review.pending': '待审核',
      'review.approved': '已确认',
      'review.edited': '已修订',
      'metric.items': '工作项',
      'metric.turns': '协作轮次',
      'metric.tools': '工具动作',
      'metric.days': '活跃日',
      'reviewDesk': '编务台',
      'deskKicker': 'EDITOR’S DESK',
      'reviewProgress': '逐项审核进度',
      'reviewed': '已确认',
      'edited': '已修订',
      'pending': '待审核',
      'finalize': '记录为最终版本',
      'finalizing': '正在封存…',
      'editIntro': '分享页文案',
      'finalized': '已定稿',
      'finalizedAt': '定稿于',
      'reopen': '修订这一期',
      'versions': '归档版本',
      'viewingArchive': '正在预览归档 v{n} · 只读',
      'backCurrent': '回到当前一页',
      'shareTitle': '分享这一页',
      'prepareShare': '生成只读分享页',
      'preparing': '正在排版…',
      'openShare': '打开分享页',
      'downloadShare': '下载 HTML',
      'shareHint': '单文件、离线、可发给任何人。',
      'scheduleTitle': '编发节奏',
      'scheduleEnabled': '自动编发已开启',
      'scheduleDisabled': '自动编发已关闭',
      'scheduleNext': '下一次',
      'settings': '编发设置',
      'dataNote': '数据只保存在本机。只有你审核后的版本才会定稿。',
      'archive': '往期周迹',
      'itemsTitle': '这一周，你推进了什么',
      'itemsKicker': 'WEEKLY EDITION / THE WORK',
      'coverNavLabel': '封面翻期',
      'coverOlder': '更早一期',
      'coverNewer': '更新一期',
      'coverFlipOlderTitle': '点封面或左箭头，翻到更早一期',
      'coverOldest': '已经是最早收录的一期',
      'coverOnlyIssue': '目前只有这一期',
      'itemsCount': '共 {n} 项',
      'addItem': '补充一项',
      'manual': '本人补充',
      'autoOrigin': '由会话自动整理',
      'approve': '确认通过',
      'edit': '修改',
      'save': '保存修改',
      'cancel': '取消',
      'removeFromWeek': '不纳入本周',
      'deleteConfirmTitle': '不纳入本周？',
      'deleteConfirmBody': '这一项会从本期周迹移除，且此操作不可撤销；原始会话不受影响。',
      'confirmRemove': '移除这一项',
      'titleLabel': '工作项标题',
      'projectLabel': '项目 / 主题',
      'statusLabel': '当前进展',
      'problemLabel': '解决了什么问题',
      'problemHint': '留空则自动摘自你在会话里提出的问题。',
      'progressLabel': '实现了什么能力',
      'progressHint': '每行一条，最多 6 条。',
      'progressEmpty': '暂未记录交付结果。',
      'risksLabel': '风险项',
      'risksHint': '每行一条，最多 3 条。留空则自动摘自会话里的风险与限制。',
      'risksEmpty': '暂未记录风险。',
      'newItemTitle': '补充一项',
      'newItemSub': '有些进展没有被自动发现，值得由你亲手写下。',
      'editItemTitle': '修改这一项',
      'metaTitle': '编辑分享页文案',
      'headlineLabel': '分享页标题',
      'introLabel': '分享页导语',
      'saveMeta': '保存卷首语',
      'finalizeTitle': '记录为最终版本？',
      'finalizeBody': '本期将封存为 v{n}，这是你逐项确认后的最终记录。定稿后仍可修订，旧版本会保留。',
      'finalizeSummary': '已审核 {r} / {n} 项。',
      'finalizeConfirm': '定稿并收入档案',
      'finalizePending': '还有 {n} 项等待你确认或修改。',
      'readyToFinalize': '全部审核完毕，可以定稿。',
      'finalizeSuccess': '已定稿并收入档案。',
      'reopenSuccess': '已开始新修订，旧定稿仍在档案中。',
      'approveSuccess': '已确认这一项。',
      'saveSuccess': '已保存并确认。',
      'addSuccess': '补充已收进本期。',
      'removeSuccess': '已从本期移除。',
      'metaSuccess': '卷首语已更新。',
      'scheduleSuccess': '编发节奏已更新。',
      'discoverSuccess': '已编发上周草稿，等你逐项审核。',
      'discoverExisting': '这一期已经在档案里了。',
      'discover': '发现上周',
      'discovering': '正在翻阅会话…',
      'emptyTitle': '还没有这一页。',
      'emptyBody': '上周的协作还散落在会话里。现在把它们收拢成一份可以逐项审核的草稿。',
      'emptyHint': '只读取本机 DSH 会话，不调用模型，也不上传数据。',
      'schedulerError': '上一次自动编发遇到问题：',
      'schedulerRetry': '下一轮会自动重试，也可以手动发现上周。',
      'settingsTitle': '编发设置',
      'settingsBody': '周迹会按这个节奏，自动发现刚结束的一周。定时只在 DSH 运行时生效；错过的周会按上限补上。',
      'settingsEnabled': '开启自动编发',
      'settingsDay': '星期',
      'settingsTime': '时间',
      'settingsTimezone': '时区（IANA）',
      'settingsTimezoneHint': '例如 Asia/Shanghai、Europe/Berlin',
      'settingsSave': '保存设置',
      'settingsButton': '设置',
      'settingsSourcesTitle': '来源探测',
      'settingsSourcesBody': '周迹会探测这台电脑上实际存在的 agent 和数据目录，只展示找到的来源；没安装的工具不会占位。新出现的数据会在下次扫描时自动纳入。',
      'settingsRescan': '重新探测并扫描本期',
      'settingsSourcesNoReport': '编发新一期时，这里会列出在本机探测到的 agent。',
      'settingsEntryHint': '自动编发节奏与来源探测可在编务台的设置按钮里调整。',
      'archiveTitle': '全部往期',
      'archiveOpenAll': '全部往期',
      'archiveSearch': '搜索标题、日期或来源…',
      'archiveAllYears': '全部年份',
      'archiveCount': '共 {n} 期',
      'archiveEmpty': '没有符合条件的往期。',
      'archivePrev': '上一页',
      'archiveNext': '下一页',
      'archivePage': '第 {page} / {pages} 页',
      'autoLine': '自动编发',
      'weekday.1': '周一',
      'weekday.2': '周二',
      'weekday.3': '周三',
      'weekday.4': '周四',
      'weekday.5': '周五',
      'weekday.6': '周六',
      'weekday.7': '周日',
      'everyWeek': '每周',
      'week': 'W',
      'evidence': '追溯证据',
      'evidenceTitle': '来源会话',
      'evidenceCalls': '{n} 次工具动作',
      'evidenceTurns': '{n} 轮协作',
      'toolsLabel': '工具',
      'filesLabel': '改动文件',
      'excerptLabel': '当时的汇报',
      'openSource': '打开会话',
      'copyId': '复制 ID',
      'copied': '已复制。',
      'copyFailed': '复制失败，请手动选择文本。',
      'noEvidence': '这一项由你亲手补充，没有关联到会话。',
      'close': '关闭',
      'errorGeneric': '出了点问题，请再试一次。',
      'itemEmptyTitle': '这一期还没有工作项',
      'itemEmptyBody': '可能是上周没有带工具调用的会话。你也可以亲手补上一笔。',
      'publishLabel': '下一次编发',
      'activeFinal': '终稿',
      'draftLabel': '草稿',
      'revisedDraft': '修订草稿',
      'noteLabel': '编者注',
      'noItemsForFinal': '空白期也可以定稿；记录会保留这一页。',
      'previewHint': '你正在阅读一个已经归档的版本。回到当前一页后可以继续审核或修订。',
      'notFinalizedYet': '尚未定稿',
      'warningsTitle': '有 {n} 个会话未能读取，自动发现可能不完整。',
      'warningsHint': '这些会话被跳过，其余会话正常纳入。点击查看未能读取的会话。',
      'warningsFinalize': '有 {n} 个会话未能读取。定稿前请确认你已知悉发现结果可能不完整。',
      'warningsAck': '我已知悉：可能还有未纳入的本机工作。',
      'sharePrivacy': '分享 HTML 会包含工作项、助手摘录、工具名称、改动文件和会话 ID。下载后的文件会离开本机，请先预览再分享。',
      'shareConcise': '简洁分享版：只保留题眼、工作项与汇总数字，不含证据明细、工具名称、文件路径和会话 ID。',
      'shareConciseShort': '简洁分享（略去证据明细）',
      'discardChanges': '当前有尚未保存的修改，确定放弃吗？',
      'progressTooMany': '实现了什么能力：最多 6 条，请合并或删去多余的行。',
      'progressTooLong': '单条能力不能超过 220 个字符，请精简后再保存。',
      'risksTooMany': '风险项：最多 3 条，请合并或删去多余的行。',
      'risksTooLong': '单条风险不能超过 220 个字符，请精简后再保存。',
      'sourcesTitle': '本周来源',
      'sourcesScanned': '本机发现 {n} 个来源',
      'sourceItems': '{n} 项',
      'sourceScanned': '扫描 {n}',
      'sourceEmpty': '没有带工具调用的对话',
      'sourceMissing': '未检测到数据',
      'sourceDisabled': '未启用',
      'sourceError': '读取异常',
      'sourceWarning': '{n} 个提示',
      'sourceInstalledEmpty': '已检测到 · 暂无会话数据',
      'sourceNewlyDetected': '本机新发现 · 修订后扫描可纳入',
      'sourceNeedsRevision': '本机有新的来源；修订本期后重新扫描即可纳入。',
      'refreshSources': '重新扫描来源',
      'refreshingSources': '正在检查…',
      'refreshSuccess': '已重新检查来源，新增 {n} 项待审核的工作。',
      'refreshNone': '已重新检查来源，没有新增工作项；已有审核保持不变。',
    }

    const EN = {
      panel: 'Weektrace',
      tagline: 'Every week leaves a trace.',
      loading: 'Opening last week…',
      loadError: 'Could not open this page',
      retry: 'Try again',
      'status.delivered': 'Delivered',
      'status.active': 'In progress',
      'status.waiting': 'Waiting',
      'status.exploring': 'Exploring',
      'review.pending': 'Needs review',
      'review.approved': 'Approved',
      'review.edited': 'Edited',
      'metric.items': 'Work items',
      'metric.turns': 'Turns',
      'metric.tools': 'Tool actions',
      'metric.days': 'Active days',
      'reviewDesk': 'Editor’s desk',
      'deskKicker': 'EDITOR’S DESK',
      'reviewProgress': 'Item-by-item review',
      'reviewed': 'Approved',
      'edited': 'Edited',
      'pending': 'Pending',
      'finalize': 'Record final version',
      'finalizing': 'Sealing…',
      'editIntro': 'Share page copy',
      'finalized': 'Finalized',
      'finalizedAt': 'Finalized',
      'reopen': 'Revise this issue',
      'versions': 'Archived versions',
      'viewingArchive': 'Reading archived v{n} · read-only',
      'backCurrent': 'Back to the current page',
      'shareTitle': 'Share this page',
      'prepareShare': 'Build read-only share page',
      'preparing': 'Typesetting…',
      'openShare': 'Open share page',
      'downloadShare': 'Download HTML',
      'shareHint': 'One file. Offline. Ready to send.',
      'scheduleTitle': 'Publishing rhythm',
      'scheduleEnabled': 'Automatic edition is on',
      'scheduleDisabled': 'Automatic edition is off',
      'scheduleNext': 'Next',
      'settings': 'Schedule settings',
      'dataNote': 'Data stays on this machine. Only what you review becomes final.',
      'archive': 'Past issues',
      'itemsTitle': 'What you moved forward',
      'itemsKicker': 'WEEKLY EDITION / THE WORK',
      'coverNavLabel': 'Flip through the cover',
      'coverOlder': 'Older issue',
      'coverNewer': 'Newer issue',
      'coverFlipOlderTitle': 'Click the cover or use ← to go back one issue',
      'coverOldest': 'This is the oldest collected issue',
      'coverOnlyIssue': 'This is the only issue so far',
      'itemsCount': '{n} items',
      'addItem': 'Add an item',
      'manual': 'Added by me',
      'autoOrigin': 'Assembled from sessions',
      'approve': 'Approve',
      'edit': 'Edit',
      'save': 'Save changes',
      'cancel': 'Cancel',
      'removeFromWeek': 'Remove from this issue',
      'deleteConfirmTitle': 'Remove from this issue?',
      'deleteConfirmBody': 'This item leaves the issue and cannot be undone. The original sessions are not changed.',
      'confirmRemove': 'Remove item',
      'titleLabel': 'Work item title',
      'projectLabel': 'Project / theme',
      'statusLabel': 'Progress',
      'problemLabel': 'What it solved',
      'problemHint': 'Leave empty to quote the question you raised in the session.',
      'progressLabel': 'What it can now do',
      'progressHint': 'One per line, up to six.',
      'progressEmpty': 'No delivered capability recorded yet.',
      'risksLabel': 'Risks and limits',
      'risksHint': 'One per line, up to three. Empty means pulled from the session.',
      'risksEmpty': 'No risks recorded yet.',
      'newItemTitle': 'Add an item',
      'newItemSub': 'Some progress was never discovered. Write it down yourself.',
      'editItemTitle': 'Edit this item',
      'metaTitle': 'Edit share page copy',
      'headlineLabel': 'Share page title',
      'introLabel': 'Share page intro',
      'saveMeta': 'Save opening note',
      'finalizeTitle': 'Record the final version?',
      'finalizeBody': 'This issue will be sealed as v{n} after your review. You can revise it later; earlier versions stay in the archive.',
      'finalizeSummary': '{r} of {n} items reviewed.',
      'finalizeConfirm': 'Finalize and file it',
      'finalizePending': '{n} item(s) still need your review.',
      'readyToFinalize': 'Everything is reviewed. Ready to finalize.',
      'finalizeSuccess': 'Finalized and filed.',
      'reopenSuccess': 'A new revision is open; the old final stays in the archive.',
      'approveSuccess': 'Item approved.',
      'saveSuccess': 'Saved and approved.',
      'addSuccess': 'Your addition is in this issue.',
      'removeSuccess': 'Removed from this issue.',
      'metaSuccess': 'Opening note updated.',
      'scheduleSuccess': 'Schedule updated.',
      'discoverSuccess': 'Last week’s draft is ready for your review.',
      'discoverExisting': 'This issue is already in the archive.',
      'discover': 'Discover last week',
      'discovering': 'Reading local sessions…',
      'emptyTitle': 'There is no page yet.',
      'emptyBody': 'Last week’s work is still scattered across sessions. Gather it into a reviewable draft now.',
      'emptyHint': 'Reads local DSH sessions only. No model call, no upload.',
      'schedulerError': 'The last automatic pass hit a problem:',
      'schedulerRetry': 'It will retry automatically, or you can discover last week now.',
      'settingsTitle': 'Publishing settings',
      'settingsBody': 'Weektrace discovers the week that just ended on this rhythm. The timer runs while DSH is running; missed weeks are caught up within the limit.',
      'settingsEnabled': 'Automatic issues',
      'settingsDay': 'Weekday',
      'settingsTime': 'Time',
      'settingsTimezone': 'Time zone (IANA)',
      'settingsTimezoneHint': 'For example Asia/Shanghai or Europe/Berlin',
      'settingsSave': 'Save schedule',
      'settingsButton': 'Settings',
      'settingsSourcesTitle': 'Source detection',
      'settingsSourcesBody': 'Weektrace probes the agents and data folders actually present on this machine and shows only what it found. Missing tools take no placeholder slot. New data is picked up on the next scan.',
      'settingsRescan': 'Re-detect and rescan this issue',
      'settingsSourcesNoReport': 'Detected local agents will be listed here once an issue exists.',
      'settingsEntryHint': 'Schedule and source detection live behind the settings button in Editor’s Desk.',
      'archiveTitle': 'All past issues',
      'archiveOpenAll': 'All issues',
      'archiveSearch': 'Search title, date, or source…',
      'archiveAllYears': 'All years',
      'archiveCount': '{n} issues',
      'archiveEmpty': 'No past issues match.',
      'archivePrev': 'Previous',
      'archiveNext': 'Next',
      'archivePage': 'Page {page} / {pages}',
      'autoLine': 'Auto issue',
      'weekday.1': 'Monday',
      'weekday.2': 'Tuesday',
      'weekday.3': 'Wednesday',
      'weekday.4': 'Thursday',
      'weekday.5': 'Friday',
      'weekday.6': 'Saturday',
      'weekday.7': 'Sunday',
      'everyWeek': 'Every',
      'week': 'W',
      'evidence': 'Trace the evidence',
      'evidenceTitle': 'Source session',
      'evidenceCalls': '{n} tool calls',
      'evidenceTurns': '{n} turns',
      'toolsLabel': 'Tools',
      'filesLabel': 'Changed files',
      'excerptLabel': 'The report then',
      'openSource': 'Open session',
      'copyId': 'Copy ID',
      'copied': 'Copied.',
      'copyFailed': 'Copy failed. Select the text manually.',
      'noEvidence': 'You added this item yourself. No session is linked.',
      'close': 'Close',
      'errorGeneric': 'Something went wrong. Please try again.',
      'itemEmptyTitle': 'No work items in this issue',
      'itemEmptyBody': 'Last week may have had no sessions with tool calls. You can also add something yourself.',
      'publishLabel': 'Next issue',
      'activeFinal': 'Final',
      'draftLabel': 'Draft',
      'revisedDraft': 'Revision draft',
      'noteLabel': 'Editor’s note',
      'noItemsForFinal': 'A quiet week can be finalized too; the page will stay in the archive.',
      'previewHint': 'You are reading an archived version. Go back to the current page to review or revise.',
      'notFinalizedYet': 'Not finalized yet',
      'warningsTitle': '{n} session(s) could not be read. Discovery may be incomplete.',
      'warningsHint': 'Those sessions were skipped; the rest were included normally. Open to see which sessions failed.',
      'warningsFinalize': '{n} session(s) could not be read. Before finalizing, confirm that you understand discovery may be incomplete.',
      'warningsAck': 'I understand some local work may not be included.',
      'sharePrivacy': 'The share HTML contains work items, assistant excerpts, tool names, changed files, and session IDs. A downloaded file leaves this machine — preview before sending.',
      'shareConcise': 'Concise share: headline, work items, and aggregate figures only. No evidence details, tool names, file paths, or session IDs.',
      'shareConciseShort': 'Concise share (omit evidence details)',
      'discardChanges': 'There are unsaved edits. Discard them?',
      'progressTooMany': 'Keep the capability list to six lines or fewer.',
      'progressTooLong': 'One capability line exceeds 220 characters. Shorten it before saving.',
      'risksTooMany': 'Keep the risk list to three lines or fewer.',
      'risksTooLong': 'One risk line exceeds 220 characters. Shorten it before saving.',
      'sourcesTitle': 'Sources this week',
      'sourcesScanned': '{n} agents detected',
      'sourceItems': '{n} items',
      'sourceScanned': 'scanned {n}',
      'sourceEmpty': 'No tool-using conversations',
      'sourceMissing': 'No local data found',
      'sourceDisabled': 'Not enabled',
      'sourceError': 'Could not read',
      'sourceWarning': '{n} note(s)',
      'sourceInstalledEmpty': 'Detected · no conversations yet',
      'sourceNewlyDetected': 'Newly detected · revise & rescan to include',
      'sourceNeedsRevision': 'New local sources found. Revise this issue, then rescan to include them.',
      'refreshSources': 'Re-scan sources',
      'refreshingSources': 'Checking…',
      'refreshSuccess': 'Sources re-checked: {n} new item(s) await review.',
      'refreshNone': 'Sources re-checked: nothing new. Existing review decisions are unchanged.',
    }

    function text(t, key, vars) {
      let value = t(key)
      if (vars) {
        for (const [name, replacement] of Object.entries(vars)) value = value.replaceAll(`{${name}}`, String(replacement))
      }
      return value
    }

    function formatWhen(value, timeZone, withWeekday = true) {
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return ''
      try {
        return new Intl.DateTimeFormat(document.documentElement.lang || undefined, {
          timeZone,
          month: 'numeric',
          day: 'numeric',
          weekday: withWeekday ? 'short' : undefined,
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
        }).format(date)
      } catch {
        return date.toLocaleString()
      }
    }

    function shortId(id) {
      return String(id ?? '').replace(/^session-/, '').slice(0, 8)
    }

    async function request(path, body) {
      const response = await fetch(API + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-Weektrace': '1' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error((data && data.error) || `HTTP ${response.status}`)
      return data
    }

    function Icon({ name, size = 16, style }) {
      const paths = {
        plus: ['M12 5v14M5 12h14'],
        check: ['M5 12.5l4.2 4.2L19 7'],
        edit: ['M4 20l1-4.2L16.8 4l3.2 3.2L8.2 19z', 'M14.8 6l3.2 3.2'],
        calendar: ['M5 5.5h14v14H5z', 'M5 10h14', 'M9 3.5v4', 'M15 3.5v4'],
        clock: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', 'M12 7v5l3 2'],
        lock: ['M7 11V8a5 5 0 0 1 10 0v3', 'M5.5 11h13v9.5h-13z', 'M12 15v2.5'],
        refresh: ['M19 8a7.5 7.5 0 1 0 .4 7.3', 'M19 4.5V8h-3.5'],
        close: ['M6 6l12 12M18 6L6 18'],
        copy: ['M9 8.5h10v11H9z', 'M5 15.5V5h10'],
        arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
        back: ['M19 12H5', 'M11 6l-6 6 6 6'],
        spark: ['M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z', 'M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z'],
        open: ['M14 5h5v5', 'M19 5l-8 8', 'M11 6H6v12h12v-5'],
        settings: ['M4 7h9', 'M17 7h3', 'M4 17h3', 'M11 17h9', 'M15 4.5v5', 'M7 14.5v5'],
        alert: ['M12 3.8l9.1 15.8H2.9z', 'M12 9.6v4.4', 'M12 16.9v.1'],
      }
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        style: { display: 'block', flex: 'none', ...(style || {}) },
      }, (paths[name] || paths.spark).map((d, index) => h('path', { key: index, d })))
    }

    function WeektraceIcon({ size }) {
      const s = size || 18
      return h('svg', {
        viewBox: '0 0 24 24', width: s, height: s, fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
        style: { display: 'block', flex: 'none' },
      },
      h('path', { d: 'M3.4 5.4 8.3 19 12 11.8 15.7 19 20.6 5.4' }),
      [[3.4, 5.4], [12, 11.8], [20.6, 5.4]].map(([cx, cy], index) => h('circle', { key: index, cx, cy, r: 2, fill: 'currentColor', stroke: 'none' })))
    }

    function BrandMark({ size = 32 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 40 40', 'aria-hidden': 'true', style: { display: 'block', flex: 'none' } },
        h('rect', { width: 40, height: 40, rx: 11, fill: ART.acid }),
        h('path', { d: 'M9.5 12 16 29 20 20.5 24 29 30.5 12', fill: 'none', stroke: ART.ink, strokeWidth: 2.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        [[9.5, 12], [20, 20.5], [30.5, 12]].map(([cx, cy], index) => h('circle', { key: index, cx, cy, r: 2.5, fill: '#f7f3e8', stroke: ART.ink, strokeWidth: 1.35 })))
    }

    function Cover({ report, version, sealed, justFinalized, stats, onOlder, onNewer, onAll, hasOlder, hasNewer, position, total, compact, t }) {
      const daily = Array.isArray(stats.daily) && stats.daily.length === 7 ? stats.daily : Array.from({ length: 7 }, () => ({ toolCalls: 0 }))
      const onKeyDown = (event) => {
        if (event.key === 'ArrowLeft' && hasOlder) {
          event.preventDefault()
          onOlder()
        } else if (event.key === 'ArrowRight' && hasNewer) {
          event.preventDefault()
          onNewer()
        }
      }
      return h('div', { className: 'wf-cover wf-cover-deck' + (compact ? ' wf-cover-compact' : ''), role: 'group', 'aria-label': t('coverNavLabel'), onKeyDown },
        h('div', { className: 'wf-sheet wf-sheet-back', 'aria-hidden': 'true' }),
        h('div', { className: 'wf-sheet wf-sheet-mid', 'aria-hidden': 'true' }),
        h('button', { type: 'button', className: 'wf-sheet wf-sheet-front wf-cover-face', disabled: !hasOlder, onClick: onOlder, title: hasOlder ? t('coverFlipOlderTitle') : (total > 1 ? t('coverOldest') : t('coverOnlyIssue')) },
          h('span', { className: 'wf-cover-kicker' }, 'WEEKLY / 周迹'),
          h('span', { className: 'wf-cover-num' }, String(report.weekNumber).padStart(2, '0')),
          h('span', { className: 'wf-cover-label' }, report.rangeLabel),
          h('div', { className: 'wf-cover-days' }, daily.map((day, index) => h('i', { key: day.date || index, className: day.toolCalls > 0 ? 'on' : '' }))),
          h('span', { className: 'wf-cover-foot' }, `VOL. ${report.weekYear} · ${version}`),
          sealed ? h('div', { className: 'wf-seal' + (justFinalized ? ' wf-seal-pop' : '') }, h('b', null, '定稿'), h('span', null, 'FINAL'), h('em', null, `v${version}`)) : null),
        h('div', { className: 'wf-cover-nav' },
          h('button', { type: 'button', className: 'wf-cover-nav-btn', disabled: !hasOlder, onClick: onOlder, 'aria-label': t('coverOlder'), title: t('coverOlder') }, h(Icon, { name: 'back', size: 14 })),
          h('button', { type: 'button', className: 'wf-cover-pos', onClick: onAll, title: t('archiveOpenAll'), 'aria-live': 'polite' }, `${position} / ${total} · ${t('archiveOpenAll')}`),
          h('button', { type: 'button', className: 'wf-cover-nav-btn', disabled: !hasNewer, onClick: onNewer, 'aria-label': t('coverNewer'), title: t('coverNewer') }, h(Icon, { name: 'arrow', size: 14 }))))
    }

    function Ring({ reviewed, total }) {
      const radius = 29
      const circumference = 2 * Math.PI * radius
      const ratio = total > 0 ? reviewed / total : 0
      return h('div', { className: 'wf-ring-wrap' },
        h('svg', { viewBox: '0 0 72 72', width: 72, height: 72, 'aria-hidden': 'true' },
          h('circle', { cx: 36, cy: 36, r: radius, fill: 'none', stroke: 'var(--wf-line)', strokeWidth: 5 }),
          h('circle', {
            cx: 36, cy: 36, r: radius, fill: 'none', stroke: 'var(--wf-accent)', strokeWidth: 5,
            strokeLinecap: 'round', strokeDasharray: `${circumference * ratio} ${circumference}`,
            transform: 'rotate(-90 36 36)', style: { transition: 'stroke-dasharray .35s ease' },
          })),
        h('span', { className: 'wf-ring-label' }, h('b', null, reviewed), h('i', null, `/${total}`)))
    }

    function StatusPill({ status, t }) {
      const safe = ['delivered', 'active', 'waiting', 'exploring'].includes(status) ? status : 'active'
      return h('span', { className: `wf-status wf-status-${safe}` }, h('i', null), t(`status.${safe}`))
    }

    function ReviewPill({ status, t }) {
      const safe = ['pending', 'approved', 'edited'].includes(status) ? status : 'pending'
      return h('span', { className: `wf-review wf-review-${safe}` }, t(`review.${safe}`))
    }

    function Modal({ title, onClose, children, t, size }) {
      const ref = useRef(null)
      useEffect(() => {
        const previous = document.activeElement
        const onKey = (event) => {
          if (event.key === 'Escape') {
            onClose()
            return
          }
          if (event.key !== 'Tab' || !ref.current) return
          const nodes = [...ref.current.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]')]
          if (!nodes.length) return
          const first = nodes[0]
          const last = nodes[nodes.length - 1]
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('keydown', onKey)
        const focusable = ref.current && (ref.current.querySelector('input:not([type="checkbox"]), textarea, select') || ref.current.querySelector('.wf-modal-actions .wf-btn-primary, button'))
        if (focusable) focusable.focus()
        return () => {
          document.removeEventListener('keydown', onKey)
          if (previous && previous.focus) previous.focus()
        }
      }, [])
      return h('div', { className: 'wf-modal-backdrop', onMouseDown: (event) => { if (event.target === event.currentTarget) onClose() } },
        h('div', { className: `wf-modal${size === 'wide' ? ' wf-modal-wide' : ''}${size === 'archive' ? ' wf-modal-archive' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title, ref },
          h('div', { className: 'wf-modal-head' },
            h('h3', null, title),
            h('button', { type: 'button', className: 'wf-icon-btn', onClick: onClose, 'aria-label': t('close') }, h(Icon, { name: 'close', size: 18 }))),
          children))
    }

    function ItemEditor({ t, initial, isNew, busy, onSave, onCancel, onRemove, onDirtyChange }) {
      const [title, setTitle] = useState(initial?.title || '')
      const initialProject = initial?.origin === 'manual' ? '' : (initial?.project === '我的补充' ? '' : (initial?.project || ''))
      const [project, setProject] = useState(initialProject)
      const [status, setStatus] = useState(initial?.status || 'active')
      const initialProgress = initial ? (initial.description?.capabilities?.length ? initial.description.capabilities : (initial.progress || [])).join('\n') : ''
      const [progress, setProgress] = useState(initialProgress)
      const initialProblem = initial?.problem || initial?.description?.problem || ''
      const [problem, setProblem] = useState(initialProblem)
      const initialRisks = (initial ? (initial.description?.risks?.length ? initial.description.risks : (initial.risks || [])) : []).join('\n')
      const [risks, setRisks] = useState(initialRisks)
      const [localError, setLocalError] = useState('')
      const dirty = title !== (initial?.title || '') || project !== initialProject || status !== (initial?.status || 'active') || progress !== initialProgress || problem !== initialProblem || risks !== initialRisks
      useEffect(() => { if (onDirtyChange) onDirtyChange(dirty) }, [dirty])
      function submit(event) {
        event.preventDefault()
        if (!title.trim()) return setLocalError(t('titleLabel'))
        if (!progress.trim()) return setLocalError(t('progressLabel'))
        const lines = progress.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
        if (lines.length > 6) return setLocalError(t('progressTooMany'))
        if (lines.some((line) => line.length > 220)) return setLocalError(t('progressTooLong'))
        const riskLines = risks.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
        if (riskLines.length > 3) return setLocalError(t('risksTooMany'))
        if (riskLines.some((line) => line.length > 220)) return setLocalError(t('risksTooLong'))
        setLocalError('')
        const payload = { title: title.trim(), project: project.trim() || (isNew ? '我的补充' : (initial?.project || '我的补充')), status, progress: lines }
        if (problem.trim() !== initialProblem) payload.problem = problem.trim()
        if (risks.trim() !== initialRisks.trim()) payload.risks = riskLines
        onSave(payload)
      }
      return h('form', { className: 'wf-editor', onSubmit: submit },
        h('div', { className: 'wf-editor-top' },
          h('div', null,
            h('span', { className: 'wf-kicker' }, isNew ? 'NEW NOTE' : 'REVISE'),
            h('h3', null, isNew ? t('newItemTitle') : t('editItemTitle')),
            isNew ? h('p', { className: 'wf-editor-sub' }, t('newItemSub')) : null),
          h('button', { type: 'button', className: 'wf-icon-btn', onClick: onCancel, 'aria-label': t('cancel') }, h(Icon, { name: 'close', size: 18 }))),
        h('div', { className: 'wf-form-grid' },
          h('label', { className: 'wf-field wf-field-wide' }, h('span', null, t('titleLabel')),
            h('input', { value: title, onChange: (event) => setTitle(event.target.value), maxLength: 120, autoFocus: true, placeholder: isNew ? '例如：整理客户反馈并给出下一步' : '' })),
          h('label', { className: 'wf-field' }, h('span', null, t('projectLabel')),
            h('input', { value: project, onChange: (event) => setProject(event.target.value), maxLength: 40, placeholder: '我的补充' })),
          h('label', { className: 'wf-field' }, h('span', null, t('statusLabel')),
            h('select', { value: status, onChange: (event) => setStatus(event.target.value) },
              ['delivered', 'active', 'waiting', 'exploring'].map((value) => h('option', { key: value, value }, t(`status.${value}`)))))),
        h('label', { className: 'wf-field wf-field-wide' },
          h('span', null, t('problemLabel'), h('em', null, t('problemHint'))),
          h('textarea', { value: problem, onChange: (event) => setProblem(event.target.value), rows: 2, maxLength: 200, placeholder: '这个任务要解决什么问题？' })),
        h('label', { className: 'wf-field wf-field-wide' },
          h('span', null, t('progressLabel'), h('em', null, t('progressHint'))),
          h('textarea', { value: progress, onChange: (event) => setProgress(event.target.value), rows: 4, maxLength: 1600, placeholder: '写下一两条最值得被记住的进展…' })),
        h('label', { className: 'wf-field wf-field-wide' },
          h('span', null, t('risksLabel'), h('em', null, t('risksHint'))),
          h('textarea', { value: risks, onChange: (event) => setRisks(event.target.value), rows: 2, maxLength: 663, placeholder: '还没解决的限制、可能出错的边界…' })),
        localError ? h('p', { className: 'wf-inline-error', role: 'alert' }, localError) : null,
        h('div', { className: 'wf-editor-actions' },
          !isNew && onRemove ? h('button', { type: 'button', className: 'wf-link-danger', onClick: onRemove }, t('removeFromWeek')) : h('span'),
          h('div', { className: 'wf-actions-right' },
            h('button', { type: 'button', className: 'wf-btn wf-btn-ghost', onClick: onCancel, disabled: busy }, t('cancel')),
            h('button', { type: 'submit', className: 'wf-btn wf-btn-primary', disabled: busy }, busy ? '…' : (isNew ? t('save') : t('save'))))))
    }

    function ItemCard({ item, index, t, busy, readOnly, timeZone, onApprove, onEdit, onOpenSession, onCopy }) {
      const sessions = item.evidence?.sessions || []
      const session = sessions[0]
      const evidenceContent = session ? h(React.Fragment, null,
        h('div', { className: 'wf-evidence-head' },
          h('span', { className: 'wf-kicker' }, t('evidenceTitle')),
          h('span', { className: 'wf-source-pill', 'data-source': sourceOf(session.source) }, h('i'), sourceLabelOf(session.source)),
          h('code', null, shortId(session.id)),
          h('span', { className: 'wf-evidence-when' }, `${formatWhen(session.firstAt, timeZone, false)} → ${formatWhen(session.lastAt, timeZone, false)}`)),
        session.assistantExcerpt ? h('blockquote', null, session.assistantExcerpt) : null,
        (session.toolNames || []).length ? h('div', { className: 'wf-evidence-line' },
          h('span', { className: 'wf-evidence-label' }, t('toolsLabel')),
          h('div', { className: 'wf-tags' }, session.toolNames.map((tool) => h('span', { key: tool.name, className: 'wf-tag' }, tool.name, ' ', h('b', null, tool.count))))) : null,
        (session.filesModified || []).length ? h('div', { className: 'wf-evidence-line' },
          h('span', { className: 'wf-evidence-label' }, t('filesLabel')),
          h('div', { className: 'wf-files' }, session.filesModified.map((file) => h('code', { key: file }, file)))) : null,
        h('div', { className: 'wf-evidence-actions' },
          h('button', { type: 'button', className: 'wf-btn wf-btn-ghost wf-btn-small', onClick: () => onOpenSession(session.id) }, h(Icon, { name: 'open', size: 14 }), t('openSource')),
          h('button', { type: 'button', className: 'wf-btn wf-btn-ghost wf-btn-small', onClick: () => onCopy(session.id) }, h(Icon, { name: 'copy', size: 14 }), t('copyId')),
          session.toolFailures ? h('span', { className: 'wf-evidence-warn' }, `${session.toolFailures} error${session.toolFailures > 1 ? 's' : ''}`) : null))
      : h('p', { className: 'wf-no-evidence' }, t('noEvidence'))
      const pendingActions = !readOnly && item.reviewStatus === 'pending' ? h('div', { className: 'wf-item-actions' },
        h('button', { type: 'button', className: 'wf-btn wf-btn-soft wf-btn-small', disabled: busy, onClick: () => onApprove(item) }, busy ? '…' : h(React.Fragment, null, h(Icon, { name: 'check', size: 14 }), t('approve'))),
        h('button', { type: 'button', className: 'wf-btn wf-btn-ghost wf-btn-small', disabled: busy, onClick: () => onEdit(item) }, h(Icon, { name: 'edit', size: 14 }), t('edit'))) : null
      const reviewedActions = !readOnly && item.reviewStatus !== 'pending' ? h('div', { className: 'wf-item-actions' },
        h('button', { type: 'button', className: 'wf-btn wf-btn-ghost wf-btn-small', disabled: busy, onClick: () => onEdit(item) }, h(Icon, { name: 'edit', size: 14 }), t('edit'))) : null
      const description = item.description || { problem: '', capabilities: [], risks: [] }
      const capabilities = description.capabilities || []
      const risks = description.risks || []
      return h('article', { className: 'wf-item', 'data-wf-item': item.id },
        h('div', { className: 'wf-item-index', 'aria-hidden': 'true' }, String(index + 1).padStart(2, '0')),
        h('div', { className: 'wf-item-main' },
          h('div', { className: 'wf-item-top' },
            h('span', { className: 'wf-source-pill', 'data-source': sourceOf(item.source || session?.source) }, h('i'), sourceLabelOf(item.source || session?.source)),
            h(StatusPill, { status: item.status, t }),
            h('span', { className: 'wf-item-meta' }, item.origin === 'manual' ? t('manual') : `${item.project || '本机'} · ${text(t, 'evidenceTurns', { n: item.stats?.turns ?? 0 })} · ${text(t, 'evidenceCalls', { n: item.stats?.toolCalls ?? 0 })}`),
            h(ReviewPill, { status: item.reviewStatus, t })),
          h('h3', { className: 'wf-item-title', tabIndex: -1 }, item.title),
          h('div', { className: 'wf-desc' },
            description.problem ? h('p', { className: 'wf-desc-lede' }, description.problem) : null,
            capabilities.length || risks.length
              ? h('ol', { className: 'wf-desc-points' },
                  capabilities.map((line, i) => h('li', { key: `c${i}` }, line)),
                  risks.map((line, i) => h('li', { key: `r${i}`, className: 'wf-desc-risk' },
                    h('span', { className: 'wf-sr' }, t('risksLabel')),
                    h('span', { className: 'wf-desc-risk-mark', 'aria-hidden': 'true' }, h(Icon, { name: 'alert', size: 12 })),
                    h('span', null, line))))
              : h('p', { className: 'wf-desc-empty' }, t('progressEmpty'))),
          pendingActions,
          reviewedActions,
          h('details', { className: 'wf-evidence' },
            h('summary', null,
              h('span', { className: 'wf-evidence-arrow' }, '＋'),
              h('span', null, sessions.length ? t('evidence') : t('noteLabel')),
              h('em', null, sessions.length ? `${item.stats?.turns ?? 0} / ${item.stats?.toolCalls ?? 0} / ${item.stats?.filesModified ?? 0}` : t('manual'))),
            h('div', { className: 'wf-evidence-body' }, evidenceContent))))
    }

    const CSS = [
      '.wf-root{--wf-bg:var(--dsw-alias-bg-base);--wf-surface:var(--dsw-alias-bg-layer-1);--wf-surface-2:var(--dsw-alias-bg-layer-2);--wf-ink:var(--dsw-alias-label-primary);--wf-muted:var(--dsw-alias-label-secondary);--wf-line:var(--dsw-alias-border-l1);--wf-line-strong:var(--dsw-alias-border-l2);--wf-accent:var(--dsw-alias-brand-primary);--wf-good:var(--dsw-alias-state-success-primary);--wf-warn:var(--dsw-alias-state-warn-primary);--wf-bad:var(--dsw-alias-state-error-primary);--wf-serif:"Iowan Old Style","Baskerville","Songti SC","STSong",Georgia,serif;--wf-sans:ui-sans-serif,-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;--wf-mono:ui-monospace,SFMono-Regular,"SF Mono",Menlo,monospace;height:100%;min-height:0;overflow:auto;background:var(--wf-bg);color:var(--wf-ink);font-family:var(--wf-sans);font-size:13px;line-height:1.55;-webkit-font-smoothing:antialiased;scroll-behavior:smooth}',
      '.wf-root *{box-sizing:border-box}',
      '.wf-page{width:min(1180px,calc(100% - 56px));margin:0 auto;padding:0 0 72px}',
      '.wf-masthead{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:22px 0 18px;border-bottom:1px solid var(--wf-line);min-height:78px}',
      '.wf-mast-left{display:flex;align-items:center;gap:12px;min-width:0}',
      '.wf-mast-name{display:flex;flex-direction:column;gap:1px;min-width:0}',
      '.wf-mast-name strong{font-family:var(--wf-serif);font-size:20px;line-height:1.2;letter-spacing:-.02em;font-weight:600}',
      '.wf-mast-name span{font-size:11px;color:var(--wf-muted);letter-spacing:.04em}',
      '.wf-mast-right{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end}',
      '.wf-kicker{display:block;font-family:var(--wf-mono);font-size:9.5px;line-height:1.4;letter-spacing:.14em;text-transform:uppercase;color:var(--wf-muted);font-weight:600}',
      '.wf-tag{display:inline-flex;align-items:center;border:1px solid var(--wf-line);border-radius:99px;padding:4px 9px;font:500 10px/1.3 var(--wf-mono);color:var(--wf-muted)}',
      '.wf-tag.strong{border-color:transparent;background:color-mix(in srgb,var(--wf-accent) 13%,var(--wf-surface));color:var(--wf-ink)}',
      '.wf-cover{position:relative;height:300px;z-index:1;justify-self:end;width:100%;max-width:280px}',
      '.wf-sheet{position:absolute;width:190px;height:264px;right:8px;border-radius:15px;transform-origin:50% 90%}',
      '.wf-sheet-back{top:24px;right:38px;background:color-mix(in srgb,var(--wf-line) 45%,var(--wf-surface-2));transform:rotate(-8deg)}',
      '.wf-sheet-mid{top:16px;right:14px;background:var(--wf-surface);border:1px solid var(--wf-line);transform:rotate(5deg)}',
      '.wf-sheet-front{top:4px;right:22px;padding:22px 22px;background:#19372c;color:#edf5df;transform:rotate(2.3deg);box-shadow:0 22px 42px color-mix(in srgb,var(--wf-ink) 18%,transparent);overflow:hidden}',
      '.wf-sheet-front:after{content:"";position:absolute;right:-70px;bottom:-65px;width:160px;height:160px;border:1px solid rgba(200,244,106,.28);border-radius:99px}',
      '.wf-cover-kicker{display:block;font-family:var(--wf-mono);font-size:8px;letter-spacing:.16em;color:#c8f46a;font-weight:600}',
      '.wf-cover-num{display:block;font-family:var(--wf-serif);font-size:114px;line-height:.86;letter-spacing:-.08em;color:#c8f46a;font-weight:500;margin:26px 0 22px -5px}',
      '.wf-cover-label{display:block;font-family:var(--wf-serif);font-size:18px;letter-spacing:.01em;color:#edf5df}',
      '.wf-cover-days{display:flex;gap:5px;margin-top:16px}',
      '.wf-cover-days i{display:block;width:15px;height:3px;border-radius:99px;background:rgba(237,245,223,.22)}',
      '.wf-cover-days i.on{background:#c8f46a}',
      '.wf-cover-foot{position:absolute;left:22px;bottom:18px;font:600 7.5px/1.35 var(--wf-mono);letter-spacing:.12em;color:rgba(237,245,223,.58)}',
      '.wf-seal{position:absolute;right:13px;bottom:22px;display:flex;flex-direction:column;align-items:center;justify-content:center;width:66px;height:66px;border-radius:99px;border:1.5px solid #c8f46a;color:#c8f46a;background:rgba(25,55,44,.9);transform:rotate(-10deg);line-height:1;box-shadow:inset 0 0 0 3px rgba(25,55,44,.9),inset 0 0 0 4px rgba(200,244,106,.45)}',
      '.wf-seal b{font-family:var(--wf-serif);font-size:17px;letter-spacing:.04em;font-weight:600}',
      '.wf-seal span{font:600 6.5px/1.5 var(--wf-mono);letter-spacing:.16em;opacity:.8}',
      '.wf-seal em{font:600 7.5px/1.2 var(--wf-mono);font-style:normal;margin-top:2px}',
      '.wf-seal-pop{animation:wf-seal-in .52s cubic-bezier(.2,.8,.2,1) both}',
      '.wf-cover-deck{animation:wf-cover-in .34s cubic-bezier(.2,.8,.2,1) both}',
      '.wf-cover-face{appearance:none;display:block;text-align:left;font:inherit;border:0;cursor:pointer}',
      '.wf-cover-face:disabled{cursor:default}',
      '.wf-cover-face:hover:not(:disabled) .wf-cover-num{color:#d7ff8c}',
      '.wf-cover-face .wf-cover-num{transition:color .18s ease}',
      '.wf-cover-face:focus-visible{outline:2px solid var(--wf-accent);outline-offset:3px}',
      '.wf-cover-nav{position:absolute;left:24px;right:27px;bottom:0;display:flex;align-items:center;justify-content:space-between;gap:6px;z-index:3}',
      '.wf-cover-nav-btn{display:inline-flex;align-items:center;justify-content:center;width:27px;height:27px;padding:0;border:1px solid var(--wf-line-strong);border-radius:99px;background:var(--wf-surface);color:var(--wf-ink);cursor:pointer;transition:background .16s ease,color .16s ease,opacity .16s ease}',
      '.wf-cover-nav-btn:hover:not(:disabled){background:var(--wf-accent);border-color:transparent;color:#172119}',
      '.wf-cover-nav-btn:disabled{opacity:.28;cursor:default}',
      '.wf-cover-nav-btn:focus-visible{outline:2px solid var(--wf-accent);outline-offset:2px}',
      '.wf-cover-pos{appearance:none;border:0;background:transparent;padding:3px 6px;border-radius:99px;font:600 8.5px/1 var(--wf-mono);letter-spacing:.14em;color:var(--wf-muted);white-space:nowrap;cursor:pointer;transition:color .16s ease,background .16s ease}',
      '.wf-cover-pos:hover{color:var(--wf-ink);background:var(--wf-surface-2)}',
      '.wf-cover-pos:focus-visible{outline:2px solid var(--wf-accent);outline-offset:2px}',
      '@keyframes wf-cover-in{from{opacity:.2;transform:translateY(8px) rotate(-1.6deg)}to{opacity:1;transform:none}}',
      '@keyframes wf-seal-in{0%{opacity:0;transform:rotate(-24deg) scale(1.75)}60%{opacity:1;transform:rotate(-7deg) scale(.94)}100%{opacity:1;transform:rotate(-10deg) scale(1)}}',
      '.wf-metrics{display:grid;grid-template-columns:repeat(4,1fr);margin:20px 0 0;border:1px solid var(--wf-line);border-radius:18px;background:var(--wf-surface);overflow:hidden}',
      '.wf-metric{padding:18px 20px 17px;min-width:0}',
      '.wf-metric+.wf-metric{border-left:1px solid var(--wf-line)}',
      '.wf-metric b{display:block;font-family:var(--wf-serif);font-size:32px;line-height:1;letter-spacing:-.035em;font-weight:500}',
      '.wf-metric span{display:block;margin-top:9px;color:var(--wf-muted);font-size:10.5px;letter-spacing:.03em}',
      '.wf-alert{display:flex;align-items:flex-start;gap:10px;margin-top:16px;padding:12px 15px;border:1px solid color-mix(in srgb,var(--wf-warn) 38%,var(--wf-line));border-radius:13px;background:color-mix(in srgb,var(--wf-warn) 8%,var(--wf-surface));font-size:12px;line-height:1.65}',
      '.wf-alert b{font-weight:650}.wf-alert span{color:var(--wf-muted)}',
      '.wf-workspace{display:grid;grid-template-columns:minmax(0,1fr) 305px;gap:24px;align-items:start;margin-top:32px}',
      '.wf-main-col{min-width:0}',
      '.wf-items-sub{display:flex;align-items:center;gap:12px;margin-top:9px;color:var(--wf-muted);font-size:11px}',
      '.wf-section{scroll-margin-top:20px}',
      '.wf-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border-radius:10px;border:1px solid var(--wf-line);background:var(--wf-surface);color:var(--wf-ink);padding:9px 13px;min-height:34px;font:inherit;font-size:12px;font-weight:600;line-height:1.2;cursor:pointer;text-decoration:none;transition:background .16s ease,border-color .16s ease,transform .16s ease,opacity .16s ease;white-space:nowrap}',
      '.wf-btn:hover:not(:disabled){background:var(--wf-surface-2);border-color:var(--wf-line-strong)}',
      '.wf-btn:active:not(:disabled){transform:translateY(1px)}',
      '.wf-btn:disabled{opacity:.45;cursor:not-allowed}',
      '.wf-btn:focus-visible,.wf-icon-btn:focus-visible,.wf-link-btn:focus-visible,.wf-link-danger:focus-visible,.wf-version:focus-visible,.wf-root input:focus-visible,.wf-root textarea:focus-visible,.wf-root select:focus-visible,.wf-root summary:focus-visible{outline:2px solid var(--wf-accent);outline-offset:2px}',
      '.wf-btn-primary{background:var(--wf-ink);border-color:var(--wf-ink);color:var(--wf-bg)}',
      '.wf-btn-primary:hover:not(:disabled){background:color-mix(in srgb,var(--wf-ink) 86%,var(--wf-bg));border-color:var(--wf-ink)}',
      '.wf-btn-soft{background:color-mix(in srgb,var(--wf-accent) 14%,var(--wf-surface));border-color:color-mix(in srgb,var(--wf-accent) 30%,var(--wf-line))}',
      '.wf-btn-ghost{background:transparent;border-color:transparent;color:var(--wf-muted)}',
      '.wf-btn-ghost:hover:not(:disabled){color:var(--wf-ink);background:var(--wf-surface-2);border-color:var(--wf-line)}',
      '.wf-btn-small{min-height:30px;padding:6px 9px;font-size:11px;border-radius:8px}',
      '.wf-btn-wide{width:100%}',
      '.wf-link-btn,.wf-link-danger{border:0;background:none;padding:0;font:inherit;font-size:11px;font-weight:600;cursor:pointer;color:var(--wf-muted);display:inline-flex;align-items:center;gap:5px}',
      '.wf-link-btn:hover{color:var(--wf-ink)}.wf-link-danger{color:var(--wf-bad);font-size:11px}',
      '.wf-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--wf-muted);cursor:pointer;flex:none}',
      '.wf-icon-btn:hover{background:var(--wf-surface-2);color:var(--wf-ink);border-color:var(--wf-line)}',
      '.wf-item-list{margin-top:8px}',
      '.wf-item{display:grid;grid-template-columns:48px minmax(0,1fr);gap:16px;padding:25px 0 23px;border-top:1px solid var(--wf-line)}',
      '.wf-item:last-child{border-bottom:1px solid var(--wf-line)}',
      '.wf-item-index{font-family:var(--wf-serif);font-size:39px;line-height:1;letter-spacing:-.06em;font-weight:500;color:var(--wf-muted);padding-top:1px}',
      '.wf-item-main{min-width:0}',
      '.wf-item-top{display:flex;align-items:center;flex-wrap:wrap;gap:7px 9px;margin-bottom:11px}',
      '.wf-status{display:inline-flex;align-items:center;gap:6px;border-radius:99px;padding:5px 9px;font-size:10px;line-height:1;font-weight:650;letter-spacing:.02em}',
      '.wf-status i{display:block;width:5px;height:5px;border-radius:99px;background:currentColor}',
      '.wf-status-delivered{background:var(--wf-ink);color:var(--wf-bg)}',
      '.wf-status-active{background:color-mix(in srgb,var(--wf-accent) 15%,var(--wf-surface));color:var(--wf-ink)}',
      '.wf-status-waiting{background:color-mix(in srgb,var(--wf-warn) 13%,var(--wf-surface));color:var(--wf-warn)}',
      '.wf-status-exploring{background:var(--wf-surface-2);color:var(--wf-muted)}',
      '.wf-item-meta{font:500 10px/1.4 var(--wf-mono);color:var(--wf-muted);overflow-wrap:anywhere}',
      '.wf-review{margin-left:auto;border-radius:99px;padding:5px 8px;font-size:10px;line-height:1;font-weight:600;white-space:nowrap}',
      '.wf-review-pending{background:color-mix(in srgb,var(--wf-warn) 13%,var(--wf-surface));color:var(--wf-warn)}',
      '.wf-review-approved{background:color-mix(in srgb,var(--wf-good) 13%,var(--wf-surface));color:var(--wf-good)}',
      '.wf-review-edited{background:color-mix(in srgb,var(--wf-accent) 17%,var(--wf-surface));color:var(--wf-ink)}',
      '.wf-item-title{font-family:var(--wf-serif);font-size:26px;line-height:1.3;font-weight:600;letter-spacing:-.03em;margin:0 0 12px;text-wrap:balance;overflow-wrap:anywhere}',
      '.wf-desc{display:flex;flex-direction:column;gap:10px;margin:0 0 14px}',
      '.wf-desc-lede{margin:0;font-family:var(--wf-serif);font-size:15px;line-height:1.6;letter-spacing:-.008em;color:color-mix(in srgb,var(--wf-ink) 80%,var(--wf-muted));overflow-wrap:anywhere}',
      '.wf-desc-points{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;counter-reset:wf-pt}',
      '.wf-desc-points>li{counter-increment:wf-pt;position:relative;padding-left:25px;font-size:13.5px;line-height:1.65;color:color-mix(in srgb,var(--wf-ink) 90%,var(--wf-muted));overflow-wrap:anywhere}',
      '.wf-desc-points>li:before{content:counter(wf-pt) ".";position:absolute;left:0;top:0;width:19px;font-family:var(--wf-serif);font-size:13.5px;line-height:1.65;color:var(--wf-muted);font-variant-numeric:tabular-nums}',
      '.wf-desc-points>li.wf-desc-risk{counter-increment:none}',
      '.wf-desc-points>li.wf-desc-risk:before{content:none}',
      '.wf-desc-risk-mark{position:absolute;left:0;top:4px;display:inline-flex;color:var(--wf-warn)}',
      '.wf-desc-empty{margin:0;font-size:13px;line-height:1.65;color:var(--wf-muted)}',
      '.wf-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',
      '.wf-item-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:4px 0 12px}',
      '.wf-evidence{border-top:1px dashed var(--wf-line);padding-top:12px;margin-top:5px}',
      '.wf-evidence summary{display:flex;align-items:center;gap:8px;cursor:pointer;list-style:none;font-size:11px;color:var(--wf-muted);font-weight:600;width:fit-content;max-width:100%}',
      '.wf-evidence summary::-webkit-details-marker{display:none}',
      '.wf-evidence summary em{font-style:normal;font:500 10px/1.3 var(--wf-mono);color:var(--wf-muted);opacity:.8}',
      '.wf-evidence-arrow{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:6px;background:var(--wf-surface-2);color:var(--wf-muted);font-size:14px;line-height:1;transition:transform .18s ease}',
      '.wf-evidence[open] .wf-evidence-arrow{transform:rotate(45deg);color:var(--wf-ink)}',
      '.wf-evidence-body{margin-top:15px;padding:16px 17px 14px;border-radius:14px;background:var(--wf-surface-2);border:1px solid var(--wf-line);display:flex;flex-direction:column;gap:11px}',
      '.wf-evidence-head{display:flex;align-items:center;flex-wrap:wrap;gap:7px 10px}',
      '.wf-evidence-head code,.wf-files code{font:500 10.5px/1.4 var(--wf-mono);border-radius:5px;background:color-mix(in srgb,var(--wf-ink) 6%,var(--wf-surface));padding:2px 6px;color:var(--wf-ink);overflow-wrap:anywhere}',
      '.wf-evidence-when{font-size:10px;color:var(--wf-muted)}',
      '.wf-evidence-body blockquote{margin:0;padding:2px 0 2px 14px;border-left:2px solid var(--wf-accent);font-family:var(--wf-serif);font-size:14px;line-height:1.8;color:var(--wf-ink);overflow-wrap:anywhere}',
      '.wf-evidence-line{display:flex;align-items:flex-start;gap:10px}',
      '.wf-evidence-label{flex:none;width:47px;padding-top:3px;font-size:10px;color:var(--wf-muted)}',
      '.wf-tags,.wf-files{display:flex;flex-wrap:wrap;gap:5px;min-width:0}',
      '.wf-evidence-actions{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin-top:2px}',
      '.wf-evidence-warn{font:500 10px/1.3 var(--wf-mono);color:var(--wf-warn);margin-left:auto}',
      '.wf-no-evidence{margin:0;color:var(--wf-muted);font-size:11.5px;line-height:1.7}',
      '.wf-empty-items{padding:28px 22px;border:1px dashed var(--wf-line-strong);border-radius:18px;background:var(--wf-surface);margin-top:12px}',
      '.wf-empty-items b{display:block;font-family:var(--wf-serif);font-size:20px;font-weight:600;margin-bottom:6px}',
      '.wf-empty-items p{margin:0;color:var(--wf-muted);font-size:12px;line-height:1.7}',
      '.wf-editor{margin:15px 0 5px;border:1px solid color-mix(in srgb,var(--wf-accent) 35%,var(--wf-line));border-radius:18px;background:var(--wf-surface);padding:22px 23px 20px;box-shadow:0 12px 32px color-mix(in srgb,var(--wf-ink) 8%,transparent)}',
      '.wf-editor-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:18px}',
      '.wf-editor-top h3{font-family:var(--wf-serif);font-size:24px;line-height:1.25;font-weight:600;letter-spacing:-.025em;margin:5px 0 0}',
      '.wf-editor-sub{font-size:12px;color:var(--wf-muted);margin:6px 0 0}',
      '.wf-form-grid{display:grid;grid-template-columns:1.2fr .8fr;gap:13px}',
      '.wf-field{display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.wf-field-wide{grid-column:1/-1}',
      '.wf-field>span{font-size:11px;font-weight:600;color:var(--wf-muted);display:flex;align-items:center;gap:8px}',
      '.wf-field>span em{font-style:normal;font-weight:400;font-size:10px;opacity:.8}',
      '.wf-root input,.wf-root textarea,.wf-root select{width:100%;border:1px solid var(--wf-line-strong);border-radius:9px;background:var(--wf-bg);color:var(--wf-ink);padding:9px 10px;font:inherit;font-size:12.5px;line-height:1.55;outline:none}',
      '.wf-root textarea{resize:vertical;min-height:94px}',
      '.wf-root input::placeholder,.wf-root textarea::placeholder{color:var(--wf-muted);opacity:.7}',
      '.wf-root input:focus,.wf-root textarea:focus,.wf-root select:focus{border-color:var(--wf-accent)}',
      '.wf-editor-actions{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:17px}',
      '.wf-actions-right{display:flex;align-items:center;gap:7px}',
      '.wf-inline-error{color:var(--wf-bad);font-size:11px;margin:4px 0 0}',
      '.wf-sources{margin-top:14px;border:1px solid var(--wf-line);border-radius:18px;background:var(--wf-surface);padding:13px 15px 14px}',
      '.wf-sources-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px}',
      '.wf-sources-head-right{display:flex;align-items:center;gap:9px;flex-wrap:wrap}',
      '.wf-source-list{display:flex;flex-wrap:wrap;gap:7px}',
      '.wf-source-card{--wf-src:var(--wf-accent);display:flex;align-items:center;gap:8px;border:1px solid var(--wf-line);border-radius:11px;padding:7px 10px;min-width:0;background:var(--wf-bg);line-height:1.25;flex:1 1 140px}',
      '.wf-source-card.is-off{opacity:.62;border-style:dashed}',
      '.wf-source-card.is-new{border-style:dashed;border-color:color-mix(in srgb,var(--wf-accent) 46%,var(--wf-line));background:color-mix(in srgb,var(--wf-accent) 5%,var(--wf-surface))}',
      '.wf-source-swatch{width:23px;height:23px;border-radius:8px;display:grid;place-items:center;background:color-mix(in srgb,var(--wf-src) 18%,var(--wf-surface-2));color:var(--wf-ink);font:700 8.5px/1 var(--wf-mono);letter-spacing:.02em;flex:none}',
      '.wf-source-card>div{min-width:0}',
      '.wf-source-card b{display:block;font-size:11.5px;font-weight:650;line-height:1.3}',
      '.wf-source-card div>span{display:block;font-size:9.5px;color:var(--wf-muted);line-height:1.45;overflow-wrap:anywhere}',
      '.wf-source-pill{--wf-src:var(--wf-accent);display:inline-flex;align-items:center;gap:5px;border-radius:6px;padding:4px 7px;font:600 9px/1 var(--wf-mono);letter-spacing:.02em;background:color-mix(in srgb,var(--wf-src) 13%,var(--wf-surface-2));color:color-mix(in srgb,var(--wf-src) 56%,var(--wf-ink));white-space:nowrap}',
      '.wf-source-pill i{display:block;width:5px;height:5px;border-radius:99px;background:var(--wf-src);flex:none}',
      '[data-source="dsh"]{--wf-src:var(--wf-accent)}',
      '[data-source="opencode"]{--wf-src:var(--wf-warn)}',
      '[data-source="codex"]{--wf-src:var(--wf-good)}',
      '[data-source="antigravity"]{--wf-src:var(--wf-ink)}',
      '[data-source="pi"]{--wf-src:color-mix(in srgb,var(--wf-accent) 55%,var(--wf-warn))}',
      '[data-source="claude-code"]{--wf-src:var(--wf-bad)}',
      '[data-source="workbuddy"]{--wf-src:#4b78e8}',
      '.wf-side{position:sticky;top:20px;display:flex;flex-direction:column;gap:14px;min-width:0}',
      '.wf-card{border:1px solid var(--wf-line);border-radius:20px;background:var(--wf-surface);padding:22px 21px 21px;box-shadow:0 8px 22px color-mix(in srgb,var(--wf-ink) 4%,transparent)}',
      '.wf-card h3{font-family:var(--wf-serif);font-size:23px;line-height:1.25;font-weight:600;letter-spacing:-.025em;margin:6px 0 0}',
      '.wf-desk-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}',
      '.wf-desk-copy{color:var(--wf-muted);font-size:11.5px;line-height:1.7;margin:13px 0 14px}',
      '.wf-desk-copy strong{color:var(--wf-ink);font-weight:600}',
      '.wf-ring-wrap{position:relative;width:72px;height:72px;flex:none}',
      '.wf-ring-label{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:1px;font-family:var(--wf-mono);font-size:10px;color:var(--wf-muted)}',
      '.wf-ring-label b{font-family:var(--wf-serif);font-size:21px;font-weight:500;color:var(--wf-ink);letter-spacing:-.04em}',
      '.wf-ring-label i{font-style:normal;font-size:10px;margin-top:5px}',
      '.wf-tally{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 16px}',
      '.wf-tally span{font-size:10px;line-height:1.3;border-radius:7px;padding:5px 7px;background:var(--wf-surface-2);color:var(--wf-muted)}',
      '.wf-tally b{font-family:var(--wf-mono);font-size:10px;color:var(--wf-ink);margin-left:3px}',
      '.wf-desk-actions{display:flex;flex-direction:column;gap:8px}',
      '.wf-desk-note{font-size:10.5px;line-height:1.65;color:var(--wf-muted);margin:9px 0 0}',
      '.wf-desk-note.warn{color:var(--wf-warn)}',
      '.wf-rule{display:flex;align-items:center;flex-wrap:wrap;gap:8px;border:1px solid var(--wf-line);border-radius:12px;background:var(--wf-bg);padding:10px 11px;margin:13px 0 9px;font-size:12px;font-weight:600}',
      '.wf-rule span{font:500 10px/1.3 var(--wf-mono);color:var(--wf-muted);font-weight:400}',
      '.wf-next{font-size:11px;line-height:1.6;color:var(--wf-muted);margin:0 0 12px}',
      '.wf-next b{color:var(--wf-ink);font-weight:600}',
      '.wf-schedule-actions{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
      '.wf-version-row{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:12px 0 0}',
      '.wf-version-row>span{font-size:10px;color:var(--wf-muted);margin-right:2px}',
      '.wf-version{border:1px solid var(--wf-line);background:var(--wf-bg);color:var(--wf-muted);border-radius:99px;padding:5px 9px;font:600 10px/1 var(--wf-mono);cursor:pointer}',
      '.wf-version:hover{border-color:var(--wf-line-strong);color:var(--wf-ink)}',
      '.wf-version.on{background:var(--wf-ink);border-color:var(--wf-ink);color:var(--wf-bg)}',
      '.wf-export-box{margin-top:12px;border-top:1px dashed var(--wf-line);padding-top:13px}',
      '.wf-export-box p{font-size:10.5px;line-height:1.6;color:var(--wf-muted);margin:0 0 9px}',
      '.wf-export-links{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
      '.wf-archive{margin-top:39px;scroll-margin-top:20px}',
      '.wf-archive-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;border-top:1px solid var(--wf-line);padding-top:25px}',
      '.wf-archive-head h3{font-family:var(--wf-serif);font-size:25px;letter-spacing:-.03em;line-height:1.2;margin:0}',
      '.wf-archive-head span{font-size:11px;color:var(--wf-muted)}',
      '.wf-archive-grid{display:flex;gap:10px;overflow-x:auto;padding:15px 0 8px;scrollbar-width:thin}',
      '.wf-archive-foot{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:10px;color:var(--wf-muted)}',
      '.wf-archive-foot b{font-weight:600;color:var(--wf-ink)}',
      '.wf-archive-foot i{font-style:normal;border-radius:99px;padding:3px 6px;background:var(--wf-surface-2)}',
      '.wf-archive-foot i.final{background:color-mix(in srgb,var(--wf-good) 14%,var(--wf-surface));color:var(--wf-good)}',
      '.wf-alertbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:17px;padding:11px 14px;border-radius:12px;border:1px solid color-mix(in srgb,var(--wf-accent) 35%,var(--wf-line));background:color-mix(in srgb,var(--wf-accent) 10%,var(--wf-surface));font-size:12px}',
      '.wf-alertbar b{font-weight:600}',
      '.wf-back-link{margin-bottom:15px}',
      '.wf-empty-hero{margin-top:22px;padding:52px 48px 49px;border:1px solid var(--wf-line);border-radius:28px;background:radial-gradient(ellipse 80% 120% at 100% 0%,color-mix(in srgb,var(--wf-accent) 13%,transparent),transparent 65%),var(--wf-surface);position:relative;overflow:hidden}',
      '.wf-empty-hero:after{content:"○";position:absolute;right:5%;top:4%;font-family:var(--wf-serif);font-size:255px;line-height:1;color:color-mix(in srgb,var(--wf-accent) 22%,transparent);pointer-events:none}',
      '.wf-empty-hero h1{position:relative;z-index:1;font-family:var(--wf-serif);font-size:clamp(34px,4.7vw,58px);font-weight:600;letter-spacing:-.045em;line-height:1.1;margin:17px 0 15px;max-width:13em}',
      '.wf-empty-hero p{position:relative;z-index:1;font-family:var(--wf-serif);font-size:16px;line-height:1.8;max-width:34em;margin:0 0 23px;color:color-mix(in srgb,var(--wf-ink) 84%,var(--wf-muted))}',
      '.wf-empty-hint{position:relative;z-index:1;font-size:11px;color:var(--wf-muted);margin-top:13px}',
      '.wf-empty-layout{display:grid;grid-template-columns:minmax(0,1fr) 305px;gap:24px;align-items:start;margin-top:22px}',
      '.wf-center{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:60px 24px;gap:15px}',
      '.wf-center h2{font-family:var(--wf-serif);font-size:28px;font-weight:600;letter-spacing:-.03em;margin:0}',
      '.wf-center p{color:var(--wf-muted);max-width:35em;line-height:1.75;margin:0;white-space:pre-wrap;overflow-wrap:anywhere}',
      '.wf-loader{display:flex;gap:5px;align-items:flex-end;height:24px}',
      '.wf-loader i{display:block;width:5px;height:100%;border-radius:99px;background:var(--wf-accent);animation:wf-breathe 1s ease-in-out infinite}',
      '.wf-loader i:nth-child(2){animation-delay:.14s;opacity:.7}.wf-loader i:nth-child(3){animation-delay:.28s;opacity:.4}',
      '@keyframes wf-breathe{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}',
      '.wf-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:70;display:flex;align-items:center;gap:8px;max-width:min(480px,calc(100vw - 32px));border:1px solid var(--wf-line-strong);border-radius:12px;padding:10px 15px;background:var(--wf-ink);color:var(--wf-bg);box-shadow:0 14px 38px rgba(0,0,0,.22);font-size:12px;line-height:1.55;animation:wf-toast-in .2s ease both}',
      '.wf-toast.error{background:var(--wf-bad);border-color:var(--wf-bad);color:#fff}',
      '@keyframes wf-toast-in{from{opacity:0;transform:translate(-50%,8px)}to{opacity:1;transform:translate(-50%,0)}}',
      '.wf-modal-backdrop{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(10,15,12,.45);backdrop-filter:blur(4px);animation:wf-fade-in .16s ease both}',
      '@keyframes wf-fade-in{from{opacity:0}to{opacity:1}}',
      '.wf-modal{width:min(460px,100%);max-height:min(82vh,720px);overflow:auto;border:1px solid var(--wf-line-strong);border-radius:20px;background:var(--wf-bg);color:var(--wf-ink);padding:24px 25px 23px;box-shadow:0 30px 80px rgba(0,0,0,.30);animation:wf-modal-in .22s cubic-bezier(.2,.8,.2,1) both}',
      '.wf-modal-wide{width:min(560px,100%)}',
      '@keyframes wf-modal-in{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}',
      '.wf-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:15px}',
      '.wf-modal-head h3{font-family:var(--wf-serif);font-size:25px;line-height:1.25;letter-spacing:-.03em;font-weight:600;margin:0}',
      '.wf-modal p{font-size:12.5px;line-height:1.8;color:var(--wf-muted);margin:0 0 15px}',
      '.wf-modal-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-top:18px}',
      '.wf-modal .wf-field{margin-bottom:12px}',
      '.wf-settings-check{display:flex;align-items:center;justify-content:space-between;gap:16px;border:1px solid var(--wf-line);border-radius:12px;padding:11px 12px;margin-bottom:13px;font-size:12px;font-weight:600}',
      '.wf-switch{appearance:none;-webkit-appearance:none;width:36px!important;height:20px;border-radius:99px;border:1px solid var(--wf-line-strong);background:var(--wf-surface-2);position:relative;cursor:pointer;flex:none;padding:0!important;margin:0;transition:background .16s ease}',
      '.wf-switch:after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:99px;background:var(--wf-muted);transition:transform .16s ease,background .16s ease}',
      '.wf-switch:checked{background:var(--wf-accent);border-color:var(--wf-accent)}',
      '.wf-switch:checked:after{transform:translateX(16px);background:var(--wf-bg)}',
      '.wf-settings-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
      '.wf-modal-final-meta{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:14px}',
      '.wf-preview-note{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin:0 0 14px;border:1px solid color-mix(in srgb,var(--wf-accent) 30%,var(--wf-line));border-radius:12px;background:color-mix(in srgb,var(--wf-accent) 9%,var(--wf-surface));padding:9px 12px;font-size:11.5px;line-height:1.6}',
      '.wf-final-date{font-size:11px;color:var(--wf-muted);line-height:1.6;margin:10px 0 0}',
      '.wf-item-title:focus{outline:2px solid var(--wf-accent);outline-offset:4px;border-radius:4px}',
      '.wf-scan-warning{margin:0 0 17px}',
      '.wf-warning-details{margin-top:6px;font-size:11px}',
      '.wf-warning-details summary{cursor:pointer;color:var(--wf-ink);font-weight:600;width:fit-content}',
      '.wf-warning-details ul{margin:8px 0 0;padding-left:18px;color:var(--wf-muted);line-height:1.7}',
      '.wf-warning-details code{font-family:var(--wf-mono);font-size:10.5px}',
      '.wf-modal-warning{border:1px solid color-mix(in srgb,var(--wf-warn) 42%,var(--wf-line));border-radius:12px;background:color-mix(in srgb,var(--wf-warn) 8%,var(--wf-surface));padding:11px 13px;margin:0 0 4px}',
      '.wf-modal-warning p{color:var(--wf-ink);font-size:12px;line-height:1.7;margin:0 0 8px}',
      '.wf-check{display:flex;align-items:flex-start;gap:8px;font-size:11.5px;line-height:1.6;color:var(--wf-muted);cursor:pointer}',
      '.wf-check input{flex:none!important;width:15px!important;height:15px!important;margin:1px 0 0!important;padding:0!important;accent-color:var(--wf-accent)}',
      '.wf-share-option{margin:4px 0 8px;font-weight:600;color:var(--wf-ink)}',
      '.wf-share-privacy{font-size:10.5px;line-height:1.65;color:var(--wf-muted);margin:7px 0 8px}',
      '.wf-share-note{font-size:10.5px;line-height:1.6;color:var(--wf-warn);margin:0 0 8px}',
      '.wf-mobile-schedule{display:none}',
      '.wf-settings-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--wf-line);border-radius:99px;background:var(--wf-surface);color:var(--wf-ink);padding:8px 13px;font:inherit;font-size:12px;font-weight:600;line-height:1.2;cursor:pointer;transition:border-color .16s ease,background .16s ease}',
      '.wf-settings-btn:hover{border-color:var(--wf-line-strong);background:var(--wf-surface-2)}',
      '.wf-mini-dots{display:inline-flex;align-items:center;gap:3px;flex:none}',
      '.wf-mini-dot{display:inline-block;width:5px;height:5px;border-radius:99px;background:var(--wf-src,var(--wf-muted));flex:none}',
      '.wf-archive-controls{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:13px}',
      '.wf-modal-archive{width:min(760px,100%)}',
      '.wf-archive-controls input{flex:1;min-width:150px}',
      '.wf-archive-controls select{width:auto!important;min-width:104px}',
      '.wf-archive-count{font-size:10.5px;color:var(--wf-muted);margin-left:auto;white-space:nowrap}',
      '.wf-archive-list{display:flex;flex-direction:column;gap:7px;max-height:min(48vh,420px);overflow:auto;padding-right:2px}',
      '.wf-archive-row{display:flex;align-items:center;gap:11px;width:100%;text-align:left;border:1px solid var(--wf-line);border-radius:12px;background:var(--wf-surface);padding:10px 12px;color:var(--wf-ink);font:inherit;cursor:pointer}',
      '.wf-archive-row:hover{border-color:var(--wf-line-strong);background:var(--wf-surface-2)}',
      '.wf-archive-row.on{border-color:color-mix(in srgb,var(--wf-accent) 50%,var(--wf-line))}',
      '.wf-archive-row-no{font-family:var(--wf-serif);font-size:30px;line-height:1;letter-spacing:-.05em;color:var(--wf-muted);min-width:36px}',
      '.wf-archive-row-main{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}',
      '.wf-archive-row-meta{font:500 9.5px/1.4 var(--wf-mono);color:var(--wf-muted)}',
      '.wf-archive-row-main strong{font-family:var(--wf-serif);font-size:16px;line-height:1.35;font-weight:600;letter-spacing:-.015em}',
      '.wf-archive-row-side{display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:10px;color:var(--wf-muted);white-space:nowrap;flex:none}',
      '.wf-archive-empty{color:var(--wf-muted);font-size:12px;padding:26px 0;text-align:center;margin:0}',
      '.wf-archive-pager{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:13px;border-top:1px solid var(--wf-line);padding-top:12px}',
      '.wf-archive-page{font-size:10.5px;color:var(--wf-muted)}',
      '.wf-settings-section{padding:0 0 16px;margin:0 0 15px;border-bottom:1px solid var(--wf-line)}',
      '.wf-settings-section:last-of-type{border-bottom:0;margin-bottom:0;padding-bottom:0}',
      '.wf-settings-section-head{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap;margin-bottom:7px}',
      '.wf-settings-section-head h4{font-family:var(--wf-serif);font-size:18px;margin:0;font-weight:600;letter-spacing:-.02em}',
      '.wf-settings-section>p{font-size:11.5px;line-height:1.7;color:var(--wf-muted);margin:0 0 11px}',
      '.wf-settings-section .wf-field{margin-bottom:11px}',
      '.wf-settings-next{font-size:10.5px!important;color:var(--wf-muted);margin:2px 0 0!important}',
      '.wf-settings-sources{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 11px}',
      '.wf-settings-empty{font-size:11px!important;color:var(--wf-muted);margin:0!important}',
      '.wf-field-hint{font-style:normal;font-size:10px;color:var(--wf-muted)}',
      '.wf-empty-schedule-note{position:relative;z-index:1;font-size:11px;color:var(--wf-muted);margin-top:14px}',
      '.wf-auto-line{display:flex;align-items:center;gap:6px;margin-top:14px;padding-top:12px;border-top:1px dashed var(--wf-line);font-size:10.5px;color:var(--wf-muted);line-height:1.5}',
      '.wf-focus{min-width:0;border-top:1px solid var(--wf-line);padding:19px 3px 2px}',
      '.wf-focus .wf-item{display:block;border:0;padding:0}',
      '.wf-focus .wf-item-index{display:none}',
      '.wf-focus .wf-item-title{font-size:31px;line-height:1.25;margin-bottom:14px}',
      '.wf-focus .wf-editor{margin:0}',
      '.wf-work-card{border:1px solid var(--wf-line);border-radius:22px;background:var(--wf-surface);padding:23px 23px 8px;box-shadow:0 8px 22px color-mix(in srgb,var(--wf-ink) 4%,transparent);min-width:0}',
      '.wf-work-card-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:0}',
      '.wf-work-card-head h2{font-family:var(--wf-serif);font-size:31px;font-weight:600;letter-spacing:-.035em;line-height:1.2;margin:9px 0 0}',
      '.wf-work-card .wf-focus{margin-top:16px;padding:19px 2px 12px}',
      '.wf-settings-btn:focus-visible,.wf-work-tile:focus-visible,.wf-archive-row:focus-visible{outline:2px solid var(--wf-accent);outline-offset:2px}',
      '@media(max-width:720px){.wf-work-card{padding:19px 15px 6px;border-radius:19px}.wf-work-card-head h2{font-size:27px}.wf-work-grid{max-height:222px}.wf-hero-issue .wf-metrics{border-radius:12px}}',
      '@media(max-width:980px){.wf-focus .wf-item-title{font-size:26px}}',
      '@media(max-width:720px){.wf-archive-row-side{display:none}.wf-archive-controls .wf-archive-count{margin-left:0;flex-basis:100%}.wf-settings-btn{padding:7px 10px}.wf-mast-name span{max-width:210px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}',
      '@media(max-width:1040px){.wf-workspace,.wf-empty-layout{grid-template-columns:minmax(0,1fr)}.wf-side{position:static;display:grid;grid-template-columns:minmax(0,1fr);align-items:start}.wf-hero{gap:26px;padding:34px 30px}.wf-cover{max-width:240px}.wf-sheet{width:170px;height:236px}.wf-sheet-front{padding:18px}.wf-cover-num{font-size:98px;margin:20px 0 17px}.wf-cover-label{font-size:16px}.wf-cover{height:266px}}',
      '@media(max-width:720px){.wf-page{width:calc(100% - 28px);padding-bottom:44px}.wf-masthead{min-height:68px;padding:15px 0 13px;gap:10px}.wf-mast-name strong{font-size:18px}.wf-hero{grid-template-columns:1fr;padding:27px 22px 25px;border-radius:22px;gap:12px}.wf-cover{display:block;max-width:205px;height:272px;justify-self:center;order:-1;margin:0 auto 2px;width:100%}.wf-cover-nav{left:18px;right:21px}.wf-cover-nav-btn{width:25px;height:25px}.wf-metrics{grid-template-columns:1fr 1fr}.wf-metric{padding:15px 15px 14px}.wf-metric+.wf-metric{border-left:0}.wf-metric:nth-child(even){border-left:1px solid var(--wf-line)}.wf-metric:nth-child(n+3){border-top:1px solid var(--wf-line)}.wf-workspace{margin-top:22px}.wf-side{grid-template-columns:1fr}.wf-side .wf-card:first-child{grid-column:auto}.wf-item{grid-template-columns:36px minmax(0,1fr);gap:10px;padding:21px 0}.wf-item-index{font-size:30px}.wf-item-title{font-size:23px}.wf-review{margin-left:0}.wf-item-meta{flex-basis:100%;order:4}.wf-form-grid{grid-template-columns:1fr}.wf-editor{padding:18px 16px}.wf-empty-hero{padding:33px 24px 31px;border-radius:22px}.wf-empty-hero:after{font-size:170px;right:-4%;top:6%}.wf-empty-hero h1{font-size:38px}.wf-empty-hero p{font-size:15px}.wf-settings-grid{grid-template-columns:1fr}.wf-evidence-line{flex-direction:column;gap:4px}.wf-evidence-label{width:auto}.wf-export-links .wf-btn{flex:1}}',
      '.wf-workspace{--wf-desk-h:clamp(640px,calc(100vh - 160px),840px);align-items:start;margin-top:22px}',
      '.wf-main-col{display:flex;flex-direction:column;min-width:0;min-height:0}',
      '.wf-work-card{display:flex;flex-direction:column;height:var(--wf-desk-h);min-height:0;overflow:hidden;padding:18px 20px 10px}',
      '.wf-side .wf-card{height:var(--wf-desk-h);display:flex;flex-direction:column;min-height:0;overflow-y:auto}',
      '.wf-side .wf-card .wf-auto-line{margin-top:auto}',
      '.wf-work-card-head{align-items:flex-start}',
      '.wf-work-card-heading{flex:1;min-width:0}',
      '.wf-work-topline{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap}',
      '.wf-work-vol{font:500 9px/1.5 var(--wf-mono);letter-spacing:.08em;color:var(--wf-muted);white-space:nowrap;text-transform:uppercase}',
      '.wf-work-facts{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}',
      '.wf-work-fact{display:inline-flex;align-items:baseline;gap:3px;border:1px solid var(--wf-line);border-radius:6px;padding:3px 6px;background:var(--wf-bg)}',
      '.wf-work-fact b{font-family:var(--wf-serif);font-size:14px;line-height:1;font-weight:500;letter-spacing:-.02em}',
      '.wf-work-fact em{font-style:normal;font-size:8px;color:var(--wf-muted)}',
      '.wf-issue-top{display:grid;grid-template-columns:160px minmax(0,1fr);gap:16px;align-items:start;margin-top:0;padding-top:0;border-top:0}',
      '.wf-issue-calendar{min-width:0;display:flex;align-items:flex-start}',
      '.wf-cover-compact{width:160px;max-width:160px;height:184px;margin:0;justify-self:auto;order:0}',
      '.wf-cover-compact .wf-sheet{width:124px;height:160px;right:6px;border-radius:10px}',
      '.wf-cover-compact .wf-sheet-back{top:17px;right:24px}',
      '.wf-cover-compact .wf-sheet-mid{top:10px;right:13px}',
      '.wf-cover-compact .wf-sheet-front{top:4px;right:17px;padding:11px 12px}',
      '.wf-cover-compact .wf-cover-kicker{font-size:5.5px;letter-spacing:.1em}',
      '.wf-cover-compact .wf-cover-num{font-size:62px;margin:14px 0 10px -3px}',
      '.wf-cover-compact .wf-cover-label{font-size:10.5px}',
      '.wf-cover-compact .wf-cover-days{gap:2.5px;margin-top:6px}',
      '.wf-cover-compact .wf-cover-days i{width:8.5px;height:1.8px}',
      '.wf-cover-compact .wf-cover-foot{left:12px;bottom:8px;font-size:4.8px}',
      '.wf-cover-compact .wf-seal{right:4px;bottom:8px;width:36px;height:36px}',
      '.wf-cover-compact .wf-seal b{font-size:9.5px}',
      '.wf-cover-compact .wf-seal span{font-size:4px;line-height:1.25;letter-spacing:.08em}',
      '.wf-cover-compact .wf-seal em{font-size:4.8px;margin-top:1px}',
      '.wf-cover-compact .wf-cover-nav{left:7px;right:8px;bottom:0}',
      '.wf-cover-compact .wf-cover-nav-btn{width:18px;height:18px}',
      '.wf-cover-compact .wf-cover-pos{font-size:5.8px;letter-spacing:.04em;padding:1px 2px}',
      '.wf-issue-top .wf-sources{margin:10px 0 0;height:auto;min-height:0;overflow:visible;padding:8px 0 0;border:0;border-top:1px dashed var(--wf-line);border-radius:0;background:transparent;opacity:.72;transition:opacity .16s ease}',
      '.wf-issue-top .wf-source-list{display:flex;flex-wrap:wrap;gap:4px 6px;max-height:54px;overflow:hidden}',
      '.wf-issue-top .wf-source-card{display:inline-flex;align-items:center;min-width:0;overflow:hidden;flex:0 0 auto;min-height:25px;padding:3px 6px;gap:5px;border-radius:7px;border-color:color-mix(in srgb,var(--wf-line) 72%,transparent);background:transparent;line-height:1.2}',
      '.wf-issue-brief{min-width:0;display:flex;flex-direction:column;min-height:0;height:184px;overflow:hidden}',
      '.wf-brief-title-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:2px}',
      '.wf-brief-title-row h2{font-family:var(--wf-serif);font-size:22px;line-height:1.15;font-weight:600;letter-spacing:-.03em;margin:2px 0 0}',
      '.wf-issue-brief .wf-items-sub{margin-top:5px;gap:6px 8px;font-size:9.5px;flex-wrap:wrap}',
      '.wf-issue-top .wf-sources-head{margin-bottom:4px}',
      '.wf-issue-top .wf-source-swatch{width:15px;height:15px;border-radius:5px;font-size:6.5px}',
      '.wf-issue-top .wf-source-card b{font-size:9.5px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto;min-width:0}',
      '.wf-issue-top .wf-source-card div>span{font-size:8px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto;min-width:0}',
      '.wf-issue-top .wf-sources:hover,.wf-issue-top .wf-sources:focus-within{opacity:1}',
      '.wf-issue-top .wf-sources-head .wf-kicker{font-size:8px}',
      '.wf-issue-top .wf-source-card>div{display:flex;flex-direction:row;align-items:baseline;gap:4px;min-width:0;overflow:hidden;white-space:nowrap}',
      '.wf-issue-brief .wf-items-sub .wf-tag{padding:2px 7px;font-size:9.5px}',
      '.wf-desk-tools{display:flex;align-items:center;gap:4px;flex:none}',
      '.wf-desk-settings{width:30px;height:30px;border-radius:9px;border:1px solid var(--wf-line);background:var(--wf-bg);color:var(--wf-muted)}',
      '.wf-desk-settings:hover{color:var(--wf-ink);background:var(--wf-surface-2);border-color:var(--wf-line-strong)}',
      '.wf-work-body{display:grid;grid-template-columns:236px minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:18px;flex:1;min-height:0;margin-top:12px;padding-top:12px;border-top:1px solid var(--wf-line)}',
      '.wf-work-list{display:flex;flex-direction:column;flex:1 1 auto;gap:4px;min-width:0;min-height:0;overflow-y:auto;padding:6px;border:1px solid var(--wf-line);border-radius:14px;background:var(--wf-bg);scrollbar-width:thin}',
      '.wf-work-item{appearance:none;display:flex;align-items:center;gap:8px;width:100%;text-align:left;border:1px solid transparent;border-radius:10px;padding:9px 8px;background:transparent;color:var(--wf-ink);font:inherit;cursor:pointer;min-width:0;transition:background .15s ease,border-color .15s ease}',
      '.wf-work-item:hover{background:var(--wf-surface-2)}',
      '.wf-work-item.on{background:color-mix(in srgb,var(--wf-accent) 10%,var(--wf-surface));border-color:color-mix(in srgb,var(--wf-accent) 36%,var(--wf-line))}',
      '.wf-work-item-no{font-family:var(--wf-serif);font-size:19px;line-height:1;color:var(--wf-muted);width:23px;flex:none;letter-spacing:-.04em}',
      '.wf-work-item.on .wf-work-item-no{color:var(--wf-ink)}',
      '.wf-work-item-body{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}',
      '.wf-work-item-title{font-family:var(--wf-serif);font-size:14px;line-height:1.33;font-weight:600;letter-spacing:-.015em;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.wf-work-item-meta{display:flex;align-items:center;gap:4px;font:500 8.5px/1.3 var(--wf-mono);color:var(--wf-muted);white-space:nowrap;overflow:hidden}',
      '.wf-work-item-state{width:6px;height:6px;border-radius:99px;flex:none;background:var(--wf-muted)}',
      '.wf-work-item-state.review-pending{background:var(--wf-warn)}',
      '.wf-work-item-state.review-approved{background:var(--wf-good)}',
      '.wf-work-item-state.review-edited{background:var(--wf-accent)}',
      '.wf-empty-list{padding:14px;color:var(--wf-muted);font-size:11px;border:1px dashed var(--wf-line);border-radius:12px}',
      '.wf-empty-list p{margin:0}',
      '.wf-work-side{display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0}',
      '.wf-work-add{width:100%;flex:none;border-style:dashed;color:var(--wf-muted)}',
      '.wf-work-detail{display:flex;flex-direction:column;min-width:0;min-height:0;overflow-y:auto;padding-right:4px;scrollbar-width:thin}',
      '.wf-work-detail .wf-focus{border-top:0;padding:0;margin:0;flex:0 0 auto}',
      '.wf-detail-privacy{display:flex;align-items:center;justify-content:flex-end;gap:4px;position:sticky;bottom:0;z-index:1;margin-top:auto;padding:6px 2px 2px;background:var(--wf-surface);color:var(--wf-muted);font-size:9.5px;line-height:1.5;text-align:right}',

      '.wf-work-item:focus-visible{outline:2px solid var(--wf-accent);outline-offset:2px}',
      '@media(max-width:1040px){.wf-workspace{--wf-desk-h:auto}.wf-work-card,.wf-side .wf-card{height:auto;overflow:visible}.wf-main-col{display:block}.wf-work-body{flex:none;grid-template-rows:auto}.wf-work-list{max-height:320px}.wf-work-detail{max-height:none;overflow:visible;padding-right:0}}',
      '@media(max-width:720px){.wf-work-card{padding:16px 14px 8px}.wf-issue-top{grid-template-columns:1fr;gap:12px}.wf-issue-brief{height:auto;overflow:visible}.wf-issue-top .wf-sources{height:auto;max-height:none}wf-work-body{grid-template-columns:1fr;gap:14px}.wf-brief-title-row h2{font-size:21px}.wf-work-list{flex-direction:row;max-height:none;overflow-x:auto;overflow-y:hidden;padding:6px}.wf-work-item{flex:0 0 174px;align-items:flex-start}.wf-work-detail{overflow:visible}}',
      '@media(prefers-reduced-motion:reduce){.wf-root{scroll-behavior:auto}*{animation:none!important;transition:none!important}}',
    ].join('\n')

    function WeektracePage(props) {
      const t = props.t
      const openSessionProp = props.openSession || (() => {})
      const [data, setData] = useState(props.initialData || null)
      const [selectedWeek, setSelectedWeek] = useState(null)
      const [loading, setLoading] = useState(!props.initialData)
      const [loadFailure, setLoadFailure] = useState('')
      const [busy, setBusy] = useState(false)
      const [toast, setToast] = useState(null)
      const [editingItem, setEditingItem] = useState(null)
      const [editingMeta, setEditingMeta] = useState(false)
      const [metaDraft, setMetaDraft] = useState({ headline: '', intro: '' })
      const [confirmFinal, setConfirmFinal] = useState(false)
      const [confirmRemove, setConfirmRemove] = useState(null)
      const [settingsOpen, setSettingsOpen] = useState(false)
      const [settingsDraft, setSettingsDraft] = useState({ enabled: true, dayOfWeek: 1, time: '11:00', timezone: 'Asia/Shanghai' })
      const [selectedItemId, setSelectedItemId] = useState(null)
      const [archiveOpen, setArchiveOpen] = useState(false)
      const [archiveQuery, setArchiveQuery] = useState('')
      const [archiveYear, setArchiveYear] = useState('all')
      const [archivePage, setArchivePage] = useState(1)
      const [viewVersion, setViewVersion] = useState(null)
      const [justFinalized, setJustFinalized] = useState(false)
      const [exporting, setExporting] = useState(false)
      const [exportInfo, setExportInfo] = useState(null)
      const [warningAck, setWarningAck] = useState(false)
      const [omitEvidence, setOmitEvidence] = useState(false)
      const [editorDirty, setEditorDirty] = useState(false)
      const [pendingFocus, setPendingFocus] = useState(null)
      const rootRef = useRef(null)
      const focusRef = useRef(null)
      const loadSeqRef = useRef(0)
      const coverFocusAfterLoadRef = useRef(null)

      const toastMessage = useCallback((message, tone) => {
        setToast({ id: Date.now() + Math.random(), text: message || t('errorGeneric'), tone: tone || 'ok' })
      }, [t])

      useEffect(() => {
        if (!toast) return undefined
        const timer = window.setTimeout(() => setToast(null), toast.tone === 'error' ? 5200 : 3000)
        return () => window.clearTimeout(timer)
      }, [toast])

      const load = useCallback(async (week, options) => {
        const silent = Boolean(options && options.silent)
        const requestId = ++loadSeqRef.current
        if (!silent) {
          setLoading(true)
          setLoadFailure('')
        }
        try {
          const query = week ? `?week=${encodeURIComponent(week)}` : ''
          const result = await request('/state' + query)
          if (requestId !== loadSeqRef.current) return false
          setData(result)
          setSelectedWeek(result.selectedWeek || null)
          setLoadFailure('')
          return true
        } catch (error) {
          if (requestId === loadSeqRef.current && !silent) setLoadFailure(String(error?.message || error))
          return false
        } finally {
          if (requestId === loadSeqRef.current) setLoading(false)
        }
      }, [])

      useEffect(() => { if (!props.initialData) void load(undefined) }, [load, props.initialData])
      useEffect(() => {
        const timer = window.setInterval(() => {
          if (document.visibilityState !== 'hidden') void load(selectedWeek || undefined, { silent: true })
        }, 30000)
        return () => window.clearInterval(timer)
      }, [load, selectedWeek])
      useEffect(() => {
        if (!pendingFocus) return undefined
        const timer = window.setTimeout(() => {
          const nodes = rootRef.current ? [...rootRef.current.querySelectorAll('.wf-item')] : []
          const target = nodes.find((node) => node.getAttribute('data-wf-item') === pendingFocus)
          const heading = target && target.querySelector('.wf-item-title')
          if (heading) heading.focus()
          setPendingFocus(null)
        }, 0)
        return () => window.clearTimeout(timer)
      }, [pendingFocus, data])
      useEffect(() => {
        if (!coverFocusAfterLoadRef.current || !data || data.report?.id !== coverFocusAfterLoadRef.current) return
        coverFocusAfterLoadRef.current = null
        const trigger = rootRef.current?.querySelector('.wf-cover-pos')
        if (trigger) trigger.focus()
      }, [data])
      useEffect(() => {
        const list = rootRef.current?.querySelector('.wf-work-list')
        const active = list?.querySelector('.wf-work-item.on')
        if (!list || !active) return
        const listRect = list.getBoundingClientRect()
        const itemRect = active.getBoundingClientRect()
        if (itemRect.top < listRect.top) list.scrollTop -= listRect.top - itemRect.top
        else if (itemRect.bottom > listRect.bottom) list.scrollTop += itemRect.bottom - listRect.bottom
        if (itemRect.left < listRect.left) list.scrollLeft -= listRect.left - itemRect.left
        else if (itemRect.right > listRect.right) list.scrollLeft += itemRect.right - listRect.right
      }, [data, selectedItemId])

      const acceptState = useCallback((result) => {
        if (result && result.ok) {
          loadSeqRef.current += 1
          setData(result)
          setSelectedWeek(result.selectedWeek || null)
        }
      }, [])

      const run = useCallback(async (work, message) => {
        setBusy(true)
        try {
          const result = await work()
          acceptState(result)
          if (message) toastMessage(typeof message === 'function' ? message(result) : message, 'ok')
          return result
        } catch (error) {
          toastMessage(String(error?.message || error), 'error')
          return null
        } finally {
          setBusy(false)
        }
      }, [acceptState, toastMessage])

      function confirmDiscard() {
        return !(editingItem && editorDirty) || window.confirm(t('discardChanges'))
      }
      function beginEdit(item) {
        if (editingItem === item.id) return
        if (!confirmDiscard()) return
        setSelectedItemId(item.id)
        setEditingItem(item.id)
        setEditorDirty(false)
      }
      function selectItem(item) {
        if (!item) return false
        if (editingItem === item.id) return true
        if (!confirmDiscard()) return false
        setEditingItem(null)
        setEditorDirty(false)
        setSelectedItemId(item.id)
        setToast(null)
        return true
      }
      function beginNew() {
        if (editingItem === 'new') return
        if (!confirmDiscard()) return
        setEditingItem('new')
        setEditorDirty(false)
        setToast(null)
        window.setTimeout(() => { const el = document.querySelector('.wf-editor input'); if (el) el.focus() }, 60)
      }
      function requestCancelEditor() {
        if (editorDirty && !window.confirm(t('discardChanges'))) return
        const id = editingItem && editingItem !== 'new' ? editingItem : null
        setEditingItem(null)
        setEditorDirty(false)
        if (id) setPendingFocus(id)
      }

      function chooseWeek(week, options) {
        if (!confirmDiscard()) return
        if (options && options.focusCover) coverFocusAfterLoadRef.current = week
        setViewVersion(null)
        setEditingItem(null)
        setEditorDirty(false)
        setSelectedItemId(null)
        setEditingMeta(false)
        setExportInfo(null)
        setOmitEvidence(false)
        setArchiveOpen(false)
        setSelectedWeek(week)
        void load(week)
      }

      function openSettings() {
        if (!data) return
        setSettingsDraft({
          enabled: data.schedule.enabled,
          dayOfWeek: data.schedule.dayOfWeek,
          time: data.schedule.time,
          timezone: data.schedule.timezone,
        })
        setSettingsOpen(true)
      }

      async function discover() {
        const result = await run(() => request('/discover', {}), () => t('discoverSuccess'))
        if (result) {
          setViewVersion(null)
          if (result.created === false) toastMessage(t('discoverExisting'), 'ok')
        }
      }

      async function refreshSources() {
        const result = await run(
          () => request('/refresh', { week: report.id }),
          (next) => (next && next.added > 0 ? text(t, 'refreshSuccess', { n: next.added }) : t('refreshNone')),
        )
        if (result) setExportInfo(null)
      }

      const report = data && data.report ? data.report : null
      const finals = report ? (report.finals || []) : []
      const latestFinal = finals.length ? finals[finals.length - 1] : null
      const previewFinal = viewVersion && report ? finals.find((entry) => entry.version === viewVersion) || null : null
      const draft = report ? report.draft : null
      const isLocked = Boolean(draft && draft.locked)
      const readOnly = Boolean(previewFinal) || !draft || isLocked
      const shown = previewFinal || draft
      const shownItems = shown ? (shown.items || []) : []
      const shownStats = previewFinal ? previewFinal.stats : (report ? report.stats : null)
      const reviewedCount = shownItems.filter((item) => item.reviewStatus !== 'pending').length
      const approvedCount = shownItems.filter((item) => item.reviewStatus === 'approved').length
      const editedCount = shownItems.filter((item) => item.reviewStatus === 'edited').length
      const pendingCount = shownItems.filter((item) => item.reviewStatus === 'pending').length
      const versionNumber = previewFinal ? previewFinal.version : (draft ? draft.revision : 1)
      const schedule = data ? data.schedule : null
      const pendingVisible = pendingCount
      const warningCount = report ? (report.scan?.warnings?.length ?? 0) : 0
      const rawSourceInfo = previewFinal?.scan?.sources?.length
        ? previewFinal.scan.sources
        : (report?.scan?.sources?.length
            ? report.scan.sources
            : [{ id: 'dsh', name: 'DSH', available: true, included: shownItems.filter((item) => item.origin !== 'manual').length, scanned: report?.scan?.scannedSessions ?? 0, candidates: report?.scan?.candidateSessions ?? 0, skipped: report?.scan?.skippedSubagents ?? 0, warnings: warningCount }])
      const snapshotSourceInfo = rawSourceInfo.filter((source) => source.available !== false && !source.disabled)
      const mergedSourceInfo = [...snapshotSourceInfo]
      for (const detected of (data?.detectedSources || [])) {
        if (!mergedSourceInfo.some((source) => source.id === detected.id)) {
          mergedSourceInfo.push({ id: detected.id, name: detected.name, available: true, included: 0, scanned: 0, candidates: 0, warnings: 0, detectedNow: true })
        }
      }
      const sourceInfo = mergedSourceInfo.length ? mergedSourceInfo : rawSourceInfo
      const sourceRows = [...sourceInfo].sort((a, b) => {
        const ai = SOURCE_ORDER.indexOf(a.id)
        const bi = SOURCE_ORDER.indexOf(b.id)
        return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi)
      })
      const reports = data ? (data.reports || []) : []
      const archiveYears = [...new Set(reports.map((entry) => String(entry.weekYear || String(entry.id).slice(0, 4))))].sort((a, b) => b.localeCompare(a))
      const archiveNeedle = archiveQuery.trim().toLowerCase()
      const archiveFiltered = reports.filter((entry) => {
        if (archiveYear !== 'all' && String(entry.weekYear) !== archiveYear) return false
        if (!archiveNeedle) return true
        return `${entry.headline} ${entry.rangeLabel} ${entry.id} ${(entry.sourceNames || []).join(' ')}`.toLowerCase().includes(archiveNeedle)
      })
      const archivePageSize = 8
      const archivePageCount = Math.max(1, Math.ceil(archiveFiltered.length / archivePageSize))
      const archiveSafePage = Math.min(Math.max(1, archivePage), archivePageCount)
      const archiveRows = archiveFiltered.slice((archiveSafePage - 1) * archivePageSize, archiveSafePage * archivePageSize)
      const chosenItem = shownItems.find((item) => item.id === selectedItemId) || shownItems.find((item) => item.reviewStatus === 'pending') || shownItems[0] || null
      const activeItem = editingItem && editingItem !== 'new'
        ? (shownItems.find((item) => item.id === editingItem) || chosenItem)
        : chosenItem

      useEffect(() => {
        // Switching items starts the detail pane at the top again; otherwise the
        // previous item's scroll offset cuts the new title in half.
        const detail = rootRef.current?.querySelector('.wf-work-detail')
        if (detail) detail.scrollTop = 0
      }, [activeItem?.id])

      useEffect(() => {
        if (!justFinalized) return undefined
        const timer = window.setTimeout(() => setJustFinalized(false), 2600)
        return () => window.clearTimeout(timer)
      }, [justFinalized])

      const busyOrNot = busy

      async function saveEdited(item, payload) {
        const result = await run(() => request('/item', { week: report.id, action: 'update', itemId: item.id, ...payload }), t('saveSuccess'))
        if (result) {
          setEditingItem(null)
          setEditorDirty(false)
          setSelectedItemId(item.id)
          setPendingFocus(item.id)
        }
      }

      async function saveNew(payload) {
        const result = await run(() => request('/item', { week: report.id, action: 'add', ...payload }), t('addSuccess'))
        if (result) {
          setEditingItem(null)
          setEditorDirty(false)
          const added = result.report?.draft?.items?.filter((item) => item.origin === 'manual').slice(-1)[0]
          if (added) {
            setSelectedItemId(added.id)
            setPendingFocus(added.id)
          }
        }
      }

      async function approveItem(item) {
        const result = await run(() => request('/item', { week: report.id, action: 'approve', itemId: item.id }), t('approveSuccess'))
        if (result) {
          const nextItems = result.report?.draft?.items || []
          const approvedIndex = nextItems.findIndex((entry) => entry.id === item.id)
          const after = approvedIndex >= 0 ? [...nextItems.slice(approvedIndex + 1), ...nextItems.slice(0, approvedIndex)] : nextItems
          const next = after.find((entry) => entry.reviewStatus === 'pending') || nextItems.find((entry) => entry.id === item.id)
          if (next) {
            setSelectedItemId(next.id)
            setPendingFocus(next.id)
          }
        }
      }

      async function removeItem(item) {
        const previousIndex = shownItems.findIndex((entry) => entry.id === item.id)
        const result = await run(() => request('/item', { week: report.id, action: 'remove', itemId: item.id }), t('removeSuccess'))
        if (result) {
          setConfirmRemove(null)
          setEditingItem(null)
          setEditorDirty(false)
          const remaining = result.report?.draft?.items || []
          const neighbor = remaining[Math.min(Math.max(0, previousIndex), remaining.length - 1)]
          setSelectedItemId(neighbor?.id || null)
          if (neighbor) setPendingFocus(neighbor.id)
        }
      }

      function openMeta() {
        setMetaDraft({ headline: shown.headline || '', intro: shown.intro || '' })
        setEditingMeta(true)
      }

      async function saveMeta() {
        const result = await run(() => request('/meta', { week: report.id, headline: metaDraft.headline, intro: metaDraft.intro }), t('metaSuccess'))
        if (result) setEditingMeta(false)
      }

      async function finalize() {
        if (!confirmDiscard()) {
          setConfirmFinal(false)
          setWarningAck(false)
          return
        }
        const result = await run(() => request('/finalize', { week: report.id, confirm: true, warningsAcknowledged: warningAck }), t('finalizeSuccess'))
        if (result) {
          setConfirmFinal(false)
          setWarningAck(false)
          setViewVersion(null)
          setExportInfo(null)
          setEditingItem(null)
          setEditorDirty(false)
          setSelectedItemId(null)
          setJustFinalized(true)
        }
      }

      async function reopen() {
        const result = await run(() => request('/reopen', { week: report.id }), t('reopenSuccess'))
        if (result) {
          setViewVersion(null)
          setExportInfo(null)
          setEditingItem(null)
          setEditorDirty(false)
          setSelectedItemId(null)
        }
      }

      async function saveSettings() {
        const result = await run(() => request('/schedule', { ...settingsDraft, dayOfWeek: Number(settingsDraft.dayOfWeek) }), t('scheduleSuccess'))
        if (result) setSettingsOpen(false)
      }

      async function prepareExport() {
        const version = previewFinal ? previewFinal.version : (latestFinal ? latestFinal.version : null)
        if (!version) return
        setExporting(true)
        try {
          const info = await request('/export', { week: report.id, version, omitEvidence })
          setExportInfo(info)
        } catch (error) {
          toastMessage(String(error?.message || error), 'error')
        } finally {
          setExporting(false)
        }
      }

      async function copy(textValue) {
        try {
          await navigator.clipboard.writeText(textValue)
          toastMessage(t('copied'), 'ok')
        } catch {
          toastMessage(t('copyFailed'), 'error')
        }
      }

      function openSession(id) {
        if (openSessionProp) {
          try {
            openSessionProp(id)
            return
          } catch {
            // Fall back to copying when navigation is unavailable.
          }
        }
        void copy(id)
      }

      function selectVersion(version) {
        if (!confirmDiscard()) return
        setExportInfo(null)
        setEditingItem(null)
        setEditorDirty(false)
        setSelectedItemId(null)
        if (!draft || draft.locked) {
          if (latestFinal && version === latestFinal.version) setViewVersion(null)
          else setViewVersion(version)
          return
        }
        if (latestFinal && version === latestFinal.version) setViewVersion(viewVersion === version ? null : version)
        else setViewVersion(version)
      }

      if (loading && !data) {
        return h('div', { className: 'wf-root' }, h('style', null, CSS),
          h('div', { className: 'wf-center' },
            h('div', { className: 'wf-loader', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
            h('h2', null, t('loading'))))
      }
      if (loadFailure && !data) {
        return h('div', { className: 'wf-root' }, h('style', null, CSS),
          h('div', { className: 'wf-center' },
            h(BrandMark, { size: 44 }),
            h('h2', null, t('loadError')),
            h('p', null, loadFailure),
            h('button', { type: 'button', className: 'wf-btn wf-btn-primary', onClick: () => { void load(selectedWeek || undefined) } }, t('retry'))))
      }
      if (!data) {
        return h('div', { className: 'wf-root' }, h('style', null, CSS),
          h('div', { className: 'wf-center' }, h('h2', null, t('loading'))))
      }

      const weekdays = [1, 2, 3, 4, 5, 6, 7]
      const masthead = h('header', { className: 'wf-masthead' },
        h('div', { className: 'wf-mast-left' },
          h(BrandMark, { size: 34 }),
          h('div', { className: 'wf-mast-name' }, h('strong', null, t('panel'), h('span', { style: { fontFamily: 'var(--wf-mono)', fontSize: '9px', letterSpacing: '.1em', marginLeft: '7px', color: 'var(--wf-muted)', fontWeight: 500 } }, 'WEEKTRACE')), h('span', null, t('tagline')))))

      const settingsModal = settingsOpen ? h(Modal, { title: t('settingsTitle'), onClose: () => setSettingsOpen(false), t, size: 'wide' },
        h('section', { className: 'wf-settings-section' },
          h('div', { className: 'wf-settings-section-head' },
            h('span', { className: 'wf-kicker' }, 'RHYTHM'),
            h('h4', null, t('scheduleTitle'))),
          h('p', null, t('settingsBody')),
          h('label', { className: 'wf-settings-check' },
            h('span', null, t('settingsEnabled')),
            h('input', { type: 'checkbox', className: 'wf-switch', checked: settingsDraft.enabled, onChange: (event) => setSettingsDraft({ ...settingsDraft, enabled: event.target.checked }) })),
          h('div', { className: 'wf-settings-grid' },
            h('label', { className: 'wf-field' }, h('span', null, t('settingsDay')),
              h('select', { value: settingsDraft.dayOfWeek, onChange: (event) => setSettingsDraft({ ...settingsDraft, dayOfWeek: Number(event.target.value) }) },
                weekdays.map((day) => h('option', { key: day, value: day }, t(`weekday.${day}`))))),
            h('label', { className: 'wf-field' }, h('span', null, t('settingsTime')),
              h('input', { type: 'time', value: settingsDraft.time, onChange: (event) => setSettingsDraft({ ...settingsDraft, time: event.target.value }) }))),
          h('label', { className: 'wf-field' }, h('span', null, t('settingsTimezone')),
            h('input', { type: 'text', value: settingsDraft.timezone, onChange: (event) => setSettingsDraft({ ...settingsDraft, timezone: event.target.value }), placeholder: 'Asia/Shanghai', spellCheck: false }),
            h('em', { className: 'wf-field-hint' }, t('settingsTimezoneHint'))),
          h('p', { className: 'wf-settings-next' }, schedule.enabled
            ? `${t('scheduleNext')} · ${formatWhen(schedule.nextOccurrenceAt, schedule.timezone)}`
            : t('scheduleDisabled'))),
        h('section', { className: 'wf-settings-section' },
          h('div', { className: 'wf-settings-section-head' },
            h('span', { className: 'wf-kicker' }, 'SOURCES'),
            h('h4', null, t('settingsSourcesTitle'))),
          h('p', null, t('settingsSourcesBody')),
          report
            ? h('div', { className: 'wf-settings-sources' }, sourceRows.map((source) => h('span', { key: source.id, className: 'wf-tag', 'data-source': sourceOf(source.id) }, h('i', { className: 'wf-mini-dot' }), source.name || sourceLabelOf(source.id))))
            : h('p', { className: 'wf-settings-empty' }, t('settingsSourcesNoReport')),
          sourceRows.some((source) => source.detectedNow) ? h('p', { className: 'wf-share-note' }, t('sourceNeedsRevision')) : null,
          report && !readOnly ? h('button', { type: 'button', className: 'wf-btn wf-btn-soft wf-btn-small', disabled: busyOrNot, onClick: () => { void refreshSources() } }, h(Icon, { name: 'refresh', size: 14 }), busyOrNot ? t('refreshingSources') : t('settingsRescan')) : null),
        h('div', { className: 'wf-modal-actions' },
          h('button', { type: 'button', className: 'wf-btn wf-btn-ghost', onClick: () => setSettingsOpen(false) }, t('cancel')),
          h('button', { type: 'button', className: 'wf-btn wf-btn-primary', disabled: busyOrNot, onClick: () => { void saveSettings() } }, t('settingsSave')))) : null

      const metaModal = editingMeta ? h(Modal, { title: t('metaTitle'), onClose: () => setEditingMeta(false), t, size: 'wide' },
        h('label', { className: 'wf-field' }, h('span', null, t('headlineLabel')),
          h('input', { value: metaDraft.headline, onChange: (event) => setMetaDraft({ ...metaDraft, headline: event.target.value }), maxLength: 96, autoFocus: true })),
        h('label', { className: 'wf-field' }, h('span', null, t('introLabel')),
          h('textarea', { value: metaDraft.intro, onChange: (event) => setMetaDraft({ ...metaDraft, intro: event.target.value }), rows: 5, maxLength: 600 })),
        h('div', { className: 'wf-modal-actions' },
          h('button', { type: 'button', className: 'wf-btn wf-btn-ghost', onClick: () => setEditingMeta(false) }, t('cancel')),
          h('button', { type: 'button', className: 'wf-btn wf-btn-primary', disabled: busyOrNot, onClick: () => { void saveMeta() } }, t('saveMeta')))) : null

      const closeFinalize = () => { setConfirmFinal(false); setWarningAck(false) }
      const finalizeModal = confirmFinal ? h(Modal, { title: t('finalizeTitle'), onClose: closeFinalize, t },
        h('div', { className: 'wf-modal-final-meta' }, h('span', { className: 'wf-tag strong' }, `${draft.revision > 1 ? t('revisedDraft') : t('draftLabel')} · v${draft.revision}`), h('span', { className: 'wf-tag' }, `${shownItems.length} ${t('itemsTitle')}`)),
        h('p', null, text(t, 'finalizeBody', { n: draft.revision })),
        h('p', null, text(t, 'finalizeSummary', { r: reviewedCount, n: shownItems.length })),
        warningCount > 0 ? h('div', { className: 'wf-modal-warning' },
          h('p', null, text(t, 'warningsFinalize', { n: warningCount })),
          h('label', { className: 'wf-check' },
            h('input', { type: 'checkbox', checked: warningAck, onChange: (event) => setWarningAck(event.target.checked) }),
            h('span', null, t('warningsAck')))) : null,
        h('div', { className: 'wf-modal-actions' },
          h('button', { type: 'button', className: 'wf-btn wf-btn-ghost', onClick: closeFinalize }, t('cancel')),
          h('button', { type: 'button', className: 'wf-btn wf-btn-primary', disabled: busyOrNot || pendingVisible > 0 || (warningCount > 0 && !warningAck), onClick: () => { void finalize() } }, busyOrNot ? t('finalizing') : t('finalizeConfirm')))) : null

      const removeModal = confirmRemove ? h(Modal, { title: t('deleteConfirmTitle'), onClose: () => setConfirmRemove(null), t },
        h('p', null, t('deleteConfirmBody')),
        h('div', { className: 'wf-modal-actions' },
          h('button', { type: 'button', className: 'wf-btn wf-btn-ghost', onClick: () => setConfirmRemove(null) }, t('cancel')),
          h('button', { type: 'button', className: 'wf-btn wf-btn-primary', disabled: busyOrNot, onClick: () => { void removeItem(confirmRemove) } }, t('confirmRemove')))) : null

      const toastNode = toast ? h('div', { className: `wf-toast${toast.tone === 'error' ? ' error' : ''}`, role: toast.tone === 'error' ? 'alert' : 'status' }, h(Icon, { name: toast.tone === 'error' ? 'close' : 'check', size: 14 }), h('span', null, toast.text)) : null

      const miniDots = (bySource) => {
        const ids = Object.keys(bySource || {})
        if (!ids.length) return null
        return h('span', { className: 'wf-mini-dots' }, ids.map((id) => h('i', { key: id, className: 'wf-mini-dot', 'data-source': sourceOf(id), title: `${sourceLabelOf(id)} · ${bySource[id]}` })))
      }

      const archiveModal = archiveOpen ? h(Modal, { title: t('archiveTitle'), onClose: () => setArchiveOpen(false), t, size: 'archive' },
        h('div', { className: 'wf-archive-controls' },
          h('input', { type: 'search', value: archiveQuery, onChange: (event) => { setArchiveQuery(event.target.value); setArchivePage(1) }, placeholder: t('archiveSearch'), 'aria-label': t('archiveSearch'), autoFocus: true }),
          archiveYears.length > 1 ? h('select', { value: archiveYear, onChange: (event) => { setArchiveYear(event.target.value); setArchivePage(1) }, 'aria-label': t('archiveAllYears') },
            h('option', { value: 'all' }, t('archiveAllYears')),
            archiveYears.map((year) => h('option', { key: year, value: year }, year))) : null,
          h('span', { className: 'wf-archive-count' }, text(t, 'archiveCount', { n: archiveFiltered.length }))),
        h('div', { className: 'wf-archive-list' }, archiveRows.length
          ? archiveRows.map((entry) => h('button', { key: entry.id, type: 'button', className: 'wf-archive-row' + (report && entry.id === report.id ? ' on' : ''), onClick: () => chooseWeek(entry.id, { focusCover: true }) },
            h('span', { className: 'wf-archive-row-no' }, String(entry.weekNumber).padStart(2, '0')),
            h('span', { className: 'wf-archive-row-main' },
              h('span', { className: 'wf-archive-row-meta' }, `${entry.weekYear} · ${entry.rangeLabel} · ${entry.status === 'final' ? t('finalized') : (entry.revision > 1 ? t('revisedDraft') : t('draftLabel'))}`),
              h('strong', null, entry.headline)),
            h('span', { className: 'wf-archive-row-side' }, h('span', null, text(t, 'itemsCount', { n: entry.itemCount })), miniDots(entry.bySource))))
          : h('p', { className: 'wf-archive-empty' }, t('archiveEmpty'))),
        archiveFiltered.length > archivePageSize ? h('div', { className: 'wf-archive-pager' },
          h('button', { type: 'button', className: 'wf-btn wf-btn-ghost wf-btn-small', disabled: archiveSafePage <= 1, onClick: () => setArchivePage(archiveSafePage - 1) }, h(Icon, { name: 'back', size: 13 }), t('archivePrev')),
          h('span', { className: 'wf-archive-page' }, text(t, 'archivePage', { page: archiveSafePage, pages: archivePageCount })),
          h('button', { type: 'button', className: 'wf-btn wf-btn-ghost wf-btn-small', disabled: archiveSafePage >= archivePageCount, onClick: () => setArchivePage(archiveSafePage + 1) }, t('archiveNext'), h(Icon, { name: 'arrow', size: 13 }))) : null) : null

      if (!report) {
        return h('div', { className: 'wf-root' }, h('style', null, CSS),
          h('div', { className: 'wf-page' },
            masthead,
            data.scheduler.lastError ? h('div', { className: 'wf-alert' }, h(Icon, { name: 'calendar', size: 16 }), h('div', null, h('b', null, t('schedulerError')), ' ', h('span', null, data.scheduler.lastError, ' ', t('schedulerRetry')))) : null,
            h('section', { className: 'wf-empty-hero' },
              h('span', { className: 'wf-kicker' }, 'WEEKTRACE / WEEKLY WORK JOURNAL'),
              h('h1', null, t('emptyTitle')),
              h('p', null, t('emptyBody')),
              h('button', { type: 'button', className: 'wf-btn wf-btn-primary', disabled: busyOrNot, onClick: () => { void discover() } }, busyOrNot ? t('discovering') : h(React.Fragment, null, h(Icon, { name: 'spark', size: 15 }), t('discover'))),
              h('div', { className: 'wf-empty-hint' }, t('emptyHint')),
              h('div', { className: 'wf-empty-schedule-note' }, `${schedule.enabled ? `${t('autoLine')} · ${t(`weekday.${schedule.dayOfWeek}`)} ${schedule.time} · ${schedule.timezone}` : t('scheduleDisabled')} · ${t('settingsEntryHint')}`),
              h('button', { type: 'button', className: 'wf-btn wf-btn-ghost wf-btn-small', style: { position: 'relative', zIndex: 1, marginTop: '12px' }, onClick: openSettings }, h(Icon, { name: 'settings', size: 14 }), t('settingsButton')))),
          settingsModal, archiveModal, toastNode)
      }

      const sealed = isLocked || Boolean(previewFinal)
      const displayVersion = previewFinal ? previewFinal.version : versionNumber
      const displayedFinalAt = previewFinal ? previewFinal.finalizedAt : (isLocked && latestFinal ? latestFinal.finalizedAt : null)
      const shareVersion = previewFinal ? previewFinal.version : (latestFinal ? latestFinal.version : null)
      const preparedForCurrent = exportInfo && shareVersion && exportInfo.version === shareVersion && exportInfo.omitEvidence === omitEvidence
      const showArchivedNote = Boolean(previewFinal)

      const sourcesStrip = h('section', { className: 'wf-sources', 'aria-label': t('sourcesTitle') },
        h('div', { className: 'wf-sources-head' },
          h('span', { className: 'wf-kicker' }, 'SOURCE RADAR / ', t('sourcesTitle')),
          h('span', { className: 'wf-kicker' }, text(t, 'sourcesScanned', { n: sourceRows.length }))),
        h('div', { className: 'wf-source-list' }, sourceRows.map((source) => {
          const available = source.available !== false
          const status = `${text(t, 'sourceItems', { n: source.included || 0 })} · ${text(t, 'sourceScanned', { n: source.scanned || 0 })}`
          const sourceTitle = source.detectedNow ? t('sourceNewlyDetected') : (source.reason || undefined)
          return h('div', { key: source.id, className: 'wf-source-card' + (available ? '' : ' is-off') + (source.detectedNow ? ' is-new' : ''), 'data-source': sourceOf(source.id), title: sourceTitle },
            h('span', { className: 'wf-source-swatch' }, SOURCE_INITIALS[source.id] || '•'),
            h('div', null, h('b', null, source.name || sourceLabelOf(source.id)), h('span', null, status)))
        })))

      const pickWorkItem = (item) => {
        if (!selectItem(item)) return
        window.setTimeout(() => focusRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }), 0)
      }
      const workList = shownItems.length ? h('nav', { className: 'wf-work-list', 'aria-label': t('itemsTitle') },
        shownItems.map((item, index) => {
          const selected = Boolean(activeItem && activeItem.id === item.id)
          const review = ['pending', 'approved', 'edited'].includes(item.reviewStatus) ? item.reviewStatus : 'pending'
          const isManual = item.origin === 'manual'
          const source = isManual ? null : sourceOf(item.source || item.evidence?.sessions?.[0]?.source)
          return h('button', { key: item.id, type: 'button', className: 'wf-work-item' + (selected ? ' on' : ''), 'aria-current': selected ? 'true' : undefined, onClick: () => pickWorkItem(item), title: item.title },
            h('span', { className: 'wf-work-item-no' }, String(index + 1).padStart(2, '0')),
            h('span', { className: 'wf-work-item-body' },
              h('strong', { className: 'wf-work-item-title' }, item.title),
              h('span', { className: 'wf-work-item-meta' },
                source ? h('i', { className: 'wf-mini-dot', 'data-source': source }) : null,
                isManual ? t('manual') : sourceLabelOf(source),
                ' · ',
                t(`review.${review}`))),
            h('span', { className: 'wf-work-item-state review-' + review, 'aria-hidden': 'true' }))
        })) : h('div', { className: 'wf-empty-list' }, h('p', null, t('itemEmptyTitle')))
      const workSide = h('div', { className: 'wf-work-side' },
        workList,
        !readOnly ? h('button', { type: 'button', className: 'wf-btn wf-btn-soft wf-work-add', disabled: busyOrNot || editingItem === 'new', onClick: beginNew }, h(Icon, { name: 'plus', size: 14 }), t('addItem')) : null)

      let focusBody
      if (editingItem === 'new' && !readOnly) {
        focusBody = h(ItemEditor, { key: 'new', t, isNew: true, busy: busyOrNot, onSave: saveNew, onCancel: requestCancelEditor, onDirtyChange: setEditorDirty })
      } else if (activeItem && editingItem === activeItem.id && !readOnly) {
        focusBody = h(ItemEditor, { key: activeItem.id, t, initial: activeItem, busy: busyOrNot, onSave: (payload) => { void saveEdited(activeItem, payload) }, onCancel: requestCancelEditor, onRemove: () => setConfirmRemove(activeItem), onDirtyChange: setEditorDirty })
      } else if (activeItem) {
        focusBody = h(ItemCard, { key: activeItem.id, item: activeItem, index: shownItems.indexOf(activeItem), t, busy: busyOrNot, readOnly, timeZone: report.timezone, onApprove: (entry) => { void approveItem(entry) }, onEdit: beginEdit, onOpenSession: openSession, onCopy: (idValue) => { void copy(idValue) } })
      } else {
        focusBody = h('div', { className: 'wf-empty-items' }, h('b', null, t('itemEmptyTitle')), h('p', null, t('itemEmptyBody')))
      }

      const issueIndex = reports.findIndex((entry) => entry.id === report.id)
      const olderIssue = issueIndex >= 0 && issueIndex + 1 < reports.length ? reports[issueIndex + 1] : null
      const newerIssue = issueIndex > 0 ? reports[issueIndex - 1] : null
      const calendar = h(Cover, {
        key: `${report.id}:${displayVersion}`, compact: true, report, version: `v${displayVersion}`, sealed, justFinalized, stats: shownStats || {},
        onOlder: olderIssue ? () => chooseWeek(olderIssue.id, { focusCover: true }) : undefined,
        onNewer: newerIssue ? () => chooseWeek(newerIssue.id, { focusCover: true }) : undefined,
        onAll: () => { setArchiveQuery(''); setArchiveYear('all'); setArchivePage(1); setArchiveOpen(true) },
        hasOlder: Boolean(olderIssue), hasNewer: Boolean(newerIssue), position: issueIndex + 1, total: reports.length, t,
      })

      const workCard = h('section', { className: 'wf-work-card', 'aria-label': t('itemsTitle') },
        h('div', { className: 'wf-issue-top' },
          h('div', { className: 'wf-issue-calendar' }, calendar),
          h('div', { className: 'wf-issue-brief' },
            h('div', { className: 'wf-work-topline' },
              h('span', { className: 'wf-kicker' }, t('itemsKicker')),
              h('span', { className: 'wf-work-vol' }, `VOL. ${report.weekYear} · ${report.rangeLabel} · ${previewFinal ? `ARCHIVE v${previewFinal.version}` : (isLocked ? `FINAL v${versionNumber}` : `${draft.revision > 1 ? t('revisedDraft') : t('draftLabel')} v${versionNumber}`)}`)),
            h('div', { className: 'wf-brief-title-row' }, h('h2', null, t('itemsTitle'))),
            h('div', { className: 'wf-items-sub' },
              h('span', { className: 'wf-tag strong' }, h(Icon, { name: 'spark', size: 12 }), `${previewFinal ? t('activeFinal') : (isLocked ? t('activeFinal') : t('draftLabel'))}`),
              h('span', null, text(t, 'itemsCount', { n: shownItems.length })),
              h('span', null, '·'),
              h('span', null, previewFinal ? t('viewingArchive').replace('{n}', previewFinal.version) : itemSummary(t, shownItems, reviewedCount)),
              h('span', null, '·'),
              h('span', null, isLocked || previewFinal ? `${t('finalizedAt')} ${formatWhen(displayedFinalAt, report.timezone)}` : t('notFinalizedYet'))),
            h('div', { className: 'wf-work-facts' },
              [['items', 'itemCount'], ['turns', 'turns'], ['tools', 'toolCalls'], ['days', 'activeDays']].map(([label, key]) => h('span', { key, className: 'wf-work-fact' },
                h('b', null, new Intl.NumberFormat('en-US').format(Number(shownStats?.[key] ?? 0))),
                h('em', null, t(`metric.${label}`))))),
            sourcesStrip)),
        h('div', { className: 'wf-work-body' },
          workSide,
          h('section', { className: 'wf-work-detail', 'aria-live': 'polite' },
            h('div', { className: 'wf-focus', ref: focusRef }, focusBody),
            h('div', { className: 'wf-detail-privacy' }, h(Icon, { name: 'lock', size: 12 }), h('span', null, t('dataNote'))))))

      const workspace = h('div', { className: 'wf-workspace' },
        h('div', { className: 'wf-main-col' },
          showArchivedNote ? h('div', { className: 'wf-preview-note' },
            h('span', null, h(Icon, { name: 'lock', size: 14, style: { display: 'inline-block', verticalAlign: '-2px', marginRight: '5px' } }), text(t, 'viewingArchive', { n: previewFinal.version })),
            h('button', { type: 'button', className: 'wf-btn wf-btn-ghost wf-btn-small', onClick: () => { setViewVersion(null); setExportInfo(null) } }, h(Icon, { name: 'back', size: 14 }), t('backCurrent'))) : null,
          warningCount > 0 ? h('div', { className: 'wf-alert wf-scan-warning', role: 'status' },
            h(Icon, { name: 'calendar', size: 16 }),
            h('div', null,
              h('b', null, text(t, 'warningsTitle', { n: warningCount })),
              h('span', null, ' ', t('warningsHint')),
              h('details', { className: 'wf-warning-details' },
                h('summary', null, t('evidence')),
                h('ul', null, report.scan.warnings.map((warning, index) => h('li', { key: `${warning.sessionId || 'warning'}-${index}` }, h('code', null, `${sourceLabelOf(warning.source)} · ${warning.sessionId || 'session'}`), ' — ', warning.message)))))) : null,
          workCard),
        h('aside', { className: 'wf-side' },
          h('div', { className: 'wf-card' },
            h('div', { className: 'wf-desk-top' },
              h('div', null, h('span', { className: 'wf-kicker' }, t('deskKicker')), h('h3', null, t('reviewDesk'))),
              h('div', { className: 'wf-desk-tools' },
                h(Ring, { reviewed: reviewedCount, total: shownItems.length }),
                h('button', { type: 'button', className: 'wf-icon-btn wf-desk-settings', onClick: openSettings, 'aria-label': t('settingsButton'), title: t('settings') }, h(Icon, { name: 'settings', size: 17 })))),
            h('p', { className: 'wf-desk-copy' }, previewFinal ? t('previewHint') : (isLocked ? h(React.Fragment, null, h('strong', null, t('finalized')), ' · ', `${latestFinal ? `v${latestFinal.version}` : ''}`, ' · ', text(t, 'finalizeSummary', { r: reviewedCount, n: shownItems.length })) : (pendingCount > 0 ? text(t, 'finalizePending', { n: pendingCount }) : t('readyToFinalize')))),
            h('div', { className: 'wf-tally' },
              h('span', null, t('reviewed'), h('b', null, approvedCount)),
              h('span', null, t('edited'), h('b', null, editedCount)),
              h('span', null, t('pending'), h('b', null, pendingCount))),
            !previewFinal ? h('div', { className: 'wf-desk-actions' },
              h('button', { type: 'button', className: 'wf-btn wf-btn-ghost wf-btn-small', disabled: busyOrNot || readOnly, onClick: openMeta }, h(Icon, { name: 'edit', size: 14 }), t('editIntro')),
              !isLocked ? h('button', { type: 'button', className: 'wf-btn wf-btn-primary wf-btn-wide', disabled: busyOrNot || pendingVisible > 0, onClick: () => { setWarningAck(false); setConfirmFinal(true) } }, busyOrNot ? t('finalizing') : h(React.Fragment, null, h(Icon, { name: 'spark', size: 14 }), t('finalize'))) : h('button', { type: 'button', className: 'wf-btn wf-btn-soft wf-btn-wide', disabled: busyOrNot, onClick: () => { void reopen() } }, h(Icon, { name: 'refresh', size: 14 }), t('reopen')),
              isLocked && latestFinal ? h('div', { className: 'wf-final-date' }, `${t('finalizedAt')} · ${formatWhen(latestFinal.finalizedAt, report.timezone)}`) : null) : h('button', { type: 'button', className: 'wf-btn wf-btn-soft wf-btn-wide', onClick: () => { setViewVersion(null); setExportInfo(null) } }, h(Icon, { name: 'back', size: 14 }), t('backCurrent')),
            isLocked || previewFinal ? h('div', { className: 'wf-export-box' },
              h('span', { className: 'wf-kicker' }, 'SHARE'),
              h('p', { style: { marginTop: '5px' } }, t('shareHint')),
              h('p', { className: 'wf-share-privacy' }, t('sharePrivacy')),
              h('label', { className: 'wf-check wf-share-option' },
                h('input', { type: 'checkbox', checked: omitEvidence, onChange: (event) => { setOmitEvidence(event.target.checked); setExportInfo(null) } }),
                h('span', null, t('shareConciseShort'))),
              omitEvidence ? h('p', { className: 'wf-share-note' }, t('shareConcise')) : null,
              !preparedForCurrent ? h('button', { type: 'button', className: 'wf-btn wf-btn-soft wf-btn-wide', disabled: exporting, onClick: () => { void prepareExport() } }, exporting ? t('preparing') : h(React.Fragment, null, h(Icon, { name: 'open', size: 14 }), t('prepareShare'))) : h('div', { className: 'wf-export-links' },
                h('a', { className: 'wf-btn wf-btn-soft wf-btn-small', href: exportInfo.url, target: '_blank', rel: 'noreferrer' }, h(Icon, { name: 'open', size: 14 }), t('openShare')),
                h('a', { className: 'wf-btn wf-btn-ghost wf-btn-small', href: exportInfo.downloadUrl, download: exportInfo.fileName }, h(Icon, { name: 'arrow', size: 14 }), t('downloadShare')))) : null,
            finals.length > 0 ? h('div', { className: 'wf-version-row' },
              h('span', null, t('versions')),
              finals.map((entry) => {
                const current = previewFinal ? previewFinal.version === entry.version : (!draft.locked ? false : (latestFinal && latestFinal.version === entry.version))
                return h('button', { key: entry.version, type: 'button', className: 'wf-version' + (current ? ' on' : ''), onClick: () => selectVersion(entry.version) }, `v${entry.version}`)
              })) : null,
            h('div', { className: 'wf-auto-line' },
              h(Icon, { name: 'clock', size: 13 }),
              h('span', null, schedule.enabled ? `${t('autoLine')} · ${t(`weekday.${schedule.dayOfWeek}`)} ${schedule.time} · ${formatWhen(schedule.nextOccurrenceAt, schedule.timezone)}` : t('scheduleDisabled'))))))

      return h('div', { className: 'wf-root' + (justFinalized ? ' wf-celebrate' : ''), 'data-weektrace': true, ref: rootRef },
        h('style', null, CSS),
        h('div', { className: 'wf-page' },
          masthead,
          data.scheduler.lastError ? h('div', { className: 'wf-alert' }, h(Icon, { name: 'calendar', size: 16 }), h('div', null, h('b', null, t('schedulerError')), ' ', h('span', null, data.scheduler.lastError, ' ', t('schedulerRetry')))) : null,
          loadFailure ? h('div', { className: 'wf-alert', role: 'alert' },
            h(Icon, { name: 'refresh', size: 16 }),
            h('div', null, h('b', null, t('loadError')), ' ', h('span', null, loadFailure)),
            h('button', { type: 'button', className: 'wf-btn wf-btn-ghost wf-btn-small', style: { marginLeft: 'auto' }, onClick: () => { void load(selectedWeek || undefined) } }, t('retry'))) : null,
          workspace),
        settingsModal, archiveModal, metaModal, finalizeModal, removeModal, toastNode)
    }

    function itemSummary(t, items, reviewedCount) {
      return `${t('reviewProgress')} ${reviewedCount} / ${items.length}`
    }

    // Removing the old bundle left its already-loaded client entry in the live
    // slot ledger. Drop that stale Weekfold entry on the new module's apply so
    // the sidebar does not need a full page reload. Guarded because this is
    // an older in-memory registration, not part of the public Slot contract.
    function clearLegacySlotEntries(ctx) {
      try {
        const core = ctx.slots?._core
        const records = core?.records
        if (!records || typeof records.entries !== 'function' || typeof core.markDirty !== 'function') return
        for (const [slotName, record] of records) {
          if (!Array.isArray(record?.entries)) continue
          const stale = record.entries.filter((entry) => {
            const id = entry?.options?.id ?? entry?.options?.key
            return id === 'weekfold' || String(entry?.module || '').includes('dsh-weekfold')
          })
          if (!stale.length) continue
          record.entries = record.entries.filter((entry) => !stale.includes(entry))
          core.markDirty(slotName, record)
        }
      } catch {
        // A future Slot implementation may hide its ledger; normal registration still runs.
      }
    }

    return {
      inject: ['slots', 'locale', 'uiWorkspace'],
      apply(ctx) {
        clearLegacySlotEntries(ctx)
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'weektrace.locale')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'weektrace',
          label: () => t('panel'),
          order: 21,
        }, WeektraceIcon))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'weektrace',
          locale: NS,
          inject: () => ({
            t,
            openSession: (id) => {
              if (ctx.uiWorkspace && typeof ctx.uiWorkspace.openSession === 'function') ctx.uiWorkspace.openSession(id)
            },
          }),
        }, WeektracePage))
      },
    }
  },
})
