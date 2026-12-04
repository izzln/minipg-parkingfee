import { nowIso, uuid } from '../db.js'
import { httpError } from '../auth.js'

/**
 * 开票信息：客户提交后是 pending，管理员确认才 approved。
 * 只有 approved 的抬头能开票——这是为了避免客户把抬头改成别人的。
 */
export function submitProfile(db, { customerRef, kind, title, taxNo = '', delivery = 'wechat_card', email = '' }) {
  if (!customerRef) throw httpError(400, '缺少 customerRef')
  if (!['person', 'company'].includes(kind)) throw httpError(400, 'kind 只能是 person 或 company')
  if (!title || !title.trim()) throw httpError(400, '抬头不能为空')
  if (kind === 'company' && !/^[0-9A-Z]{15,20}$/.test(String(taxNo).trim())) {
    throw httpError(400, '单位抬头需要合法的纳税人识别号')
  }
  if (delivery === 'email' && !/^\S+@\S+\.\S+$/.test(email)) throw httpError(400, '选了邮箱接收就要填邮箱')

  // 同一客户同时只保留一条待审的，避免管理员看到一堆重复
  db.prepare("DELETE FROM invoice_profiles WHERE customer_ref = ? AND status = 'pending'").run(customerRef)

  const id = uuid()
  db.prepare(`INSERT INTO invoice_profiles(id,customer_ref,kind,title,tax_no,delivery,email,status,submitted_at)
              VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(id, customerRef, kind, title.trim(), String(taxNo).trim(), delivery, email, 'pending', nowIso())
  return profileView(db.prepare('SELECT * FROM invoice_profiles WHERE id = ?').get(id))
}

export function profileView(p) {
  return {
    id: p.id,
    customerRef: p.customer_ref,
    kind: p.kind,
    title: p.title,
    taxNo: p.tax_no,
    delivery: p.delivery,
    email: p.email,
    status: p.status,
    submittedAt: p.submitted_at,
    reviewedBy: p.reviewed_by,
    reviewedAt: p.reviewed_at,
    rejectReason: p.reject_reason
  }
}

export function listProfiles(db, { status = null, customerRef = null, limit = 100 } = {}) {
  const where = []
  const args = []
  if (status) { where.push('status = ?'); args.push(status) }
  if (customerRef) { where.push('customer_ref = ?'); args.push(customerRef) }
  const sql = `SELECT * FROM invoice_profiles ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY submitted_at DESC LIMIT ?`
  return db.prepare(sql).all(...args, limit).map(profileView)
}

export function approvedProfile(db, customerRef) {
  return db.prepare("SELECT * FROM invoice_profiles WHERE customer_ref = ? AND status = 'approved' ORDER BY reviewed_at DESC LIMIT 1")
    .get(customerRef)
}

export async function reviewProfile(db, adapters, id, { decision, reason = '', staffId }) {
  const p = db.prepare('SELECT * FROM invoice_profiles WHERE id = ?').get(id)
  if (!p) throw httpError(404, '开票信息不存在')
  if (p.status !== 'pending') throw httpError(409, '这条开票信息已经审过了')
  if (!['approve', 'reject'].includes(decision)) throw httpError(400, 'decision 只能是 approve 或 reject')

  if (decision === 'approve') {
    // 同一客户旧的已通过抬头作废，保持只有一条生效
    db.prepare(`UPDATE invoice_profiles SET status='rejected', reject_reason='被新的抬头替代', reviewed_at=?
                WHERE customer_ref=? AND status='approved'`).run(nowIso(), p.customer_ref)
    db.prepare(`UPDATE invoice_profiles SET status='approved', reviewed_by=?, reviewed_at=? WHERE id=?`)
      .run(staffId, nowIso(), id)
    // 写回外部系统：开发阶段写本地镜像表，上线后走 HTTP
    await adapters.invoiceProfiles.upsert(p.customer_ref, {
      kind: p.kind, title: p.title, taxNo: p.tax_no, delivery: p.delivery, email: p.email
    })
  } else {
    db.prepare(`UPDATE invoice_profiles SET status='rejected', reviewed_by=?, reviewed_at=?, reject_reason=? WHERE id=?`)
      .run(staffId, nowIso(), reason || '管理员驳回', id)
  }
  return profileView(db.prepare('SELECT * FROM invoice_profiles WHERE id = ?').get(id))
}

export function issueInvoice(db, { customerRef, orderId = null, amountCents = null }) {
  const profile = approvedProfile(db, customerRef)
  if (!profile) throw httpError(409, '没有审核通过的开票信息，先提交并等管理员确认')

  let amount = amountCents
  let order = null
  if (orderId) {
    order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)
    if (!order) throw httpError(404, '订单不存在')
    if (order.customer_ref !== customerRef) throw httpError(403, '订单不属于这个客户')
    if (order.status !== 'paid') throw httpError(409, '只有已支付的订单能开票')
    const dup = db.prepare('SELECT 1 FROM invoices WHERE order_id = ?').get(orderId)
    if (dup) throw httpError(409, '这笔订单已经开过票了')
    amount = order.amount_cents
  }
  if (!amount || amount <= 0) throw httpError(400, '开票金额不对')

  const id = uuid()
  db.prepare(`INSERT INTO invoices(id,order_id,customer_ref,profile_id,amount_cents,status,created_at)
              VALUES (?,?,?,?,?,?,?)`)
    .run(id, orderId, customerRef, profile.id, amount, 'requested', nowIso())

  return invoiceView(db.prepare('SELECT * FROM invoices WHERE id = ?').get(id))
}

function invoiceView(i) {
  return {
    id: i.id,
    orderId: i.order_id,
    customerRef: i.customer_ref,
    profileId: i.profile_id,
    amountCents: i.amount_cents,
    status: i.status,
    externalId: i.external_id,
    createdAt: i.created_at,
    issuedAt: i.issued_at
  }
}

export function listInvoices(db, { customerRef = null, limit = 100 } = {}) {
  const sql = customerRef
    ? 'SELECT * FROM invoices WHERE customer_ref = ? ORDER BY created_at DESC LIMIT ?'
    : 'SELECT * FROM invoices ORDER BY created_at DESC LIMIT ?'
  return (customerRef ? db.prepare(sql).all(customerRef, limit) : db.prepare(sql).all(limit)).map(invoiceView)
}
