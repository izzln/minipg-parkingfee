import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { openDb, DEFAULT_DB } from './db.js'
import { seed } from './seed.js'
import { createAdapters } from './adapters/index.js'
import { createRouter, readJson, sendJson, parseCookies } from './http/router.js'
import { registerAdminRoutes } from './routes/admin.js'
import { registerMpRoutes } from './routes/mp.js'
import { authenticate, httpError } from './auth.js'

const here = dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = join(here, '..', 'web', 'admin')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
}

export function createApp({ dbPath = DEFAULT_DB, doSeed = process.env.SEED !== '0' } = {}) {
  const db = openDb(dbPath)
  if (doSeed) seed(db)
  const adapters = createAdapters(db)

  const router = createRouter()
  const ctx = { db, adapters }
  registerAdminRoutes(router, ctx)
  registerMpRoutes(router, ctx)

  router.get('/api/health', () => ({
    ok: true,
    adapterMode: adapters.mode,
    db: dbPath === ':memory:' ? 'memory' : dbPath
  }))

  async function serveStatic(res, pathname) {
    let rel = pathname.replace(/^\/admin\/?/, '')
    if (!rel || rel === 'scan' || rel === 'index.html') rel = 'index.html'
    if (rel.includes('..')) {
      sendJson(res, 400, { error: '非法路径' })
      return
    }
    try {
      const buf = await readFile(join(WEB_ROOT, rel))
      res.writeHead(200, {
        'content-type': MIME[extname(rel)] || 'application/octet-stream',
        'cache-control': 'no-store'
      })
      res.end(buf)
    } catch {
      sendJson(res, 404, { error: '页面不存在' })
    }
  }

  const server = createServer(async (rawReq, res) => {
    const url = new URL(rawReq.url, 'http://localhost')
    const pathname = url.pathname
    const method = rawReq.method

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'content-type,authorization,x-customer-ref',
        'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS'
      })
      res.end()
      return
    }

    try {
      if (!pathname.startsWith('/api/')) {
        if (pathname === '/' ) {
          res.writeHead(302, { location: '/admin' })
          res.end()
          return
        }
        await serveStatic(res, pathname)
        return
      }

      const cookies = parseCookies(rawReq.headers.cookie)
      const bearer = (rawReq.headers.authorization || '').replace(/^Bearer\s+/i, '')
      const token = bearer || cookies.sid || null

      const req = {
        method,
        headers: rawReq.headers,
        query: Object.fromEntries(url.searchParams),
        body: {},
        token,
        staff: token ? authenticate(db, token) : null
      }

      if (['POST', 'PUT', 'PATCH'].includes(method)) {
        req.body = await readJson(rawReq)
      }

      const hit = router.match(method, pathname)
      if (!hit) throw httpError(404, `接口不存在：${method} ${pathname}`)

      const out = await hit.route.handler(req, hit.params)
      sendJson(res, 200, out ?? { ok: true })
    } catch (err) {
      const status = err.status || 500
      if (status >= 500) console.error('[500]', method, pathname, err)
      sendJson(res, status, { error: err.message || '服务器错误' })
    }
  })

  return { server, db, adapters, router }
}

if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  const port = Number(process.env.PORT || 8787)
  const { server, adapters } = createApp()
  server.listen(port, () => {
    console.log(`车位月卡后端 http://127.0.0.1:${port}/admin`)
    console.log(`外部系统适配器：${adapters.mode}`)
  })
  const stop = () => server.close(() => process.exit(0))
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}
