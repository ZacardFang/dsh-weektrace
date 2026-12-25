import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { assertWeekStart } from '../src/time.js'
import { discoverAllSources } from '../src/sources/index.js'
import { discoverOpenCode } from '../src/sources/opencode.js'
import { discoverCodex } from '../src/sources/codex.js'
import { discoverAntigravity } from '../src/sources/antigravity.js'
import { discoverClaudeCode } from '../src/sources/claude-code.js'
import { discoverPi } from '../src/sources/pi.js'
import { discoverWorkBuddy } from '../src/sources/workbuddy.js'
import { detectSourceIds } from '../src/sources/index.js'
import { WeektraceStore } from '../src/store.js'
import { fakeQuery, rootSession, tempDir, NOW_AFTER_TRIGGER, PRIOR_MONDAY, TZ } from './helpers.mjs'

const WEEK_START = PRIOR_MONDAY
const BOUNDS = assertWeekStart(WEEK_START, TZ)
const NOW = NOW_AFTER_TRIGGER
const AT = (iso) => Date.parse(iso)

async function writeJsonLines(file, rows) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, rows.map((row) => JSON.stringify(row)).join('\n') + '\n', 'utf8')
}

async function codexFixture(home) {
  const dir = path.join(home, '.codex', 'sessions', '2026', '12', '17')
  const meta = {
    timestamp: '2026-12-17T02:00:00Z', ordinal: 0, type: 'session_meta',
    payload: { id: 'thread-codex-1', session_id: 'thread-codex-1', timestamp: '2026-12-17T02:00:00Z', cwd: '/Users/demo/codexproj', source: 'vscode', thread_source: 'user', originator: 'Codex Desktop', cli_version: '0.1.0' },
  }
  const rows = [
    meta,
    { timestamp: '2026-12-17T02:00:01Z', ordinal: 1, type: 'event_msg', payload: { type: 'task_started', turn_id: 'turn-codex-1', started_at: 1790000000 } },
    { timestamp: '2026-12-17T02:00:02Z', ordinal: 2, type: 'response_item', payload: { type: 'message', id: 'user-codex-1', role: 'user', content: [{ type: 'input_text', text: '# Files mentioned\n\n## My request:\n实现 Codex 本地导出并修复测试' }] } },
    { timestamp: '2026-12-17T02:00:03Z', ordinal: 3, type: 'response_item', payload: { type: 'custom_tool_call', call_id: 'call-codex-1', name: 'apply_patch', input: '*** Begin Patch\n*** Update File: /Users/demo/codexproj/src/codex-export.js\n@@\n-old\n+new\n*** End Patch' } },
    { timestamp: '2026-12-17T02:00:04Z', ordinal: 4, type: 'response_item', payload: { type: 'custom_tool_call_output', call_id: 'call-codex-1', output: [{ type: 'input_text', text: 'ok' }] } },
    { timestamp: '2026-12-17T02:00:05Z', ordinal: 5, type: 'response_item', payload: { type: 'message', id: 'assistant-codex-1', role: 'assistant', phase: 'final_answer', content: [{ type: 'output_text', text: '## 目标已完成\n\n- 新增 Codex 本地导出，覆盖 3 类会话\n- 修复历史读取问题\n\n已提交并推送到 GitHub。' }] } },
    { timestamp: '2026-12-17T02:00:06Z', ordinal: 6, type: 'event_msg', payload: { type: 'task_complete', turn_id: 'turn-codex-1', last_agent_message: '已提交并推送到 GitHub。' } },
  ]
  await writeJsonLines(path.join(dir, 'rollout-2026-12-17T10-00-00-thread-codex-1.jsonl'), rows)
  // A resumed root thread writes another rollout with repeated ids. It must fold, not duplicate.
  await writeJsonLines(path.join(dir, 'rollout-2026-12-17T10-05-00-thread-codex-1-again.jsonl'), [meta, rows[3], rows[4], rows[5]])
  const childMeta = { ...meta, payload: { ...meta.payload, id: 'thread-codex-child', session_id: 'thread-codex-1', thread_source: 'subagent', source: { subagent: { thread_spawn: { parent_thread_id: 'thread-codex-1', depth: 1 } } } } }
  await writeJsonLines(path.join(dir, 'rollout-2026-12-17T10-06-00-thread-codex-child.jsonl'), [
    childMeta,
    { timestamp: '2026-12-17T02:06:01Z', ordinal: 1, type: 'response_item', payload: { type: 'custom_tool_call', call_id: 'child-call', name: 'exec', input: 'child work' } },
  ])
  await fs.writeFile(path.join(home, '.codex', 'session_index.jsonl'), JSON.stringify({ id: 'thread-codex-1', thread_name: 'Codex 多来源导出修复', updated_at: '2026-12-17T02:00:06Z' }) + '\n', 'utf8')
}

