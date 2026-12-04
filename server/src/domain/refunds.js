import { nowIso, uuid } from '../db.js'
import { httpError } from '../auth.js'

/**
 * 退款：客户在小程序申请，或者管理员代客户发起；都由财务审。
 * 审核通过 = 钱已退（示例环境没有真实支付通道，所以不做「先通过后打款」两步）。
 */
export function createRefund(db, { orderId, reason = '', initiator, staffId = null }) {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)
  if (!o) throw httpError(404, '订单不存在')
  if (o.status !== 'paid') throw httpError(409, '只有已支付的订单能申请退款')

  const pending = db.prepare("SELECT 1 FROM refunds WHERE order_id = ? AND status = 'pending_finance'").get(orderId)
  if (pending) throw httpError(409, '这笔订单已经有一笔退款在审核中')

  const id = uuid()
  db.prepare(`INSERT INTO refunds(id,order_id,space_id,customer_ref,amount_cents,reason,initiator,initiator_staff_id,status,created_at)
              VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(id, o.id, o.space_id, o.customer_ref, o.amount_cents, reason, initiator, staffId, 'pending_finance', nowIso())
  return getRefund(db, id)
}

export function getRefund(db, id) {
  const r = db.prepare('SELECT * FROM refunds WHERE id = ?').get(id)
  if (!r) throw httpError(404, '退款单不存在')
  return refine(db, r)
}

export function listRefunds(db, { status = null, spaceId = null, limit = 100 } = {}) {
  const where = []
  const args = []
  if (status) { where.push('status = ?'); args.push(status) }
  if (spaceId) { where.push('space_id = ?'); args.push(spaceId) }
  const sql = `SELECT * FROM refunds ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY created_at DESC LIMIT ?`
  return db.prepare(sql).all(...args, limit).map((r) => refine(db, r))
}

function refine(db, r) {
  const space = db.prepare('SELECT code, venue_id FROM spaces WHERE id = ?').get(r.space_id)
  const order = db.prepare('SELECT period_start, period_end, channel FROM orders WHERE id = ?').get(r.order_id)
  return {
    id: r.id,
    orderId: r.order_id,
    spaceId: r.space_id,
    spaceCode: space ? space.code : null,
    venueId: space ? space.venue_id : null,
    customerRef: r.customer_ref,
    amountCents: r.amount_cents,
    reason: r.reason,
    initiator: r.initiator,
    initiatorStaffId: r.initiator_staff_id,
    status: r.status,
    createdAt: r.created_at,
    reviewedBy: r.reviewed_by,
    reviewedAt: r.reviewed_at,
    remark: r.remark,
    periodStart: order ? order.period_start : null,
    periodEnd: order ? order.period_end : null,
    channel: order ? order.channel : null
  }
}

export function reviewRefund(db, id, { decision, remark = '', staffId }) {
  const r = db.prepare('SELECT * FROM refunds WHERE id = ?').get(id)
  if (!r) throw httpError(404, '退款单不存在')
  if (r.status !== 'pending_finance') throw httpError(409, '这张退款单已经处理过了')
  if (!['approve', 'reject'].includes(decision)) throw httpError(400, 'decision 只能是 approve 或 reject')

  if (decision === 'approve') {
    db.prepare("UPDATE refunds SET status='refunded', reviewed_by=?, reviewed_at=?, remark=? WHERE id=?")
      .run(staffId, nowIso(), remark, id)
    // 订单退回，缴至日期会跟着重算（MAX(period_end) 只算 paid 的）
    db.prepare("UPDATE orders SET status='refunded' WHERE id=?").run(r.order_id)
  } else {
    db.prepare("UPDATE refunds SET status='rejected', reviewed_by=?, reviewed_at=?, remark=? WHERE id=?")
      .run(staffId, nowIso(), remark, id)
  }
  return getRefund(db, id)
}
