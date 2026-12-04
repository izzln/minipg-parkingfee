import { nowIso, uuid, monthOf } from '../db.js'
import { httpError } from '../auth.js'
import { priceFor } from './pricing.js'

export function paidToOf(db, spaceId) {
  const row = db.prepare("SELECT MAX(period_end) AS d FROM orders WHERE space_id = ? AND status = 'paid'").get(spaceId)
  return row && row.d ? row.d : null
}

export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function vehiclesOf(db, spaceId) {
  return db.prepare('SELECT * FROM vehicles WHERE space_id = ? ORDER BY is_primary DESC, created_at')
    .all(spaceId)
    .map((v) => ({ id: v.id, plate: v.plate, isPrimary: !!v.is_primary }))
}

/** 场地列表：一共多少、分出去多少、欠费多少 */
export function venueOverview(db) {
  const venues = db.prepare('SELECT * FROM venues ORDER BY id').all()
  const t = today()
  const thisMonth = monthOf()

  return venues.map((v) => {
    const counts = db.prepare(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) AS assigned
      FROM spaces WHERE venue_id = ?
    `).get(v.id)

    const rows = db.prepare(`
      SELECT s.id, s.status,
             (SELECT MAX(period_end) FROM orders o WHERE o.space_id = s.id AND o.status = 'paid') AS paid_to
      FROM spaces s WHERE s.venue_id = ?
    `).all(v.id)

    const overdue = rows.filter((r) => r.status === 'assigned' && (!r.paid_to || r.paid_to < t)).length
    const current = rows.filter((r) => r.paid_to && r.paid_to >= t).length

    return {
      id: v.id,
      name: v.name,
      address: v.address,
      capacity: v.capacity,
      total: counts.total,
      assigned: counts.assigned || 0,
      vacant: counts.total - (counts.assigned || 0),
      overdue,
      active: current,
      priceCents: priceFor(db, v.id, thisMonth)
    }
  })
}

/** 场地详情：车位列表 + 客户 + 缴到几月 */
export async function venueDetail(db, adapters, venueId) {
  const venue = db.prepare('SELECT * FROM venues WHERE id = ?').get(venueId)
  if (!venue) throw httpError(404, '场地不存在')

  const spaces = db.prepare('SELECT * FROM spaces WHERE venue_id = ? ORDER BY code').all(venueId)
  const t = today()
  const cache = new Map()

  const list = []
  for (const s of spaces) {
    let customer = null
    if (s.customer_ref) {
      if (!cache.has(s.customer_ref)) cache.set(s.customer_ref, await adapters.customers.get(s.customer_ref))
      customer = cache.get(s.customer_ref)
    }
    const paidTo = paidToOf(db, s.id)
    list.push({
      id: s.id,
      code: s.code,
      status: s.status,
      customerRef: s.customer_ref,
      customerName: customer ? customer.name : null,
      customerPhone: customer ? customer.phone : null,
      companyRef: s.company_ref,
      companyName: customer ? customer.companyName : null,
      payerType: s.payer_type,
      paidTo,
      overdue: s.status === 'assigned' && (!paidTo || paidTo < t),
      vehicles: vehiclesOf(db, s.id),
      note: s.note
    })
  }

  return {
    venue: {
      id: venue.id,
      name: venue.name,
      address: venue.address,
      capacity: venue.capacity,
      priceCents: priceFor(db, venue.id, monthOf())
    },
    spaces: list
  }
}

export function getSpace(db, spaceId) {
  const s = db.prepare('SELECT * FROM spaces WHERE id = ?').get(spaceId)
  if (!s) throw httpError(404, '车位不存在')
  return s
}

export async function assignSpace(db, adapters, { spaceId, customerRef, payerType = 'person' }) {
  const space = getSpace(db, spaceId)
  if (space.status === 'assigned' && space.customer_ref !== customerRef) {
    throw httpError(409, '这个车位已经分给别人了，先释放')
  }
  const customer = await adapters.customers.get(customerRef)
  if (!customer) throw httpError(404, '客户在外部系统里查不到')

  db.prepare(`UPDATE spaces SET status='assigned', customer_ref=?, company_ref=?, payer_type=?, assigned_at=?
              WHERE id=?`)
    .run(customerRef, customer.companyRef, payerType, space.assigned_at || nowIso(), spaceId)
  return { spaceId, customerRef, payerType }
}

export function releaseSpace(db, { spaceId }) {
  getSpace(db, spaceId)
  db.prepare(`UPDATE spaces SET status='vacant', customer_ref=NULL, company_ref=NULL,
              payer_type='person', assigned_at=NULL WHERE id=?`).run(spaceId)
  // 释放后必须把车牌摘掉，否则牌还占着，别的车位绑不上
  db.prepare('DELETE FROM vehicles WHERE space_id = ?').run(spaceId)
  return { spaceId }
}

export function setPayerType(db, { spaceId, payerType }) {
  getSpace(db, spaceId)
  if (!['person', 'company'].includes(payerType)) throw httpError(400, 'payerType 只能是 person 或 company')
  db.prepare('UPDATE spaces SET payer_type = ? WHERE id = ?').run(payerType, spaceId)
  return { spaceId, payerType }
}

export function normalizePlate(input) {
  return String(input || '').replace(/[·\s]/g, '').toUpperCase()
}

export function addVehicle(db, { spaceId, plate, isPrimary = false }) {
  const space = getSpace(db, spaceId)
  if (space.status !== 'assigned') throw httpError(409, '车位还没分配，不能绑车牌')

  const p = normalizePlate(plate)
  if (p.length < 7) throw httpError(400, '车牌格式不对')

  const taken = db.prepare('SELECT space_id FROM vehicles WHERE plate = ?').get(p)
  if (taken && taken.space_id !== spaceId) throw httpError(409, '这个车牌已经绑在别的车位上了')

  const hasPrimary = db.prepare('SELECT 1 FROM vehicles WHERE space_id = ? AND is_primary = 1').get(spaceId)
  db.prepare('INSERT INTO vehicles(id,space_id,plate,is_primary,created_at) VALUES (?,?,?,?,?)')
    .run(uuid(), spaceId, p, isPrimary || !hasPrimary ? 1 : 0, nowIso())
  return { spaceId, plate: p }
}

export function removeVehicle(db, { spaceId, plate }) {
  const p = normalizePlate(plate)
  const info = db.prepare('DELETE FROM vehicles WHERE space_id = ? AND plate = ?').run(spaceId, p)
  if (info.changes === 0) throw httpError(404, '这个车位下没有这张车牌')
  const left = db.prepare('SELECT 1 FROM vehicles WHERE space_id = ? AND is_primary = 1').get(spaceId)
  if (!left) {
    db.prepare(`UPDATE vehicles SET is_primary = 1
                WHERE space_id = ? AND id = (SELECT id FROM vehicles WHERE space_id = ? ORDER BY created_at LIMIT 1)`)
      .run(spaceId, spaceId)
  }
  return { spaceId, plate: p }
}