async function opencodeFixture(home) {
  const dbPath = path.join(home, '.local', 'share', 'opencode', 'opencode.db')
  await fs.mkdir(path.dirname(dbPath), { recursive: true })
  const db = new DatabaseSync(dbPath)
  db.exec(`
    create table session_v2(id text primary key, parent_id text, title text, directory text, agent text, time_created integer, time_updated integer, time_archived integer);
    create table session_message(id text primary key, session_id text, type text, seq integer, time_created integer, time_updated integer, data text);
    create table session_part(message_id text, session_id text, ordinal integer, type text, call_id text, time_created integer, time_updated integer, data text);
  `)
  const session = db.prepare('insert into session_v2 values (?,?,?,?,?,?,?,?)')
  session.run('ses_root', null, '重构多来源发现', '/Users/demo/ocproj', 'build', BOUNDS.startMs - 100000, BOUNDS.startMs + 3600000, null)
  session.run('ses_child', 'ses_root', '子任务探索', '/Users/demo/ocproj', 'explore', BOUNDS.startMs, BOUNDS.startMs + 1000, null)
  session.run('ses_chat', null, '只聊天', '/Users/demo/ocproj', 'build', BOUNDS.startMs, BOUNDS.startMs + 1000, null)
  const message = db.prepare('insert into session_message values (?,?,?,?,?,?,?)')
  message.run('m_user', 'ses_root', 'user', 1, BOUNDS.startMs + 1000, BOUNDS.startMs + 1000, JSON.stringify({ text: '重构 OpenCode 会话发现', time: { created: BOUNDS.startMs + 1000 } }))
  message.run('m_assist', 'ses_root', 'assistant', 2, BOUNDS.startMs + 2000, BOUNDS.startMs + 9000, JSON.stringify({ finish: 'stop', content: [] }))
  message.run('m_chat', 'ses_chat', 'user', 1, BOUNDS.startMs + 1000, BOUNDS.startMs + 1000, JSON.stringify({ text: '你好' }))
  const part = db.prepare('insert into session_part values (?,?,?,?,?,?,?,?)')
  part.run('m_assist', 'ses_root', 0, 'tool', 'call_oc_1', BOUNDS.startMs + 3000, BOUNDS.startMs + 3000, JSON.stringify({ name: 'patch', state: { status: 'completed', input: { patchText: '*** Begin Patch\n*** Update File: src/opencode-export.js\n@@\n*** End Patch' } } }))
  part.run('m_assist', 'ses_root', 1, 'tool', 'call_oc_2', BOUNDS.startMs + 4000, BOUNDS.startMs + 4000, JSON.stringify({ name: 'shell', state: { status: 'error', input: { command: 'pnpm test' } } }))
  part.run('m_assist', 'ses_root', 2, 'text', null, BOUNDS.startMs + 5000, BOUNDS.startMs + 5000, JSON.stringify({ type: 'text', text: '## 本轮进展\n\n- 新增 OpenCode 适配器，识别 7 类工具\n- 修复来源归属\n\n已提交并推送到 dev。' }))
  part.run('m_assist', 'ses_child', 0, 'tool', 'call_child', BOUNDS.startMs + 5000, BOUNDS.startMs + 5000, JSON.stringify({ name: 'grep', state: { status: 'completed', input: {} } }))
  db.close()
}

