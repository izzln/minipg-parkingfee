/** 极简路由：只支持 :param，够用就行，不引框架。 */
export function createRouter() {
  const routes = []

  function add(method, path, handler, opts = {}) {
    const keys = []
    const pattern = path.replace(/:[^/]+/g, (m) => {
      keys.push(m.slice(1))
      return '([^/]+)'
    })
    routes.push({ method, re: new RegExp('^' + pattern + '$'), keys, handler, opts })
  }

  const get = (p, h, o) => add('GET', p, h, o)
  const post = (p, h, o) => add('POST', p, h, o)
  const put = (p, h, o) => add('PUT', p, h, o)
  const patch = (p, h, o) => add('PATCH', p, h, o)
  const del = (p, h, o) => add('DELETE', p, h, o)

  function match(method, pathname) {
    for (const r of routes) {
      if (r.method !== method) continue
      const m = r.re.exec(pathname)
      if (!m) continue
      const params = {}
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]) })
      return { route: r, params }
    }
    return null
  }

  return { add, get, post, put, patch, del, match, routes }
}

export function readJson(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > limit) {
        reject(Object.assign(new Error('请求体过大'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on('end', () => {
      if (!chunks.length) return resolve({})
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(Object.assign(new Error('请求体不是合法 JSON'), { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

export function sendJson(res, status, data) {
  const body = data === undefined ? '' : JSON.stringify(data)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  })
  res.end(body)
}

export function parseCookies(header = '') {
  const out = {}
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}
