/**
 * 扫码登录 / 邀请 / 超管绑定。
 *
 * 现在没有接微信，扫码这件事由 POST /api/admin/auth/scan 模拟。
 * 上线时把「模拟扫码」换成微信 OAuth 回调即可，票据状态机不用动：
 *   1. 控制台生成 ticket（purpose = bind_super | invite | login）
 *   2. 二维码内容指向微信授权页，state = ticketId
 *   3. 微信回调带上 code + state，后端换 openid，再调 scanTicket()
 */
import { nowIso, uuid } from './db.js'

const TICKET_TTL = 5 * 60 * 1000
const SESSION_TTL = 7 * 24 * 3600 * 1000

export function hasSuperAdmin(db) {
  return !!db.prepare("SELECT id FROM staff WHERE role='super' AND status='active' LIMIT 1").get()
}

export function createTicket(db, { purpose, role = null, staffId = null }) {
  const id = uuid()
  const createdAt = nowIso()
  const expiresAt = new Date(Date.now() + TICKET_TTL).toISOString()
  db.prepare(`INSERT INTO login_tickets(id,purpose,role,staff_id,status,created_at,expires_at)
              VALUES (?,?,?,?,?,?,?)`)
    .run(id, purpose, role, staffId, 'pending', createdAt, expiresAt)
  return {
    id,
    purpose,
    status: 'pending',
    expiresAt,
    // 真实环境这里换成 https://open.weixin.qq.com/connect/oauth2/authorize?...&state=<id>
    url: `/admin/scan?t=${id}`
  }
}

export function getTicket(db, id) {
  const t = db.prepare('SELECT * FROM login_tickets WHERE id = ?').get(id)
  if (!t) return null
  if (t.status === 'pending' && t.expires_at < nowIso()) {
    db.prepare("UPDATE login_tickets SET status='expired' WHERE id=?").run(id)
    t.status = 'expired'
  }
  return t
}

export function ticketView(t) {
  return { id: t.id, purpose: t.purpose, status: t.status, role: t.role, expiresAt: t.expires_at }
}

/**
 * 扫码事件。返回 { token, staff } 或抛错。
 */
export function scanTicket(db, { ticketId, openid, name = '' }) {
  const t = getTicket(db, ticketId)
  if (!t) throw httpError(404, '票据不存在')
  if (t.status !== 'pending') throw httpError(409, `票据已${t.status === 'consumed' ? '使用' : '过期'}`)
  if (!openid) throw httpError(400, '缺少 openid')

  let staff
  if (t.purpose === 'bind_super') {
    if (hasSuperAdmin(db)) throw httpError(409, '超级管理员已绑定，不能再绑')
    staff = {
      id: uuid(),
      role: 'super',
      name: name || '超级管理员'
    }
    db.prepare(`INSERT INTO staff(id,openid,name,role,status,activated_at,created_at)
                VALUES (?,?,?,?,?,?,?)`)
      .run(staff.id, openid, staff.name, 'super', 'active', nowIso(), nowIso())
  } else if (t.purpose === 'invite') {
    const invited = db.prepare('SELECT * FROM staff WHERE id = ?').get(t.staff_id)
    if (!invited) throw httpError(404, '被邀请的员工不存在')
    if (invited.status !== 'invited') throw httpError(409, '邀请已被使用')
    const taken = db.prepare('SELECT id FROM staff WHERE openid = ?').get(openid)
    if (taken && taken.id !== invited.id) throw httpError(409, '这个微信号已经绑定了另一个员工')
    db.prepare(`UPDATE staff SET openid=?, status='active', activated_at=? WHERE id=?`)
      .run(openid, nowIso(), invited.id)
    staff = { ...invited, openid, status: 'active', role: invited.role }
  } else {
    staff = db.prepare('SELECT * FROM staff WHERE openid = ?').get(openid)
    if (!staff) throw httpError(403, '这个微信号还不是员工，请让管理员先邀请')
    if (staff.status !== 'active') throw httpError(403, '账号已被停用')
  }

  db.prepare("UPDATE login_tickets SET status='consumed', openid=? WHERE id=?").run(openid, t.id)
  const session = createSession(db, staff.id)
  audit(db, staff.id, 'staff.login', 'staff', staff.id, { purpose: t.purpose })
  return { token: session.token, staff: publicStaff(staff) }
}

export function createSession(db, staffId) {
  const token = uuid().replace(/-/g, '')
  const createdAt = nowIso()
  const expiresAt = new Date(Date.now() + SESSION_TTL).toISOString()
  db.prepare('INSERT INTO sessions(token,staff_id,created_at,expires_at) VALUES (?,?,?,?)')
    .run(token, staffId, createdAt, expiresAt)
  return { token, expiresAt }
}

export function authenticate(db, token) {
  if (!token) return null
  const row = db.prepare(`SELECT s.*, st.id AS staff_id2, st.name, st.role, st.status AS staff_status
                          FROM sessions s JOIN staff st ON st.id = s.staff_id
                          WHERE s.token = ?`).get(token)
  if (!row) return null
  if (row.expires_at < nowIso()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
    return null
  }
  if (row.staff_status !== 'active') return null
  return { id: row.staff_id2, name: row.name, role: row.role }
}

export function publicStaff(s) {
  return {
    id: s.id,
    name: s.name,
    role: s.role,
    status: s.status,
    openid: s.openid || null,
    phone: s.phone || null,
    invitedAt: s.invited_at || null,
    activatedAt: s.activated_at || null
  }
}

export function audit(db, actor, action, targetType = '', targetId = '', payload = null) {
  db.prepare('INSERT INTO audit_logs(actor,action,target_type,target_id,payload,created_at) VALUES (?,?,?,?,?,?)')
    .run(actor, action, targetType, targetId, payload ? JSON.stringify(payload) : null, nowIso())
}

export function httpError(status, message) {
  const err = new Error(message)
  err.status = status
  return err
}
