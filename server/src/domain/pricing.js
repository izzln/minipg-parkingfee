import { monthOf, addMonths, nowIso } from '../db.js'
import { httpError } from '../auth.js'

export const DEFAULT_PRICE_CENTS = 45000

/** 某场地某月的价格：取 <= 该月的最近一条，没有就落到默认价 */
export function priceFor(db, venueId, month) {
  const row = db.prepare(`SELECT amount_cents FROM venue_prices
                          WHERE venue_id = ? AND month <= ?
                          ORDER BY month DESC LIMIT 1`).get(venueId, month)
  return row ? row.amount_cents : DEFAULT_PRICE_CENTS
}

export function listPrices(db, venueId) {
  const rows = db.prepare('SELECT * FROM venue_prices WHERE venue_id = ? ORDER BY month').all(venueId)
  if (!rows.length) {
    const m = monthOf()
    return [
      { month: m, amountCents: DEFAULT_PRICE_CENTS, editable: true },
      { month: addMonths(m, 1), amountCents: DEFAULT_PRICE_CENTS, editable: true }
    ]
  }
  const cur = monthOf()
  const next = addMonths(cur, 1)
  return rows.map((r) => ({
    month: r.month,
    amountCents: r.amount_cents,
    editable: r.month === cur || r.month === next,
    updatedAt: r.updated_at
  }))
}

/** 只允许调本月和下月：历史月份已经结过账，改了回去对不上 */
export function setPrice(db, { venueId, month, amountCents, staffId }) {
  const cur = monthOf()
  const next = addMonths(cur, 1)
  if (month !== cur && month !== next) {
    throw httpError(400, '只能调整本月或下月的价格')
  }
  if (!Number.isInteger(amountCents) || amountCents < 0) {
    throw httpError(400, '价格必须是非负整数（单位：分）')
  }
  const exists = db.prepare('SELECT 1 FROM venues WHERE id = ?').get(venueId)
  if (!exists) throw httpError(404, '场地不存在')

  db.prepare(`INSERT INTO venue_prices(venue_id,month,amount_cents,updated_by,updated_at)
              VALUES (?,?,?,?,?)
              ON CONFLICT(venue_id,month) DO UPDATE SET
                amount_cents=excluded.amount_cents,
                updated_by=excluded.updated_by,
                updated_at=excluded.updated_at`)
    .run(venueId, month, amountCents, staffId, nowIso())
  return { venueId, month, amountCents }
}

/** 一个连续区间的总价：逐月取价再求和，跨月调价也能算对 */
export function quote(db, venueId, startMonth, months) {
  let total = 0
  const breakdown = []
  for (let i = 0; i < months; i++) {
    const m = addMonths(startMonth, i)
    const amt = priceFor(db, venueId, m)
    breakdown.push({ month: m, amountCents: amt })
    total += amt
  }
  return { total, breakdown }
}