async function antigravityFixture(home) {
  const base = path.join(home, '.gemini', 'antigravity')
  const convDir = path.join(base, 'conversations')
  await fs.mkdir(convDir, { recursive: true })
  const db = new DatabaseSync(path.join(base, 'conversation_summaries.db'))
  db.exec(`
    create table conversation_summaries(conversation_id text primary key, title text, step_count integer, last_modified_time text, last_user_input_time text, workspace_uris text, status text, source text, agent_name text, parent_conversation_id text, nesting_depth integer);
    create table conversations_fts(conversation_id text, chunk_index integer, chunk_first_step integer, chunk_last_step integer, user_body text, agent_body text);
  `)
  const summary = db.prepare('insert into conversation_summaries values (?,?,?,?,?,?,?,?,?,?,?)')
  summary.run('conv_ag_1', '整理 Antigravity 设计稿反馈', 5, '2026-12-17 03:00:00.000000+00:00', '2026-12-17 02:00:00.000000+00:00', JSON.stringify(['file:///Users/demo/agproj']), 'CASCADE_RUN_STATUS_IDLE', '', '', '', 0)
  summary.run('conv_ag_old', '很久以前的会话', 2, '2026-12-09 03:00:00.000000+00:00', '2026-12-09 02:00:00.000000+00:00', JSON.stringify(['file:///Users/demo/agproj']), 'CASCADE_RUN_STATUS_IDLE', '', '', '', 0)
  summary.run('conv_ag_child', '子会话', 1, '2026-12-17 03:00:00.000000+00:00', '2026-12-17 02:00:00.000000+00:00', '[]', 'CASCADE_RUN_STATUS_IDLE', '', '', 'conv_ag_1', 1)
  const chunk = db.prepare('insert into conversations_fts values (?,?,?,?,?,?)')
  chunk.run('conv_ag_1', 0, 0, 2, '请整理设计稿反馈并做成清单', '## 本轮进展\n\n- 新增反馈整理报告，覆盖 8 条意见\n- 支持导出行动清单\n\n已提交并推送到设计库。')
  chunk.run('conv_ag_1', 1, 3, 4, '把重点提取出来', '已完成重点归纳，等待下一步确认。')
  chunk.run('conv_ag_old', 0, 0, 1, '旧任务', '旧的回答。')
  db.close()
  const conv = new DatabaseSync(path.join(convDir, 'conv_ag_1.db'))
  conv.exec('create table steps(idx integer primary key, step_type integer, status integer, step_payload blob);')
  const step = conv.prepare('insert into steps values (?,?,?,?)')
  step.run(0, 14, 3, Buffer.from('user says hello'))
  step.run(1, 132, 3, Buffer.concat([Buffer.from([0]), Buffer.from('call_12345'), Buffer.from([0]), Buffer.from('run_command'), Buffer.from([0]), Buffer.from('Created At: 2026-12-17T11:00:00+08:00')]))
  step.run(2, 132, 3, Buffer.concat([Buffer.from([0]), Buffer.from('call_12346'), Buffer.from([0]), Buffer.from('view_file'), Buffer.from([0]), Buffer.from('Created At: 2026-12-17T11:02:00+08:00')]))
  step.run(3, 15, 3, Buffer.from('assistant answer'))
  conv.close()
}

async function claudeFixture(home) {
  const dir = path.join(home, '.claude', 'projects', 'demo')
  await writeJsonLines(path.join(dir, 'session-claude-1.jsonl'), [
    { type: 'user', uuid: 'cu1', timestamp: '2026-12-18T02:00:00Z', sessionId: 'session-claude-1', cwd: '/Users/demo/claudeproj', message: { role: 'user', content: '实现 Claude Code 导出' } },
    { type: 'assistant', uuid: 'ca1', timestamp: '2026-12-18T02:00:05Z', sessionId: 'session-claude-1', cwd: '/Users/demo/claudeproj', message: { id: 'cm1', role: 'assistant', content: [{ type: 'text', text: '先检查仓库。' }, { type: 'tool_use', id: 'ct1', name: 'Edit', input: { file_path: '/Users/demo/claudeproj/src/claude-export.js' } }] } },
    { type: 'user', uuid: 'cu2', timestamp: '2026-12-18T02:00:08Z', sessionId: 'session-claude-1', cwd: '/Users/demo/claudeproj', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'ct1', is_error: false, content: 'ok' }] } },
    { type: 'assistant', uuid: 'ca2', timestamp: '2026-12-18T02:00:10Z', sessionId: 'session-claude-1', cwd: '/Users/demo/claudeproj', message: { id: 'cm2', role: 'assistant', content: [{ type: 'text', text: '## 目标已完成\n\n新增 Claude Code 会话导出。\n\n- 支持读取 2 类工具调用\n- 保留历史来源\n\n已提交并推送到 main。' }] } },
  ])
  await writeJsonLines(path.join(dir, 'subagents', 'agent-sidechain.jsonl'), [
    { type: 'assistant', isSidechain: true, uuid: 'side1', timestamp: '2026-12-18T02:00:03Z', sessionId: 'session-claude-1', message: { role: 'assistant', content: [{ type: 'tool_use', id: 'side-tool', name: 'Read', input: {} }] } },
  ])
}

