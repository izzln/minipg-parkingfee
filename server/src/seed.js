/**
 * 演示数据。生成的量按「一个园区三个库」来，够看统计和翻页。
 * 生产环境不该跑这个文件——真实数据来自外部系统。
 */
import { openDb, tx, nowIso, uuid, monthOf, addMonths, monthStart, monthEnd } from './db.js'

const COMPANIES = [
  { ref: 'co-001', name: '上海岸线科技有限公司', taxNo: '91310115MA1K2X7D9Q', contact: '021-5800 1234' },
  { ref: 'co-002', name: '云枢数据科技（上海）有限公司', taxNo: '91310115MA1K9B2L3K', contact: '021-5800 5678' },
  { ref: 'co-003', name: '恒澜设计事务所', taxNo: '91310104MA1FL2Q81X', contact: '021-6400 2211' }
]

const SURNAMES = ['张', '王', '李', '赵', '陈', '刘', '杨', '黄', '周', '吴', '徐', '孙', '马', '朱', '胡', '郭', '何', '林']
const GIVENS = ['明', '伟', '静', '磊', '萍', '强', '娜', '军', '敏', '涛', '秀英', '建国', '雪', '鹏', '芳', '斌']

const VENUES = [
  { id: 'v1', name: '张江科学城 · 3号地库', address: '浦东新区张江路 88 号 B2', capacity: 60, prefix: 'B2', assigned: 48 },
  { id: 'v2', name: '张江科学城 · 2号地库', address: '浦东新区张江路 88 号 B1', capacity: 40, prefix: 'B1', assigned: 22 },
  { id: 'v3', name: '金桥研发园 · A库', address: '浦东新区金桥路 1000 号 A 区', capacity: 30, prefix: 'A', assigned: 9 }
]

function prng(seed) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

function plate(rnd) {
  const prov = '沪'
  const letter = 'ABCDEFGHJKLMN'
  const chars = '0123456789ABCDEFGHJKLMN'
  let out = prov + letter[Math.floor(rnd() * letter.length)]
  for (let i = 0; i < 5; i++) out += chars[Math.floor(rnd() * chars.length)]
  return out
}

