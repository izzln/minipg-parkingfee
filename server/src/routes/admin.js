import { httpError, createTicket, getTicket, ticketView, scanTicket, authenticate, publicStaff, hasSuperAdmin, audit } from '../auth.js'
import { venueOverview, venueDetail, getSpace, vehiclesOf, assignSpace, releaseSpace, setPayerType, addVehicle, removeVehicle, paidToOf } from '../domain/spaces.js'
import { listPrices, setPrice } from '../domain/pricing.js'
import { createOrder, markPaid, listOrders, orderView, nextStartMonth } from '../domain/billing.js'
import { listRefunds, createRefund, reviewRefund } from '../domain/refunds.js'
import { listProfiles, reviewProfile, listInvoices } from '../domain/invoices.js'
import { listStaff, inviteStaff, updateStaff } from '../domain/staff.js'

const ROLE_ORDER = { finance: 1, admin: 2, super: 3 }

function need(req, minRole) {
  if (!req.staff) throw httpError(401, '未登录')
  if (ROLE_ORDER[req.staff.role] < ROLE_ORDER[minRole]) {
    throw httpError(403, `需要 ${minRole} 权限，当前是 ${req.staff.role}`)
  }
}

export function registerAdminRoutes(router, ctx) {
  const { db, adapters } = ctx

  // ── 登录 / 超管绑定 ────────────────────────────
  router.get('/api/admin/bootstrap', () => ({ needsSuper: !hasSuperAdmin(db) }))

  router.post('/api/admin/auth/tickets', (req) => {
    const purpose = req.body.purpose || 'login'
    if (!['login', 'bind_super'].includes(purpose)) throw httpError(400, 'purpose 只能是 login 或 bind_super')
    if (purpose === 'bind_super' && hasSuperAdmin(db)) throw httpError(409, '超级管理员已绑定')
    return createTicket(db, { purpose })
  })

  router.get('/api/admin/auth/tickets/:id', (req, p) => {
    const t = getTicket(db, p.id)
    if (!t) throw httpError(404, '票据不存在')
    return ticketView(t)
  })

  // 模拟扫码。真实环境由微信 OAuth 回调触发，前端不应调这个接口。
  router.post('/api/admin/auth/scan', (req) => {
    const { ticketId, openid, name } = req.body
    return scanTicket(db, { ticketId, openid, name })
  })

  router.get('/api/admin/me', (req) => {
    if (!req.staff) throw httpError(401, '未登录')
    return req.staff
  })

  router.post('/api/admin/auth/logout', (req) => {
    if (req.token) db.prepare('DELETE FROM sessions WHERE token = ?').run(req.token)
    return { ok: true }
  })

  // ── 场地与车位 ────────────────────────────────
  router.get('/api/admin/venues', (req) => {
    need(req, 'finance')
    return venueOverview(db)
  })

  router.get('/api/admin/venues/:id', async (req, p) => {
    need(req, 'finance')
    return venueDetail(db, adapters, p.id)
  })

  router.get('/api/admin/venues/:id/prices', (req, p) => {
    need(req, 'finance')
    return listPrices(db, p.id)
  })

  router.put('/api/admin/venues/:id/prices', (req, p) => {
    need(req, 'admin')
    const out = setPrice(db, {
      venueId: p.id,
      month: req.body.month,
      amountCents: req.body.amountCents,
      staffId: req.staff.id
    })
    audit(db, req.staff.id, 'price.set', 'venue', p.id, out)
    return out
  })

  router.get('/api/admin/spaces/:id', async (req, p) => {
    need(req, 'finance')
    const s = getSpace(db, p.id)
    const customer = s.customer_ref ? await adapters.customers.get(s.customer_ref) : null
    return {
      id: s.id,
      code: s.code,
      venueId: s.venue_id,
      status: s.status,
      customer,
      payerType: s.payer_type,
      paidTo: paidToOf(db, s.id),
      nextStartMonth: nextStartMonth(db, s.id),
      vehicles: vehiclesOf(db, s.id),
      orders: listOrders(db, { spaceId: s.id, limit: 20 }),
      refunds: listRefunds(db, { spaceId: s.id, limit: 20 })
    }
  })

  router.post('/api/admin/spaces/:id/assign', async (req, p) => {
    need(req, 'admin')
    const out = await assignSpace(db, adapters, {
      spaceId: p.id,
      customerRef: req.body.customerRef,
      payerType: req.body.payerType || 'person'
    })
    audit(db, req.staff.id, 'space.assign', 'space', p.id, out)
    return out
  })

  router.post('/api/admin/spaces/:id/release', (req, p) => {
    need(req, 'admin')
    const out = releaseSpace(db, { spaceId: p.id })
    audit(db, req.staff.id, 'space.release', 'space', p.id, null)
    return out
  })

  router.patch('/api/admin/spaces/:id', (req, p) => {
    need(req, 'admin')
    if (req.body.payerType) {
      const out = setPayerType(db, { spaceId: p.id, payerType: req.body.payerType })
      audit(db, req.staff.id, 'space.payer_type', 'space', p.id, out)
      return out
    }
    throw httpError(400, '没有可更新的字段')
  })

  router.post('/api/admin/spaces/:id/vehicles', (req, p) => {
    need(req, 'admin')
    const out = addVehicle(db, { spaceId: p.id, plate: req.body.plate, isPrimary: !!req.body.isPrimary })
    audit(db, req.staff.id, 'vehicle.add', 'space', p.id, out)
    return out
  })

  router.del('/api/admin/spaces/:id/vehicles/:plate', (req, p) => {
    need(req, 'admin')
    const out = removeVehicle(db, { spaceId: p.id, plate: p.plate })
    audit(db, req.staff.id, 'vehicle.remove', 'space', p.id, out)
    return out
  })

  // ── 收费 ──────────────────────────────────────
  router.post('/api/admin/spaces/:id/orders', (req, p) => {
    need(req, 'admin')
    const order = createOrder(db, {
      spaceId: p.id,
      months: Number(req.body.months),
      channel: req.body.channel || 'wechat',
      idempotencyKey: req.body.idempotencyKey || null
    })
    audit(db, req.staff.id, 'order.create', 'order', order.id, { spaceId: p.id, months: order.months })
    return order
  })

  router.post('/api/admin/orders/:id/pay', (req, p) => {
    need(req, 'admin')
    const out = markPaid(db, p.id)
    audit(db, req.staff.id, 'order.pay', 'order', p.id, { alreadyPaid: out.alreadyPaid })
    return out
  })

  router.get('/api/admin/orders', (req) => {
    need(req, 'finance')
    return listOrders(db, {
      spaceId: req.query.spaceId,
      customerRef: req.query.customerRef,
      status: req.query.status,
      limit: Number(req.query.limit || 50)
    })
  })

  // ── 客户搜索（走外部系统适配器）──────────────────
  router.get('/api/admin/customers', async (req) => {
    need(req, 'finance')
    return adapters.customers.search(req.query.keyword || '', Number(req.query.limit || 20))
  })

  router.get('/api/admin/companies', async (req) => {
    need(req, 'finance')
    return adapters.companies.list()
  })

  // ── 退款 ──────────────────────────────────────
  router.get('/api/admin/refunds', (req) => {
    need(req, 'finance')
    return listRefunds(db, { status: req.query.status || null })
  })

  router.post('/api/admin/refunds', (req) => {
    need(req, 'admin')
    const r = createRefund(db, {
      orderId: req.body.orderId,
      reason: req.body.reason || '',
      initiator: 'admin',
      staffId: req.staff.id
    })
    audit(db, req.staff.id, 'refund.create', 'refund', r.id, { orderId: r.orderId })
    return r
  })

  router.post('/api/admin/refunds/:id/review', (req, p) => {
    need(req, 'finance')
    const r = reviewRefund(db, p.id, {
      decision: req.body.decision,
      remark: req.body.remark || '',
      staffId: req.staff.id
    })
    audit(db, req.staff.id, 'refund.review', 'refund', p.id, { decision: req.body.decision })
    return r
  })

  // ── 发票 ──────────────────────────────────────
  router.get('/api/admin/invoice-profiles', (req) => {
    need(req, 'finance')
    return listProfiles(db, { status: req.query.status || null })
  })

  router.post('/api/admin/invoice-profiles/:id/review', async (req, p) => {
    need(req, 'admin')
    const out = await reviewProfile(db, adapters, p.id, {
      decision: req.body.decision,
      reason: req.body.reason || '',
      staffId: req.staff.id
    })
    audit(db, req.staff.id, 'invoice_profile.review', 'invoice_profile', p.id, { decision: req.body.decision })
    return out
  })

  router.get('/api/admin/invoices', (req) => {
    need(req, 'finance')
    return listInvoices(db, { customerRef: req.query.customerRef || null })
  })

  // ── 员工 ──────────────────────────────────────
  router.get('/api/admin/staff', (req) => {
    need(req, 'admin')
    return listStaff(db)
  })

  router.post('/api/admin/staff/invites', (req) => {
    need(req, 'super')
    const out = inviteStaff(db, {
      role: req.body.role,
      name: req.body.name || '',
      phone: req.body.phone || '',
      invitedBy: req.staff.id
    })
    audit(db, req.staff.id, 'staff.invite', 'staff', out.staffId, { role: req.body.role })
    return out
  })

  router.patch('/api/admin/staff/:id', (req, p) => {
    need(req, 'super')
    const out = updateStaff(db, p.id, { status: req.body.status, role: req.body.role })
    audit(db, req.staff.id, 'staff.update', 'staff', p.id, { status: req.body.status, role: req.body.role })
    return out
  })

  // ── 审计 ──────────────────────────────────────
  router.get('/api/admin/audit-logs', (req) => {
    need(req, 'admin')
    return db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
      .all(Number(req.query.limit || 100))
      .map((r) => ({ ...r, payload: r.payload ? JSON.parse(r.payload) : null }))
  })
}