async function piFixture(home) {
  const dir = path.join(home, '.pi', 'agent', 'sessions', '--Users-zacardfang-Documents-demo-pi--')
  const header = { type: 'session', version: 3, id: 'pi-session-1', timestamp: '2026-12-18T05:00:00.000Z', cwd: '/Users/zacardfang/Documents/demo-pi' }
  await writeJsonLines(path.join(dir, '2026-12-18T13-00-00_pi-session-1.jsonl'), [
    header,
    { type: 'message', id: 'p-u1', parentId: null, timestamp: '2026-12-18T05:00:01.000Z', message: { role: 'user', content: '整理 Pi 会话周报并修复导出', timestamp: 1790000001000 } },
    // An abandoned branch is written first; the main line remains the active leaf.
    { type: 'message', id: 'p-branch', parentId: 'p-u1', timestamp: '2026-12-18T05:00:01.500Z', message: { role: 'assistant', content: [{ type: 'toolCall', id: 'pi-call-branch', name: 'bash', arguments: { command: 'echo abandoned' } }], stopReason: 'toolUse', timestamp: 1790000001500 } },
    { type: 'message', id: 'p-a1', parentId: 'p-u1', timestamp: '2026-12-18T05:00:02.000Z', message: { role: 'assistant', content: [{ type: 'thinking', thinking: 'private' }, { type: 'text', text: '先检查现有实现。' }, { type: 'toolCall', id: 'pi-call-1', name: 'edit', arguments: { path: '/Users/zacardfang/Documents/demo-pi/src/pi-export.js', oldText: 'a', newText: 'b' } }], stopReason: 'toolUse', timestamp: 1790000002000 } },
    { type: 'message', id: 'p-t1', parentId: 'p-a1', timestamp: '2026-12-18T05:00:03.000Z', message: { role: 'toolResult', toolCallId: 'pi-call-1', toolName: 'edit', content: [{ type: 'text', text: 'ok' }], isError: false, timestamp: 1790000003000 } },
    { type: 'message', id: 'p-a2', parentId: 'p-t1', timestamp: '2026-12-18T05:00:04.000Z', message: { role: 'assistant', content: [{ type: 'text', text: '## 目标已完成\n\n新增 Pi 会话导出。\n\n- 支持读取 6 类工具调用\n- 保留分支证据\n\n已提交并推送到 main。' }], stopReason: 'stop', timestamp: 1790000004000 } },
    { type: 'session_info', id: 'p-s1', parentId: 'p-a2', timestamp: '2026-12-18T05:00:05.000Z', name: 'Pi 多来源导出修复' },
  ])
  await writeJsonLines(path.join(dir, '2026-12-18T13-01-00_fork.jsonl'), [
    { ...header, id: 'pi-session-fork', parentSession: path.join(dir, '2026-12-18T13-00-00_pi-session-1.jsonl') },
    { type: 'message', id: 'f-u1', parentId: null, timestamp: '2026-12-18T05:01:00.000Z', message: { role: 'user', content: 'fork', timestamp: 1790000060000 } },
    { type: 'message', id: 'f-a1', parentId: 'f-u1', timestamp: '2026-12-18T05:01:01.000Z', message: { role: 'assistant', content: [{ type: 'toolCall', id: 'fork-call', name: 'bash', arguments: {} }], stopReason: 'toolUse', timestamp: 1790000061000 } },
  ])
}

