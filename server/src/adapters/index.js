/**
 * 外部系统接口层。
 *
 * 客户 / 公司 / 开票信息都属于外部系统，本平台只存 ref。
 * 开发阶段用本地镜像表顶着（EXT_MODE=local），上线后切成 http。
 *
 * 契约见 docs/外部系统接口.md ——适配器的方法名和返回字段就是那份契约的落点。
 */

export function createAdapters(db, env = process.env) {
  const mode = env.EXT_MODE || 'local'
  return mode === 'http' ? httpAdapters(env) : localAdapters(db)
}

// ── 本地实现（开发阶段）──────────────────────────

export function localAdapters(db) {
  return {
    mode: 'local',

    customers: {
      get(ref) {
        if (!ref) return null
        const row = db.prepare('SELECT * FROM ext_customers WHERE ref = ?').get(ref)
        return row ? mapCustomer(row) : null
      },
      search(keyword = '', limit = 20) {
        const q = `%${keyword}%`
        return db.prepare(`SELECT * FROM ext_customers
                           WHERE name LIKE ? OR phone LIKE ? OR ref LIKE ?
                           ORDER BY ref LIMIT ?`).all(q, q, q, limit).map(mapCustomer)
      },
      listByCompany(companyRef) {
        return db.prepare('SELECT * FROM ext_customers WHERE company_ref = ? ORDER BY ref')
          .all(companyRef).map(mapCustomer)
      }
    },

    companies: {
      get(ref) {
        if (!ref) return null
        const row = db.prepare('SELECT * FROM ext_companies WHERE ref = ?').get(ref)
        return row ? { ref: row.ref, name: row.name, taxNo: row.tax_no, contact: row.contact } : null
      },
      list() {
        return db.prepare('SELECT * FROM ext_companies ORDER BY ref')
          .all().map((r) => ({ ref: r.ref, name: r.name, taxNo: r.tax_no, contact: r.contact }))
      }
    },

    invoiceProfiles: {
      get(customerRef) {
        const row = db.prepare('SELECT * FROM ext_invoice_profiles WHERE customer_ref = ?').get(customerRef)
        return row ? mapProfile(row) : null
      },
      // 审批通过后调用：把开票信息写回外部系统
      upsert(customerRef, profile) {
        db.prepare(`INSERT INTO ext_invoice_profiles(customer_ref,kind,title,tax_no,delivery,email,updated_at)
                    VALUES (?,?,?,?,?,?,?)
                    ON CONFLICT(customer_ref) DO UPDATE SET
                      kind=excluded.kind, title=excluded.title, tax_no=excluded.tax_no,
                      delivery=excluded.delivery, email=excluded.email, updated_at=excluded.updated_at`)
          .run(customerRef, profile.kind, profile.title, profile.taxNo || '', profile.delivery, profile.email || '', new Date().toISOString())
        return true
      }
    }
  }
}

function mapCustomer(r) {
  return { ref: r.ref, name: r.name, phone: r.phone, companyRef: r.company_ref, companyName: r.company_name }
}

function mapProfile(r) {
  return { kind: r.kind, title: r.title, taxNo: r.tax_no, delivery: r.delivery, email: r.email }
}

// ── HTTP 实现（上线后）──────────────────────────
//
// 关掉 EXT_MODE=local，配上 EXT_BASE_URL 和 EXT_TOKEN 就是真实调用。
// 每个方法对应文档里的一条接口，字段映射只在这个文件里做。

export function httpAdapters(env) {
  const base = env.EXT_BASE_URL
  const token = env.EXT_TOKEN
  if (!base) throw new Error('EXT_MODE=http 时必须配置 EXT_BASE_URL')

  async function call(method, path, body) {
    const res = await fetch(base.replace(/\/$/, '') + path, {
      method,
      headers: {
        'content-type': 'application/json',
        authorization: token ? `Bearer ${token}` : ''
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(Number(env.EXT_TIMEOUT_MS || 5000))
    })
    if (!res.ok) throw new Error(`外部系统 ${method} ${path} -> ${res.status}`)
    return res.status === 204 ? null : res.json()
  }

  return {
    mode: 'http',
    customers: {
      async get(ref) { return ref ? call('GET', `/customers/${encodeURIComponent(ref)}`) : null },
      async search(keyword = '', limit = 20) {
        return call('GET', `/customers?keyword=${encodeURIComponent(keyword)}&limit=${limit}`)
      },
      async listByCompany(companyRef) {
        return call('GET', `/companies/${encodeURIComponent(companyRef)}/customers`)
      }
    },
    companies: {
      async get(ref) { return ref ? call('GET', `/companies/${encodeURIComponent(ref)}`) : null },
      async list() { return call('GET', '/companies') }
    },
    invoiceProfiles: {
      async get(customerRef) { return call('GET', `/customers/${encodeURIComponent(customerRef)}/invoice-profile`) },
      async upsert(customerRef, profile) {
        return call('PUT', `/customers/${encodeURIComponent(customerRef)}/invoice-profile`, profile)
      }
    }
  }
}
