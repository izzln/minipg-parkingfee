/**
 * 客户侧接口（小程序用）。
 *
 * 身份：现在用 x-customer-ref 头直传，方便联调。
 * 上线后换成小程序登录态：wx.login -> code -> 后端换 openid -> 映射到 customer_ref。
 * 记住：微信 openid 和支付宝 user_id 是两套体系，统一落到 customer_ref 上。
 */
import { httpError } from '../auth.js'
import { getSpace, paidToOf, vehiclesOf, today } from '../domain/spaces.js'
import { createOrder, markPaid, listOrders } from '../domain/billing.js'
import { nextStartMonth } from '../domain/billing.js'
import { priceFor } from '../domain/pricing.js'
import { submitProfile, listProfiles, approvedProfile, issueInvoice, listInvoices } from '../domain/invoices.js'
import { createRefund, listRefunds } from '../domain/refunds.js'
import { monthOf } from '../db.js'

function customerRef(req) {
  const ref = req.headers['x-customer-ref'] || req.query.customerRef
  if (!ref) throw httpError(401, '缺少客户身份（x-customer-ref）')
  return ref
}

function mySpace(db, ref) {
  const s = db.prepare("SELECT * FROM spaces WHERE customer_ref = ? AND status = 'assigned' LIMIT 1").get(ref)
  if (!s) throw httpError(404, '这个客户名下没有在用的车位')
  return s
}

export function registerMpRoutes(router, ctx) {
  const { db, adapters } = ctx

  router.get('/api/mp/me', async (req) => {
    const ref = customerRef(req)
    const customer = await adapters.customers.get(ref)
    if (!customer) throw httpError(404, '客户不存在')
    return customer
  })

  router.get('/api/mp/space', async (req) => {
    const ref = customerRef(req)
    const s = mySpace(db, ref)
    const paidTo = paidToOf(db, s.id)
    return {
      spaceId: s.id,
      code: s.code,
      venueId: s.venue_id,
      payerType: s.payer_type,
      paidTo,
      overdue: !paidTo || paidTo < today(),
      nextStartMonth: nextStartMonth(db, s.id),
      priceCents: priceFor(db, s.venue_id, monthOf()),
      vehicles: vehiclesOf(db, s.id)
    }
  })

  router.post('/api/mp/orders', (req) => {
    const ref = customerRef(req)
    const s = mySpace(db, ref)
    const order = createOrder(db, {
      spaceId: s.id,
      months: Number(req.body.months),
      channel: req.body.channel || 'wechat',
      idempotencyKey: req.body.idempotencyKey || null
    })
    return order
  })

  // 演示环境用：真实场景由微信/支付宝的支付回调触发
  router.post('/api/mp/orders/:id/pay', (req, p) => {
    const ref = customerRef(req)
    const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(p.id)
    if (!o) throw httpError(404, '订单不存在')
    if (o.customer_ref !== ref) throw httpError(403, '订单不属于这个客户')
    const out = markPaid(db, p.id)
    return { ...out, paidTo: paidToOf(db, o.space_id) }
  })

  router.get('/api/mp/orders', (req) => {
    const ref = customerRef(req)
    return listOrders(db, { customerRef: ref })
  })

  router.get('/api/mp/invoice-profile', (req) => {
    const ref = customerRef(req)
    const pending = db.prepare("SELECT * FROM invoice_profiles WHERE customer_ref=? AND status='pending' LIMIT 1").get(ref)
    const approved = approvedProfile(db, ref)
    return {
      pending: pending ? profileOut(pending) : null,
      approved: approved ? profileOut(approved) : null
    }
  })

  router.put('/api/mp/invoice-profile', (req) => {
    const ref = customerRef(req)
    return submitProfile(db, {
      customerRef: ref,
      kind: req.body.kind,
      title: req.body.title,
      taxNo: req.body.taxNo || '',
      delivery: req.body.delivery || 'wechat_card',
      email: req.body.email || ''
    })
  })

  router.post('/api/mp/invoices', (req) => {
    const ref = customerRef(req)
    return issueInvoice(db, { customerRef: ref, orderId: req.body.orderId || null })
  })

  router.get('/api/mp/invoices', (req) => {
    const ref = customerRef(req)
    return listInvoices(db, { customerRef: ref })
  })

  router.post('/api/mp/refunds', (req) => {
    const ref = customerRef(req)
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.body.orderId)
    if (!order || order.customer_ref !== ref) throw httpError(404, '订单不存在')
    return createRefund(db, {
      orderId: order.id,
      reason: req.body.reason || '',
      initiator: 'customer'
    })
  })

  router.get('/api/mp/refunds', (req) => {
    const ref = customerRef(req)
    const rows = db.prepare('SELECT id FROM refunds WHERE customer_ref = ? ORDER BY created_at DESC').all(ref)
    return rows.map((r) => listRefunds(db, {}).find((x) => x.id === r.id)).filter(Boolean)
  })
}

function profileOut(p) {
  return {
    id: p.id, kind: p.kind, title: p.title, taxNo: p.tax_no,
    delivery: p.delivery, email: p.email, status: p.status,
    submittedAt: p.submitted_at, rejectReason: p.reject_reason
  }
}