async function workbuddyFixture(home) {
  const root = path.join(home, '.workbuddy')
  const projectDir = path.join(root, 'projects', '-Users-demo-workbuddyproj')
  await fs.mkdir(projectDir, { recursive: true })
  const db = new DatabaseSync(path.join(root, 'workbuddy.db'))
  db.exec(`
    create table sessions(
      id text primary key, title text, custom_title text, cwd text, status text,
      created_at integer, updated_at integer, last_activity_at integer,
      deleted_at integer, transport text, conversation_origin text, is_playground integer
    )
  `)
  const insert = db.prepare('insert into sessions (id, title, custom_title, cwd, status, created_at, updated_at, last_activity_at, deleted_at, transport, conversation_origin, is_playground) values (?,?,?,?,?,?,?,?,?,?,?,?)')
  insert.run('wb-session-1', 'WorkBuddy 会话导出', null, '/Users/demo/workbuddyproj', 'completed',
    AT('2026-12-17T03:00:00Z'), AT('2026-12-17T03:10:00Z'), AT('2026-12-17T03:10:00Z'), null, 'local', 'workbuddy-app', 0)
  insert.run('wb-cloud-1', '云端会话', null, '/Users/demo/cloudproj', 'completed',
    AT('2026-12-17T03:00:00Z'), AT('2026-12-17T03:10:00Z'), AT('2026-12-17T03:10:00Z'), null, 'cloud', 'workbuddy-app', 0)
  db.close()
  await writeJsonLines(path.join(projectDir, 'wb-session-1.jsonl'), [
    { type: 'session-meta', id: 'wb-session-1', cwd: '/Users/demo/workbuddyproj', timestamp: '2026-12-17T03:00:00Z' },
    { type: 'message', role: 'user', timestamp: '2026-12-17T03:00:01Z', content: [{ type: 'input_text', text: '<system-reminder>内部提示</system-reminder>\n<user_query>给 WorkBuddy 增加会话导出</user_query>' }] },
    { type: 'reasoning', timestamp: '2026-12-17T03:00:02Z', rawContent: [{ type: 'reasoning_text', text: '先看看会话格式' }] },
    { type: 'message', role: 'assistant', timestamp: '2026-12-17T03:00:03Z', content: [{ type: 'output_text', text: '已实现 WorkBuddy 会话导出。' }, { type: 'tool_use', id: 'wb-call-1', name: 'Write', input: { file_path: '/Users/demo/workbuddyproj/src/workbuddy-export.js' } }] },
    { type: 'message', role: 'user', timestamp: '2026-12-17T03:00:04Z', content: [{ type: 'tool_result', tool_use_id: 'wb-call-1', content: [{ type: 'text', text: 'ok' }] }] },
    { type: 'message', role: 'assistant', timestamp: '2026-12-17T03:00:05Z', content: [{ type: 'output_text', text: '导出脚本已完成，可以通过 WorkBuddy 导出。' }] },
  ])
  await writeJsonLines(path.join(projectDir, 'wb-old-1.jsonl'), [
    { type: 'message', role: 'user', timestamp: '2026-12-01T03:00:00Z', content: [{ type: 'text', text: '旧会话' }] },
    { type: 'message', role: 'assistant', timestamp: '2026-12-01T03:00:01Z', content: [{ type: 'text', text: '旧内容' }, { type: 'tool_use', id: 'old-call', name: 'Write', input: { file_path: '/tmp/a.js' } }] },
  ])
}

async function allFixtures() {
  const tmp = await tempDir()
  await codexFixture(tmp.dir)
  await opencodeFixture(tmp.dir)
  await antigravityFixture(tmp.dir)
  await claudeFixture(tmp.dir)
  await piFixture(tmp.dir)
  return tmp
}

test('OpenCode adapter reads root sessions and ignores children, chats and out-of-week work', async () => {
  const tmp = await allFixtures()
  try {
    const result = await discoverOpenCode({ weekStart: WEEK_START, startMs: BOUNDS.startMs, endMs: BOUNDS.endMs, timeZone: TZ, nowMs: NOW, homeDir: tmp.dir })
    assert.equal(result.source, 'opencode')
    assert.equal(result.available, true)
    assert.equal(result.items.length, 1)
    assert.equal(result.items[0].source, 'opencode')
    assert.equal(result.items[0].title, '重构多来源发现')
    assert.equal(result.items[0].project, 'ocproj')
    assert.equal(result.items[0].reviewStatus, 'pending')
    assert.deepEqual(result.stats.toolTotals.map((tool) => tool.name).sort(), ['patch', 'shell'])
    assert.equal(result.stats.scanned, 2)
    assert.equal(result.stats.skipped, 1)
    assert.equal(result.stats.included, 1)
    assert.equal(result.items[0].stats.turns, 1)
    assert.equal(result.items[0].stats.toolCalls, 2)
    assert.equal(result.items[0].stats.toolFailures, 1)
    assert.equal(result.items[0].stats.filesModified, 1)
    assert.match(result.items[0].evidence.sessions[0].filesModified[0], /src\/opencode-export\.js$/)
    assert.match(result.items[0].progress[0], /已提交并推送到 dev/)
  } finally { await tmp.cleanup() }
})

