import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

export const TZ = 'Asia/Shanghai'
export const PRIOR_MONDAY = '2026-12-14'
export const NOW_AFTER_TRIGGER = Date.parse('2026-12-21T18:39:00+08:00')

export async function tempDir() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'weektrace-test-'))
  return {
    dir,
    cleanup: async () => { await rm(dir, { recursive: true, force: true }) },
  }
}

export function event(type, time, data = {}, seq = 0) {
  return { type, time, data, seq }
}

export function rootSession({
  id = 'session-root-1',
  cwd = '/Users/demo/projects/atlas',
  anchor = Date.parse('2026-12-17T10:00:00+08:00'),
  title = '给 Atlas 添上每周归档',
  toolName = 'bash',
  finalText = '已提交并推送到 GitHub：\n\n- 提交：abc123 release v1.4.0\n- 分支：main → origin/main',
  wrapUpText = '## 目标已完成\n\n这周的整理功能已经交付。\n\n### 核心成果\n\n- **新增功能**：批量归档与历史版本，覆盖 12 个场景\n- **独立平台库**：零依赖，支持 15 个平台规范\n- **仍需你确认**：下个版本的视觉细节\n- 回归测试 61 项断言全部通过',
} = {}) {
  const hour = 3_600_000
  const events = [
    event('session/title', anchor, { title, source: { kind: 'user' } }, 1),
    event('turn/start', anchor + 1_000, { turn: 1 }, 2),
    event('user/message', anchor + 2_000, { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '把每周工作整理成可以审核的周报。' }] }, 3),
    event('tool/call', anchor + 3_000, { turn: 1, step: 1, callId: 'c1', name: toolName, arguments: '{"command":"pnpm test"}' }, 4),
    event('tool/call', anchor + 4_000, { turn: 1, step: 1, callId: 'c2', name: 'write', arguments: JSON.stringify({ file_path: `${cwd}/src/report.js` }) }, 5),
    event('tool/call', anchor + 5_000, { turn: 1, step: 1, callId: 'c3', name: 'apply_patch', arguments: JSON.stringify({ input: `*** Begin Patch\n*** Update File: ${cwd}/README.md\n@@\n-old\n+new\n*** End Patch` }) }, 6),
    event('tool/result', anchor + 6_000, { turn: 1, step: 1, message: { role: 'tool', toolCallId: 'c1', content: [] }, error: { name: 'ToolError', code: 'E_TEST' } }, 7),
    event('tool/result', anchor + 7_000, { turn: 1, step: 1, message: { role: 'tool', toolCallId: 'c2', content: [] } }, 8),
    event('assistant/message', anchor + 20 * 60_000, {
      turn: 1,
      step: 2,
      message: {
        role: 'assistant',
        content: [{
          type: 'text',
          text: wrapUpText,
        }],
      },
    }, 9),
    event('turn/end', anchor + 21 * 60_000, { turn: 1, reason: { kind: 'completed' } }, 10),
    event('turn/start', anchor + 2 * hour, { turn: 2 }, 11),
    event('user/message', anchor + 2 * hour + 1_000, { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '继续，推送到远端。' }] }, 12),
    event('tool/call', anchor + 2 * hour + 2_000, { turn: 2, step: 1, callId: 'c4', name: 'bash', arguments: '{"command":"git push"}' }, 13),
    event('assistant/message', anchor + 2 * hour + 3_000, {
      turn: 2,
      step: 1,
      message: { role: 'assistant', content: [{ type: 'text', text: finalText }] },
    }, 14),
    event('turn/end', anchor + 2 * hour + 4_000, { turn: 2, reason: { kind: 'completed' } }, 15),
  ]
  const header = {
    version: 4,
    id,
    createdAt: anchor - 86_400_000,
    cwd,
    isSeeded: false,
  }
  return { header, events }
}

export function subagentSession({ id = 'session-child-1', parent = 'session-root-1', anchor = Date.parse('2026-12-17T11:00:00+08:00') } = {}) {
  return {
    header: { version: 4, id, createdAt: anchor, cwd: '/Users/demo/projects/atlas', isSeeded: false, origin: 'subagent', parentSession: parent },
    events: [
      event('tool/call', anchor + 1_000, { turn: 1, step: 1, callId: 'sc1', name: 'web_search', arguments: '{}' }, 1),
      event('turn/end', anchor + 2_000, { turn: 1, reason: { kind: 'completed' } }, 2),
    ],
  }
}

export function chatOnlySession({ id = 'session-chat-1', anchor = Date.parse('2026-12-18T10:00:00+08:00') } = {}) {
  return {
    header: { version: 4, id, createdAt: anchor, cwd: '/Users/demo/notes', isSeeded: false },
    events: [
      event('user/message', anchor + 1_000, { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '只聊聊天。' }] }, 1),
      event('assistant/message', anchor + 2_000, { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '好呀。' }] } }, 2),
    ],
  }
}

export function fakeQuery(sessions) {
  return {
    sessions,
    async listSessions() {
      return sessions.map(({ header }) => ({ header, live: false, persisted: true }))
    },
    async listEvents(id) {
      const found = sessions.find((session) => session.header.id === id)
      if (!found) throw new Error('missing session')
      return found.events
    },
    async readSession(id) {
      const found = sessions.find((session) => session.header.id === id)
      if (!found) throw new Error('missing session')
      return { session: found.header, events: found.events, inheritedEventCount: 0 }
    },
  }
}
