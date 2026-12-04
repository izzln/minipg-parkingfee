import { nowIso, uuid, monthOf, addMonths, monthStart, monthEnd } from '../db.js'
import { httpError } from '../auth.js'
import { quote, priceFor } from './pricing.js'
import { getSpace, paidToOf } from './spaces.js'

/**
 * 下一次缴费从哪个月开始：
 * 已缴到未来的，接着往后排；没缴或已过期的，从当月开始（不追溯欠费月份）。
 */
export function nextStartMonth(db, spaceId) {
  const paidTo = paidToOf(db, spaceId)
  const cur = monthOf()
  if (!paidTo) return cur
  const paidToMonth = paidTo.slice(0, 7)
  const after = addMonths(paidToMonth, 1)
  return after > cur ? after : cur
}

export function createOrder(db, { spaceId, months, channel = 'wechat', idempotencyKey = null }) {
  const space = getSpace(db, spaceId)
  if (space.status !== 'assigned') throw httpError(409, '车位还没分配，不能缴费')
  if (!Number.isInteger(months) || months < 1 || months > 12) {
    throw httpError(400, 'months 必须是 1–12 的整数')
  }
  if (!['wechat', 'alipay'].includes(channel)) throw httpError(400, 'channel 只能是 wechat 或 alipay')

  if (idempotencyKey) {
    const old = db.prepare('SELECT * FROM orders WHERE idempotency_key = ?').get(idempotencyKey)
    if (old) return orderView(old)
  }

  const startMonth = nextStartMonth(db, spaceId)
  const q = quote(db, space.venue_id, startMonth, months)
  const id = uuid()

  db.prepare(`INSERT INTO orders(id,space_id,customer_ref,months,unit_cents,amount_cents,channel,status,
              period_start,period_end,idempotency_key,created_at)
              VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(
      id, spaceId, space.customer_ref, months,
      q.breakdown[0].amountCents, q.total, channel, 'pending',
      monthStart(startMonth), monthEnd(addMonths(startMonth, months - 1)),
      idempotencyKey, nowIso()
    )

  return orderView(db.prepare('SELECT * FROM orders WHERE id = ?').get(id))
}

export function orderView(o, paidTo = undefined) {
  return {
    id: o.id,
    spaceId: o.space_id,
    customerRef: o.customer_ref,
    months: o.months,
    unitCents: o.unit_cents,
    amountCents: o.amount_cents,
    channel: o.channel,
    status: o.status,
    periodStart: o.period_start,
    periodEnd: o.period_end,
    createdAt: o.created_at,
    paidAt: o.paid_at,
    ...(paidTo !== undefined ? { paidTo } : {})
  }
}

/** 支付回调：幂等，重复回调不会重复生效 */
export function markPaid(db, orderId) {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)
  if (!o) throw httpError(404, '订单不存在')
  if (o.status === 'paid') return { order: orderView(o), alreadyPaid: true }
  if (o.status !== 'pending') throw httpError(409, `订单状态是 ${o.status}，不能支付`)

  db.prepare("UPDATE orders SET status='paid', paid_at=? WHERE id=?").run(nowIso(), orderId)
  return { order: orderView(db.prepare('SELECT * FROM orders WHERE id=?').get(orderId)), alreadyPaid: false }
}

export function listOrders(db, { spaceId, customerRef, status, limit = 50 } = {}) {
  const where = []
  const args = []
  if (spaceId) { where.push('space_id = ?'); args.push(spaceId) }
  if (customerRef) { where.push('customer_ref = ?'); args.push(customerRef) }
  if (status) { where.push('status = ?'); args.push(status) }
  const sql = `SELECT * FROM orders ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY created_at DESC LIMIT ?`
  return db.prepare(sql).all(...args, limit).map((o) => orderView(o))
}

export function refundableCents(db, spaceId) {
  const row = db.prepare(`SELECT COALESCE(SUM(amount_cents),0) AS s FROM orders
                          WHERE space_id = ? AND status = 'paid'`).get(spaceId)
  return row.s
}

export { priceFor }