test('Codex adapter folds resumed rollout files, folds subagents, and reads title index', async () => {
  const tmp = await allFixtures()
  try {
    const result = await discoverCodex({ weekStart: WEEK_START, startMs: BOUNDS.startMs, endMs: BOUNDS.endMs, timeZone: TZ, nowMs: NOW, homeDir: tmp.dir })
    assert.equal(result.available, true)
    assert.equal(result.items.length, 1)
    const item = result.items[0]
    assert.equal(item.source, 'codex')
    assert.equal(item.title, 'Codex 多来源导出修复')
    assert.equal(item.project, 'codexproj')
    assert.equal(item.stats.turns, 1)
    assert.equal(item.stats.toolCalls, 1)
    assert.equal(item.stats.filesModified, 1)
    assert.match(item.evidence.sessions[0].filesModified[0], /src\/codex-export\.js$/)
    assert.match(item.progress[0], /已提交并推送到 GitHub/)
    assert.ok(item.progress.some((line) => /Codex 本地导出/.test(line)))
    assert.equal(result.stats.skipped, 1)
    assert.equal(result.stats.scanned, 1)
    assert.equal(result.stats.included, 1)
    assert.equal(result.stats.toolTotals[0].name, 'apply_patch')
  } finally { await tmp.cleanup() }
})

test('Antigravity adapter reads summary FTS and step tool names without writing the DBs', async () => {
  const tmp = await allFixtures()
  try {
    const result = await discoverAntigravity({ weekStart: WEEK_START, startMs: BOUNDS.startMs, endMs: BOUNDS.endMs, timeZone: TZ, nowMs: NOW, homeDir: tmp.dir })
    assert.equal(result.available, true)
    assert.equal(result.items.length, 1)
    const item = result.items[0]
    assert.equal(item.source, 'antigravity')
    assert.equal(item.title, '整理 Antigravity 设计稿反馈')
    assert.equal(item.project, 'agproj')
    assert.equal(item.stats.toolCalls, 2)
    assert.equal(item.stats.activeDays, 1)
    assert.deepEqual(item.evidence.sessions[0].toolNames.map((tool) => tool.name).sort(), ['run_command', 'view_file'])
    assert.match(item.progress.join(' '), /反馈整理报告|重点归纳|已提交/)
    assert.equal(result.stats.skipped, 1)
    assert.equal(result.stats.included, 1)
    assert.equal(result.stats.scanned, 2)
  } finally { await tmp.cleanup() }
})

test('Claude Code adapter supports root JSONL sessions and skips sidechains', async () => {
  const tmp = await allFixtures()
  try {
    const result = await discoverClaudeCode({ weekStart: WEEK_START, startMs: BOUNDS.startMs, endMs: BOUNDS.endMs, timeZone: TZ, nowMs: NOW, homeDir: tmp.dir })
    assert.equal(result.available, true)
    assert.equal(result.items.length, 1)
    const item = result.items[0]
    assert.equal(item.source, 'claude-code')
    assert.equal(item.title, '实现 Claude Code 导出')
    assert.equal(item.project, 'claudeproj')
    assert.equal(item.stats.turns, 1)
    assert.equal(item.stats.toolCalls, 1)
    assert.equal(item.stats.filesModified, 1)
    assert.match(item.evidence.sessions[0].filesModified[0], /src\/claude-export\.js$/)
    assert.match(item.progress[0], /Claude Code 会话导出/)
  } finally { await tmp.cleanup() }
})

