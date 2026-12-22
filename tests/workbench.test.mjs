import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createWorkbench } from '../src/workbench.js'
import { WeektraceStore } from '../src/store.js'
import { fakeQuery, rootSession, tempDir, NOW_AFTER_TRIGGER, TZ } from './helpers.mjs'

async function withServer(fn) {
  const tmp = await tempDir()
  const store = new WeektraceStore({ dataDir: tmp.dir, sessionQuery: fakeQuery([rootSession()]), now: () => NOW_AFTER_TRIGGER, config: { timezone: TZ } })
  await store.tick()
  const workbench = createWorkbench({ store })
  const server = http.createServer((req, res) => { void workbench.handle(req, res) })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    await fn({ base, store })
  } finally {
    await new Promise((resolve) => server.close(resolve))
    await tmp.cleanup()
  }
}

function post(base, path, body, header = true) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(header ? { 'X-Weektrace': '1' } : {}) },
    body: JSON.stringify(body ?? {}),
  })
}

test('same-origin HTTP surface supports the full review and share flow', async () => {
  await withServer(async ({ base }) => {
    let response = await fetch(base + '/api/weektrace/state')
    assert.equal(response.status, 200)
    let data = await response.json()
    assert.equal(data.report.id, '2026-12-14')
    assert.equal(data.report.draft.items.length, 1)
    const week = data.report.id
    const itemId = data.report.draft.items[0].id

    response = await post(base, '/api/weektrace/meta', { week, headline: 'x' }, false)
    assert.equal(response.status, 403)
    response = await post(base, '/api/weektrace/item', { week, action: 'approve', itemId })
    assert.equal(response.status, 200)
    data = await response.json()
    assert.equal(data.report.draft.items[0].reviewStatus, 'approved')

    response = await post(base, '/api/weektrace/refresh', { week })
    assert.equal(response.status, 200)
    data = await response.json()
    assert.equal(data.added, 0)
    assert.equal(data.report.draft.items[0].reviewStatus, 'approved')
    assert.equal(data.report.draft.items.length, 1)

    response = await post(base, '/api/weektrace/finalize', { week })
    assert.equal(response.status, 400)
    response = await post(base, '/api/weektrace/finalize', { week, confirm: true })
    assert.equal(response.status, 200)
    data = await response.json()
    assert.equal(data.report.status, 'final')

    response = await post(base, '/api/weektrace/export', { week })
    assert.equal(response.status, 200)
    const exported = await response.json()
    assert.equal(exported.version, 1)
    assert.match(exported.url, /\/api\/weektrace\/share\/2026-12-14\/1$/)
    assert.match(exported.downloadUrl, /download=1$/)

    response = await fetch(base + exported.url)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type'), /text\/html/)
    assert.match(response.headers.get('content-type'), /charset=utf-8/)
    assert.match(response.headers.get('content-security-policy'), /default-src 'none'/)
    const html = await response.text()
    assert.match(html, /给 Atlas 添上每周归档/)
    assert.match(html, /source-pill source-dsh/)
    assert.match(html, /<b>1<\/b> 个工具来源已检查/)
    assert.ok(!/<script\b/i.test(html))

    response = await fetch(base + exported.downloadUrl)
    assert.match(response.headers.get('content-disposition'), /^attachment;/)

    response = await post(base, '/api/weektrace/export', { week, omitEvidence: true })
    assert.equal(response.status, 200)
    const concise = await response.json()
    assert.equal(concise.omitEvidence, true)
    assert.match(concise.url, /\?omitEvidence=1$/)
    assert.match(concise.downloadUrl, /download=1&omitEvidence=1$/)
    response = await fetch(base + concise.url)
    const conciseHtml = await response.text()
    assert.ok(!conciseHtml.includes('来源会话'))
    assert.ok(!conciseHtml.includes('apply_patch'))
    assert.ok(conciseHtml.includes('简洁分享版'))
    response = await fetch(base + exported.url)
    const fullHtml = await response.text()
    assert.ok(fullHtml.includes('来源会话'))

    response = await fetch(base + '/api/weektrace/backup')
    assert.equal(response.status, 200)
    const backup = await response.json()
    assert.equal(backup.format, 1)
    assert.equal(backup.reports.length, 1)

    response = await fetch(base + '/api/weektrace/state?week=2026-12-15')
    assert.equal(response.status, 400)
    response = await fetch(base + '/api/weektrace/share/2026-12-14/99')
    assert.equal(response.status, 404)
    response = await fetch(base + '/api/weektrace/nope')
    assert.equal(response.status, 404)
  })
})

test('HTTP invalid JSON and malformed review actions fail cleanly', async () => {
  await withServer(async ({ base }) => {
    let response = await fetch(base + '/api/weektrace/item', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Weektrace': '1' }, body: '{oops',
    })
    assert.equal(response.status, 400)
    assert.match((await response.json()).error, /JSON/)
    const data = await (await fetch(base + '/api/weektrace/state')).json()
    response = await post(base, '/api/weektrace/item', { week: data.report.id, action: 'approve', itemId: 'missing' })
    assert.equal(response.status, 404)
    response = await post(base, '/api/weektrace/item', { week: data.report.id, action: 'unknown', itemId: data.report.draft.items[0].id })
    assert.equal(response.status, 400)
    response = await post(base, '/api/weektrace/item', { week: data.report.id, action: 'add', title: '', progress: '' })
    assert.equal(response.status, 400)
  })
})