export function seed(db, { reset = false, customers = 60 } = {}) {
  if (reset) {
    for (const t of ['login_tickets', 'sessions', 'staff', 'invoices', 'invoice_profiles', 'refunds', 'orders', 'venue_prices', 'vehicles', 'spaces', 'venues', 'ext_invoice_profiles', 'ext_customers', 'ext_companies', 'audit_logs']) {
      db.exec(`DELETE FROM ${t}`)
    }
  }

  const existing = db.prepare('SELECT COUNT(*) AS n FROM venues').get().n
  if (existing && !reset) return { skipped: true }

  const rnd = prng(20261203)
  const now = nowIso()
  const thisMonth = monthOf()
  const nextMonth = addMonths(thisMonth, 1)

  tx(db, () => {
    for (const c of COMPANIES) {
      db.prepare('INSERT INTO ext_companies(ref,name,tax_no,contact) VALUES (?,?,?,?)').run(c.ref, c.name, c.taxNo, c.contact)
    }

    const cust = []
    for (let i = 0; i < customers; i++) {
      const ref = 'c-' + String(i + 1).padStart(3, '0')
      const name = SURNAMES[i % SURNAMES.length] + GIVENS[(i * 3) % GIVENS.length]
      const company = COMPANIES[i % COMPANIES.length]
      const phone = '138' + String(10000000 + Math.floor(rnd() * 89999999)).slice(0, 8)
      db.prepare('INSERT INTO ext_customers(ref,name,phone,company_ref,company_name) VALUES (?,?,?,?,?)')
        .run(ref, name, phone, company.ref, company.name)
      cust.push({ ref, name, phone, companyRef: company.ref, companyName: company.name })
    }

    let ci = 0
    for (const v of VENUES) {
      db.prepare('INSERT INTO venues(id,name,address,capacity,created_at) VALUES (?,?,?,?,?)')
        .run(v.id, v.name, v.address, v.capacity, now)

      for (const m of [thisMonth, nextMonth]) {
        db.prepare('INSERT INTO venue_prices(venue_id,month,amount_cents,updated_by,updated_at) VALUES (?,?,?,?,?)')
          .run(v.id, m, 45000, 'seed', now)
      }

      for (let i = 0; i < v.capacity; i++) {
        const id = uuid()
        const code = v.prefix + '-' + String(i + 1).padStart(3, '0')
        const assigned = i < v.assigned
        const customer = assigned ? cust[ci % cust.length] : null
        if (assigned) ci++

        db.prepare(`INSERT INTO spaces(id,venue_id,code,status,customer_ref,company_ref,payer_type,assigned_at)
                    VALUES (?,?,?,?,?,?,?,?)`)
          .run(
            id, v.id, code,
            assigned ? 'assigned' : 'vacant',
            customer ? customer.ref : null,
            customer ? customer.companyRef : null,
            customer && i % 3 === 0 ? 'company' : 'person',
            assigned ? now : null
          )

        if (!assigned) continue

        // 一到两张车牌，第二张是偶尔来的车
        db.prepare('INSERT INTO vehicles(id,space_id,plate,is_primary,created_at) VALUES (?,?,?,?,?)')
          .run(uuid(), id, plate(rnd), 1, now)
        if (rnd() > 0.85) {
          db.prepare('INSERT INTO vehicles(id,space_id,plate,is_primary,created_at) VALUES (?,?,?,?,?)')
            .run(uuid(), id, plate(rnd), 0, now)
        }

        // 缴费情况分三档：欠费、当月、已缴 1–3 个月
        const roll = rnd()
        if (roll < 0.12) continue // 从来没交过

        let monthsPaid = 1
        let startMonth = thisMonth
        if (roll > 0.75) {
          monthsPaid = 1 + Math.floor(rnd() * 3)
        } else if (roll < 0.3) {
          monthsPaid = 1
          startMonth = addMonths(thisMonth, -2) // 早就过期了
        }

        const endMonth = addMonths(startMonth, monthsPaid - 1)
        db.prepare(`INSERT INTO orders(id,space_id,customer_ref,months,unit_cents,amount_cents,channel,status,period_start,period_end,created_at,paid_at)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
          .run(
            uuid(), id, customer.ref, monthsPaid, 45000, 45000 * monthsPaid,
            rnd() > 0.25 ? 'wechat' : 'alipay',
            'paid', monthStart(startMonth), monthEnd(endMonth), now, now
          )
      }
    }

    // 待审核的发票信息
    const pend = db.prepare('SELECT id,customer_ref FROM spaces WHERE status=? ORDER BY code LIMIT 3').all('assigned')
    for (const s of pend) {
      db.prepare(`INSERT INTO invoice_profiles(id,customer_ref,kind,title,tax_no,delivery,email,status,submitted_at)
                  VALUES (?,?,?,?,?,?,?,?,?)`)
        .run(uuid(), s.customer_ref, 'company', '上海岸线科技有限公司', '91310115MA1K2X7D9Q', 'wechat_card', '', 'pending', now)
    }

    // 待财务审核的退款
    const paidOrders = db.prepare('SELECT * FROM orders WHERE status=? ORDER BY created_at LIMIT 2').all('paid')
    for (const o of paidOrders) {
      db.prepare(`INSERT INTO refunds(id,order_id,space_id,customer_ref,amount_cents,reason,initiator,status,created_at)
                  VALUES (?,?,?,?,?,?,?,?,?)`)
        .run(uuid(), o.id, o.space_id, o.customer_ref, o.amount_cents, '车位转让，申请退剩余月费', 'customer', 'pending_finance', now)
    }

    db.prepare('INSERT INTO audit_logs(actor,action,target_type,target_id,payload,created_at) VALUES (?,?,?,?,?,?)')
      .run('system', 'seed', 'db', '', JSON.stringify({ venues: VENUES.length }), now)
  })

  return { skipped: false }
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const db = openDb()
  const out = seed(db, { reset: process.argv.includes('--reset') })
  console.log(out.skipped ? '已有数据，跳过（加 --reset 重建）' : '演示数据已写入')
}