test('WorkBuddy adapter reads local SQLite-backed JSONL sessions', async () => {
  const tmp = await tempDir()
  try {
    await workbuddyFixture(tmp.dir)
    const result = await discoverWorkBuddy({ weekStart: WEEK_START, startMs: BOUNDS.startMs, endMs: BOUNDS.endMs, timeZone: TZ, nowMs: NOW, homeDir: tmp.dir })
    assert.equal(result.source, 'workbuddy')
    assert.equal(result.available, true)
    assert.equal(result.items.length, 1)
    const item = result.items[0]
    assert.equal(item.source, 'workbuddy')
    assert.equal(item.title, 'WorkBuddy 会话导出')
    assert.equal(item.project, 'workbuddyproj')
    assert.equal(item.stats.turns, 1)
    assert.equal(item.stats.toolCalls, 1)
    assert.equal(item.stats.toolFailures, 0)
    assert.equal(item.stats.filesModified, 1)
    assert.equal(item.stats.activeDays, 1)
    assert.deepEqual(item.evidence.sessions[0].toolNames.map((tool) => tool.name), ['Write'])
    assert.match(item.evidence.sessions[0].filesModified[0], /src\/workbuddy-export\.js$/)
    assert.equal(item.evidence.sessions[0].userPrompts[0], '给 WorkBuddy 增加会话导出')
    assert.match(item.progress.join(' '), /WorkBuddy/)
    const found = detectSourceIds({ homeDir: tmp.dir, env: { PATH: '' }, sessionQuery: fakeQuery([]) })
    assert.ok(found.includes('workbuddy'))
  } finally { await tmp.cleanup() }
})

test('Pi adapter follows the active branch, reads tool calls and skips forks', async () => {
  const tmp = await allFixtures()
  try {
    const result = await discoverPi({ weekStart: WEEK_START, startMs: BOUNDS.startMs, endMs: BOUNDS.endMs, timeZone: TZ, nowMs: NOW, homeDir: tmp.dir, env: {} })
    assert.equal(result.available, true)
    assert.equal(result.items.length, 1)
    const item = result.items[0]
    assert.equal(item.source, 'pi')
    assert.equal(item.title, 'Pi 多来源导出修复')
    assert.equal(item.project, 'demo-pi')
    assert.equal(item.stats.turns, 1)
    assert.equal(item.stats.toolCalls, 1)
    assert.equal(item.stats.toolFailures, 0)
    assert.equal(item.stats.filesModified, 1)
    assert.equal(item.stats.activeDays, 1)
    assert.deepEqual(item.evidence.sessions[0].toolNames.map((tool) => tool.name), ['edit'])
    assert.match(item.evidence.sessions[0].filesModified[0], /src\/pi-export\.js$/)
    assert.match(item.progress.join(' '), /Pi 会话导出|支持读取 6 类工具调用/)
    assert.equal(result.stats.skipped, 1)
    assert.equal(result.stats.included, 1)
  } finally { await tmp.cleanup() }
})

test('detection omits absent agents and includes a freshly detected Pi install', async () => {
  const empty = await tempDir()
  const all = await allFixtures()
  try {
    const query = fakeQuery([])
    const none = detectSourceIds({ homeDir: empty.dir, env: { PATH: '' }, sources: ['dsh', 'opencode', 'codex', 'antigravity', 'pi', 'claude-code'], sessionQuery: query })
    assert.deepEqual(none, ['dsh'])
    const found = detectSourceIds({ homeDir: all.dir, env: { PATH: '' }, sources: ['dsh', 'opencode', 'codex', 'antigravity', 'pi', 'claude-code'], sessionQuery: query })
    assert.deepEqual(new Set(found), new Set(['dsh', 'opencode', 'codex', 'antigravity', 'pi', 'claude-code']))
    const only = await discoverAllSources({
      sessionQuery: query, weekStart: WEEK_START, weekEndDate: BOUNDS.weekEndDate, startMs: BOUNDS.startMs,
      endMs: BOUNDS.endMs, timeZone: TZ, nowMs: NOW, homeDir: empty.dir, env: { PATH: '' }, sources: ['dsh', 'opencode', 'codex', 'antigravity', 'pi', 'claude-code'],
    })
    assert.deepEqual(only.scan.sources.map((source) => source.id), ['dsh'])
    assert.equal(only.items.length, 0)
  } finally { await empty.cleanup(); await all.cleanup() }
})

