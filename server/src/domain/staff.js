import { nowIso, uuid } from '../db.js'
import { httpError, createTicket, publicStaff } from '../auth.js'

const ROLES = ['admin', 'finance']

export function listStaff(db) {
  return db.prepare('SELECT * FROM staff ORDER BY created_at').all().map(publicStaff)
}

/** 邀请：先建一个 invited 的员工，再发一张票据。对方扫码后才 active。 */
export function inviteStaff(db, { role, name = '', phone = '', invitedBy }) {
  if (!ROLES.includes(role)) throw httpError(400, 'role 只能是 admin 或 finance')
  const id = uuid()
  db.prepare(`INSERT INTO staff(id,name,phone,role,status,invited_by,invited_at,created_at)
              VALUES (?,?,?,?,?,?,?,?)`)
    .run(id, name, phone, role, 'invited', invitedBy, nowIso(), nowIso())

  const ticket = createTicket(db, { purpose: 'invite', role, staffId: id })
  return { staffId: id, role, ticket }
}

export function updateStaff(db, id, { status, role }) {
  const s = db.prepare('SELECT * FROM staff WHERE id = ?').get(id)
  if (!s) throw httpError(404, '员工不存在')
  if (s.role === 'super' && status === 'disabled') throw httpError(409, '不能停用超级管理员')
  if (role && !ROLES.includes(role)) throw httpError(400, 'role 只能是 admin 或 finance')
  if (status && !['active', 'disabled'].includes(status)) throw httpError(400, 'status 只能是 active 或 disabled')

  if (role) db.prepare('UPDATE staff SET role=? WHERE id=?').run(role, id)
  if (status) {
    db.prepare('UPDATE staff SET status=? WHERE id=?').run(status, id)
    if (status === 'disabled') db.prepare('DELETE FROM sessions WHERE staff_id=?').run(id)
  }
  return publicStaff(db.prepare('SELECT * FROM staff WHERE id = ?').get(id))
}

export function revokeSessions(db, staffId) {
  db.prepare('DELETE FROM sessions WHERE staff_id = ?').run(staffId)
}
