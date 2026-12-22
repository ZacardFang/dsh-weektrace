const ROUTE_PREFIX = '/api/weektrace'
const MAX_BODY = 512 * 1024

export function createWorkbench({ store }) {
  function json(res, status, body, headers = {}) {
    const payload = JSON.stringify(body)
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(payload),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    })
    res.end(payload)
  }

  async function readBody(req) {
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > MAX_BODY) {
        const error = new Error('请求内容过大。')
        error.status = 413
        throw error
      }
      chunks.push(chunk)
    }
    if (!chunks.length) return {}
    try {
      const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not an object')
      return value
    } catch {
      const error = new Error('请求内容不是有效的 JSON 对象。')
      error.status = 400
      throw error
    }
  }

  function page(res, html, fileName, download = false) {
    const bytes = Buffer.from(html, 'utf8')
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': bytes.length,
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'",
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${fileName.replace(/[^a-zA-Z0-9._-]/g, '-')}"`,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    })
    res.end(bytes)
  }

  async function handle(req, res) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const route = url.pathname
    const method = req.method ?? 'GET'
    try {
      if (method === 'GET' && route === `${ROUTE_PREFIX}/state`) {
        const week = url.searchParams.get('week') || undefined
        return json(res, 200, await store.getState(week))
      }
      if (method === 'POST' && !route.startsWith(`${ROUTE_PREFIX}/`)) {
        return json(res, 404, { error: '未知的周迹接口。' })
      }
      if (method === 'POST' && req.headers['x-weektrace'] !== '1') {
        return json(res, 403, { error: '缺少周迹请求标识。' })
      }
      if (method === 'POST' && route === `${ROUTE_PREFIX}/discover`) {
        const body = await readBody(req)
        const state = await store.discover({ weekStart: body.weekStart, source: 'manual' })
        return json(res, 200, state)
      }
      if (method === 'POST' && route === `${ROUTE_PREFIX}/refresh`) {
        const body = await readBody(req)
        return json(res, 200, await store.refreshWeek(body.week))
      }
      if (method === 'POST' && route === `${ROUTE_PREFIX}/meta`) {
        const body = await readBody(req)
        return json(res, 200, await store.updateMeta(body.week, { headline: body.headline, intro: body.intro }))
      }
      if (method === 'POST' && route === `${ROUTE_PREFIX}/item`) {
        const body = await readBody(req)
        return json(res, 200, await store.itemAction(body.week, body))
      }
      if (method === 'POST' && route === `${ROUTE_PREFIX}/finalize`) {
        const body = await readBody(req)
        return json(res, 200, await store.finalize(body.week, { confirm: body.confirm === true, warningsAcknowledged: body.warningsAcknowledged === true }))
      }
      if (method === 'POST' && route === `${ROUTE_PREFIX}/reopen`) {
        const body = await readBody(req)
        return json(res, 200, await store.reopen(body.week))
      }
      if (method === 'POST' && route === `${ROUTE_PREFIX}/schedule`) {
        const body = await readBody(req)
        return json(res, 200, await store.updateSchedule({
          enabled: body.enabled,
          dayOfWeek: body.dayOfWeek,
          time: body.time,
          timezone: body.timezone,
          maxCatchUpWeeks: body.maxCatchUpWeeks,
        }))
      }
      if (method === 'POST' && route === `${ROUTE_PREFIX}/export`) {
        const body = await readBody(req)
        const exported = await store.exportReport(body.week, body.version, { omitEvidence: body.omitEvidence === true })
        return json(res, 200, {
          version: exported.version,
          fileName: exported.fileName,
          omitEvidence: exported.omitEvidence,
          url: `${ROUTE_PREFIX}/share/${encodeURIComponent(body.week)}/${exported.version}${exported.omitEvidence ? '?omitEvidence=1' : ''}`,
          downloadUrl: `${ROUTE_PREFIX}/share/${encodeURIComponent(body.week)}/${exported.version}?download=1${exported.omitEvidence ? '&omitEvidence=1' : ''}`,
        })
      }
      const share = new RegExp(`^${ROUTE_PREFIX}/share/(\\d{4}-\\d{2}-\\d{2})/(\\d+)$`).exec(route)
      if (method === 'GET' && share) {
        const exported = await store.exportReport(share[1], Number(share[2]), { omitEvidence: url.searchParams.get('omitEvidence') === '1' })
        return page(res, exported.html, exported.fileName, url.searchParams.get('download') === '1')
      }
      if (method === 'GET' && route === `${ROUTE_PREFIX}/backup`) {
        const data = Buffer.from(await store.buildBackup(), 'utf8')
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': data.length,
          'Content-Disposition': `attachment; filename="weektrace-backup-${new Date().toISOString().slice(0, 10)}.json"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        })
        return res.end(data)
      }
      return json(res, 404, { error: '未知的周迹接口。' })
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 500
      return json(res, status, { error: String(error?.message ?? error) })
    }
  }

  return { routePrefix: ROUTE_PREFIX, handle }
}