test('multi-source discovery merges DSH with all external sources and labels the provenance', async () => {
  const tmp = await allFixtures()
  try {
    const result = await discoverAllSources({
      sessionQuery: fakeQuery([rootSession()]),
      weekStart: WEEK_START,
      weekEndDate: BOUNDS.weekEndDate,
      startMs: BOUNDS.startMs,
      endMs: BOUNDS.endMs,
      timeZone: TZ,
      nowMs: NOW,
      homeDir: tmp.dir,
      sources: ['dsh', 'opencode', 'codex', 'antigravity', 'pi', 'claude-code'],
    })
    assert.equal(result.items.length, 6)
    assert.deepEqual(new Set(result.items.map((item) => item.source)), new Set(['dsh', 'opencode', 'codex', 'antigravity', 'pi', 'claude-code']))
    assert.deepEqual(result.stats.bySource, { dsh: 1, opencode: 1, codex: 1, antigravity: 1, pi: 1, 'claude-code': 1 })
    assert.equal(result.scan.sources.length, 6)
    assert.ok(result.scan.sources.every((source) => source.available && source.included === 1))
    assert.equal(result.stats.itemCount, 6)
    assert.equal(result.stats.toolCalls, 4 + 2 + 1 + 2 + 1 + 1)
    assert.equal(result.scan.sources.reduce((sum, source) => sum + source.included, 0), 6)
    assert.match(result.stats.sourceNames.join(','), /Codex|OpenCode|Antigravity|Claude Code|DSH|Pi/)
    assert.equal(result.stats.daily.reduce((sum, day) => sum + day.toolCalls, 0), 11)
    assert.equal(result.scan.warnings.length, 0)
    assert.ok(result.items.every((item) => item.id.startsWith(`auto:${item.source}:`)))
  } finally { await tmp.cleanup() }
})

test('source upgrade merges missing adapters into an existing DSH draft without duplicates or lost reviews', async () => {
  const tmp = await allFixtures()
  try {
    const dataDir = path.join(tmp.dir, 'weektrace-data')
    const query = fakeQuery([rootSession()])
    const old = new WeektraceStore({ dataDir, sessionQuery: query, now: () => NOW, config: { timezone: TZ }, sources: ['dsh'] })
    await old.tick()
    let state = await old.getState(WEEK_START)
    const dshId = state.report.draft.items[0].id
    await old.itemAction(WEEK_START, { action: 'approve', itemId: dshId })
    const file = path.join(dataDir, 'weektrace.json')
    const legacy = JSON.parse(await fs.readFile(file, 'utf8'))
    const oldItem = legacy.reports[0].draft.items[0]
    oldItem.id = oldItem.id.replace('auto:dsh:', 'auto:')
    delete oldItem.source
    for (const session of oldItem.evidence.sessions) delete session.source
    delete legacy.reports[0].scan.sources
    legacy.reports[0].draft.intro = '本周在 1 个项目中留下 4 次工具动作，1 项工作迎来交付。每一项都能回到原始会话。'
    await fs.writeFile(file, JSON.stringify(legacy, null, 2) + '\n', 'utf8')

    const upgraded = new WeektraceStore({
      dataDir, sessionQuery: query, now: () => NOW, config: { timezone: TZ }, homeDir: tmp.dir,
      sources: ['dsh', 'codex', 'opencode'], roots: { codex: [path.join(tmp.dir, '.codex', 'sessions')] },
    })
    const first = await upgraded.autoUpgradeSources()
    assert.equal(first.upgraded, 1)
    assert.equal(first.added, 2)
    state = await upgraded.getState(WEEK_START)
    assert.equal(state.report.draft.items.length, 3)
    assert.deepEqual(new Set(state.report.draft.items.map((item) => item.source)), new Set(['dsh', 'codex', 'opencode']))
    assert.equal(state.report.draft.items[0].id, dshId)
    assert.equal(state.report.draft.items[0].reviewStatus, 'approved')
    assert.equal(state.report.scan.sources.length, 3)
    assert.match(state.report.draft.intro, /足迹来自/)
    assert.match(state.report.draft.intro, /原始对话/)
    const second = await upgraded.autoUpgradeSources()
    assert.equal(second.upgraded, 0)
    const refreshed = await upgraded.refreshWeek(WEEK_START)
    assert.equal(refreshed.added, 0)
    assert.equal(refreshed.report.draft.items.length, 3)
    assert.equal(refreshed.report.draft.items[0].reviewStatus, 'approved')
    for (const item of refreshed.report.draft.items.filter((entry) => entry.reviewStatus === 'pending')) {
      await upgraded.itemAction(WEEK_START, { action: 'approve', itemId: item.id })
    }
    await upgraded.finalize(WEEK_START, { confirm: true })
    const exported = await upgraded.exportReport(WEEK_START)
    assert.match(exported.html, /source-pill source-codex/)
    assert.match(exported.html, /source-pill source-opencode/)
    assert.match(exported.html, /<b>3<\/b> 个工具来源已检查/)
    assert.match(exported.html, /Codex/)
    assert.match(exported.html, /OpenCode/)
  } finally { await tmp.cleanup() }
})
