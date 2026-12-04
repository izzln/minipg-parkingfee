import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/server.js'

let server, base, app

before(async () => {
  app = createApp({ dbPath: ':memory:' })
  server = app.server
  await new Promise((r) => server.listen(0, r))
  base = 'http://127.0.0.1:' + server.address().port
})

after(() => new Promise((r) => server.close(r)))

async function call(method, path, { body, token, customer } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: 'Bearer ' + token } : {}),
      ...(customer ? { 'x-customer-ref': customer } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

let superToken

test('健康检查', async () => {
  const { status, data } = await call('GET', '/api/health')
  assert.equal(status, 200)
  assert.equal(data.adapterMode, 'local')
})

test('一开始没有超管，扫码后绑定成功', async () => {
  const boot = await call('GET', '/api/admin/bootstrap')
  assert.equal(boot.data.needsSuper, true)

  const t = await call('POST', '/api/admin/auth/tickets', { body: { purpose: 'bind_super' } })
  assert.equal(t.status, 200)
  assert.match(t.data.url, /^\/admin\/scan\?t=/)

  const scan = await call('POST', '/api/admin/auth/scan', {
    body: { ticketId: t.data.id, openid: 'openid-super', name: '王工' }
  })
  assert.equal(scan.status, 200)
  assert.equal(scan.data.staff.role, 'super')
  superToken = scan.data.token

  const again = await call('GET', '/api/admin/bootstrap')
  assert.equal(again.data.needsSuper, false)
})

test('超管已存在时不能再绑', async () => {
  const t = await call('POST', '/api/admin/auth/tickets', { body: { purpose: 'bind_super' } })
  assert.equal(t.status, 409)
})

test('同一个微信扫码登录', async () => {
  const t = await call('POST', '/api/admin/auth/tickets', { body: { purpose: 'login' } })
  const scan = await call('POST', '/api/admin/auth/scan', {
    body: { ticketId: t.data.id, openid: 'openid-super' }
  })
  assert.equal(scan.status, 200)
  assert.equal(scan.data.staff.role, 'super')

  const me = await call('GET', '/api/admin/me', { token: scan.data.token })
  assert.equal(me.data.role, 'super')
})

test('没登录看不到场地', async () => {
  const r = await call('GET', '/api/admin/venues')
  assert.equal(r.status, 401)
})

test('场地概览有统计', async () => {
  const { data } = await call('GET', '/api/admin/venues', { token: superToken })
  assert.equal(data.length, 3)
  const v1 = data.find((v) => v.id === 'v1')
  assert.equal(v1.total, 60)
  assert.equal(v1.assigned, 48)
  assert.equal(v1.vacant, 12)
  assert.equal(v1.overdue > 0, true)
})

test('只能改本月和下月的价格', async () => {
  const venues = (await call('GET', '/api/admin/venues', { token: superToken })).data
  const months = (await call('GET', '/api/admin/venues/v1/prices', { token: superToken })).data
  assert.equal(months.length >= 2, true)

  const cur = months.find((m) => m.editable)
  const ok = await call('PUT', '/api/admin/venues/v1/prices', {
    token: superToken, body: { month: cur.month, amountCents: 48000 }
  })
  assert.equal(ok.status, 200)
  assert.equal(ok.data.amountCents, 48000)

  const bad = await call('PUT', '/api/admin/venues/v1/prices', {
    token: superToken, body: { month: '2020-01', amountCents: 100 }
  })
  assert.equal(bad.status, 400)
})

test('分配客户、绑多张车牌、换牌冲突、释放', async () => {
  const detail = (await call('GET', '/api/admin/venues/v1', { token: superToken })).data
  const vacant = detail.spaces.find((s) => s.status === 'vacant')

  const customers = (await call('GET', '/api/admin/customers?keyword=张', { token: superToken })).data
  const target = customers[0]

  const assign = await call('POST', `/api/admin/spaces/${vacant.id}/assign`, {
    token: superToken, body: { customerRef: target.ref, payerType: 'company' }
  })
  assert.equal(assign.status, 200)

  const v1 = await call('POST', `/api/admin/spaces/${vacant.id}/vehicles`, {
    token: superToken, body: { plate: '沪A12345' }
  })
  assert.equal(v1.status, 200)
  const v2 = await call('POST', `/api/admin/spaces/${vacant.id}/vehicles`, {
    token: superToken, body: { plate: '沪B54321' }
  })
  assert.equal(v2.status, 200)

  // 同一张牌不能出现在两个车位
  const other = detail.spaces.find((s) => s.status === 'assigned')
  const dup = await call('POST', `/api/admin/spaces/${other.id}/vehicles`, {
    token: superToken, body: { plate: '沪A12345' }
  })
  assert.equal(dup.status, 409)

  const info = (await call('GET', `/api/admin/spaces/${vacant.id}`, { token: superToken })).data
  assert.equal(info.vehicles.length, 2)
  assert.equal(info.customer.name, target.name)

  const rel = await call('POST', `/api/admin/spaces/${vacant.id}/release`, { token: superToken })
  assert.equal(rel.status, 200)

  const after = (await call('GET', `/api/admin/spaces/${vacant.id}`, { token: superToken })).data
  assert.equal(after.status, 'vacant')
  assert.equal(after.vehicles.length, 0)
})

test('收费：按当前价格算，付完缴至日期前进', async () => {
  const detail = (await call('GET', '/api/admin/venues/v2', { token: superToken })).data
  const space = detail.spaces.find((s) => s.status === 'assigned')

  const before = (await call('GET', `/api/admin/spaces/${space.id}`, { token: superToken })).data

  const order = await call('POST', `/api/admin/spaces/${space.id}/orders`, {
    token: superToken, body: { months: 2, channel: 'wechat' }
  })
  assert.equal(order.status, 200)
  assert.equal(order.data.months, 2)
  assert.equal(order.data.amountCents, 45000 * 2)

  const pay = await call('POST', `/api/admin/orders/${order.data.id}/pay`, { token: superToken })
  assert.equal(pay.status, 200)

  const again = await call('POST', `/api/admin/orders/${order.data.id}/pay`, { token: superToken })
  assert.equal(again.data.alreadyPaid, true)

  const after = (await call('GET', `/api/admin/spaces/${space.id}`, { token: superToken })).data
  assert.ok(after.paidTo >= before.paidTo || after.paidTo !== null)
  assert.notEqual(after.paidTo, before.paidTo)
})

test('退款：客户申请，财务审核通过后订单退回', async () => {
  const detail = (await call('GET', '/api/admin/venues/v3', { token: superToken })).data
  const space = detail.spaces.find((s) => s.status === 'assigned' && s.paidTo)

  const orders = (await call('GET', `/api/admin/orders?spaceId=${space.id}&status=paid`, { token: superToken })).data
  const order = orders[0]

  const apply = await call('POST', '/api/mp/refunds', {
    customer: space.customerRef, body: { orderId: order.id, reason: '车位转让' }
  })
  assert.equal(apply.status, 200)
  assert.equal(apply.data.status, 'pending_finance')

  const dup = await call('POST', '/api/mp/refunds', {
    customer: space.customerRef, body: { orderId: order.id }
  })
  assert.equal(dup.status, 409)

  const pending = (await call('GET', '/api/admin/refunds?status=pending_finance', { token: superToken })).data
  assert.ok(pending.length >= 1)

  const review = await call('POST', `/api/admin/refunds/${apply.data.id}/review`, {
    token: superToken, body: { decision: 'approve', remark: '已原路退回' }
  })
  assert.equal(review.status, 200)
  assert.equal(review.data.status, 'refunded')

  const refunded = (await call('GET', `/api/admin/orders?spaceId=${space.id}&status=refunded`, { token: superToken })).data
  assert.ok(refunded.some((o) => o.id === order.id))
})

test('开票：信息要审核通过才能开', async () => {
  const detail = (await call('GET', '/api/admin/venues/v1', { token: superToken })).data
  const space = detail.spaces.find((s) => s.status === 'assigned' && s.paidTo)

  const badTax = await call('PUT', '/api/mp/invoice-profile', {
    customer: space.customerRef, body: { kind: 'company', title: '某某公司', taxNo: '123' }
  })
  assert.equal(badTax.status, 400)

  const submit = await call('PUT', '/api/mp/invoice-profile', {
    customer: space.customerRef,
    body: { kind: 'company', title: '上海岸线科技有限公司', taxNo: '91310115MA1K2X7D9Q' }
  })
  assert.equal(submit.status, 200)
  assert.equal(submit.data.status, 'pending')

  const orders = (await call('GET', `/api/admin/orders?spaceId=${space.id}&status=paid`, { token: superToken })).data
  const order = orders[0]

  const tooEarly = await call('POST', '/api/mp/invoices', {
    customer: space.customerRef, body: { orderId: order.id }
  })
  assert.equal(tooEarly.status, 409)

  const approve = await call('POST', `/api/admin/invoice-profiles/${submit.data.id}/review`, {
    token: superToken, body: { decision: 'approve' }
  })
  assert.equal(approve.status, 200)

  const issue = await call('POST', '/api/mp/invoices', {
    customer: space.customerRef, body: { orderId: order.id }
  })
  assert.equal(issue.status, 200)
  assert.equal(issue.data.status, 'requested')

  // 写回外部系统（这里是本地镜像）
  const mirror = app.db.prepare('SELECT * FROM ext_invoice_profiles WHERE customer_ref = ?').get(space.customerRef)
  assert.equal(mirror.title, '上海岸线科技有限公司')
})

test('邀请财务，财务不能改价', async () => {
  const invite = await call('POST', '/api/admin/staff/invites', {
    token: superToken, body: { role: 'finance', name: '财务小李' }
  })
  assert.equal(invite.status, 200)

  const scan = await call('POST', '/api/admin/auth/scan', {
    body: { ticketId: invite.data.ticket.id, openid: 'openid-finance' }
  })
  assert.equal(scan.status, 200)
  assert.equal(scan.data.staff.role, 'finance')

  const price = await call('PUT', '/api/admin/venues/v1/prices', {
    token: scan.data.token, body: { month: new Date().toISOString().slice(0, 7), amountCents: 1 }
  })
  assert.equal(price.status, 403)

  const refunds = await call('GET', '/api/admin/refunds', { token: scan.data.token })
  assert.equal(refunds.status, 200)
})

test('非员工扫码登录被拒', async () => {
  const t = await call('POST', '/api/admin/auth/tickets', { body: { purpose: 'login' } })
  const scan = await call('POST', '/api/admin/auth/scan', {
    body: { ticketId: t.data.id, openid: 'openid-stranger' }
  })
  assert.equal(scan.status, 403)
})
