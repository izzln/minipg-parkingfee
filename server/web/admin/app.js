/* 管理后台：无构建、无依赖，一个文件。 */

const S = {
  token: localStorage.getItem('pf.sid') || '',
  me: null,
  view: 'venues',
  params: {}
}

const appEl = document.getElementById('app')
const navEl = document.getElementById('nav')
const whoEl = document.getElementById('who')

const ROLE_CN = { super: '超级管理员', admin: '管理员', finance: '财务' }
const STATUS_CN = { pending_finance: '待财务审核', refunded: '已退款', rejected: '已驳回', pending: '待审核', approved: '已通过', invited: '待激活', active: '正常', disabled: '已停用' }

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}
function yuan(cents) {
  return '¥' + (Number(cents || 0) / 100).toFixed(2)
}
function monthLabel(m) { return m || '—' }

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(S.token ? { authorization: 'Bearer ' + S.token } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || '请求失败 ' + res.status)
  return data
}

function toast(msg, err = false) {
  const el = document.createElement('div')
  el.className = 'toast' + (err ? ' err' : '')
  el.textContent = msg
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 2600)
}

// ── 弹窗 ──────────────────────────────────
function modal({ title, body, actions }) {
  const backdrop = document.createElement('div')
  backdrop.className = 'backdrop'
  backdrop.innerHTML = `<div class="modal"><h2>${esc(title)}</h2><div class="mbody">${body || ''}</div>
    <div class="actions"></div></div>`
  const actionsEl = backdrop.querySelector('.actions')
  for (const a of actions || [{ text: '关闭', kind: 'btn' }]) {
    const b = document.createElement('button')
    b.className = a.kind || 'btn'
    b.textContent = a.text
    b.onclick = () => { if (a.onClick) a.onClick(backdrop); if (a.close !== false) backdrop.remove() }
    actionsEl.appendChild(b)
  }
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) backdrop.remove() })
  document.body.appendChild(backdrop)
  return backdrop
}

function formModal({ title, fields, submitText = '确定', onSubmit }) {
  const body = fields.map((f, i) => {
    if (f.type === 'select') {
      const opts = f.options.map((o) => `<option value="${esc(o.value)}"${o.value === f.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')
      return `<div class="field"><label>${esc(f.label)}</label><select data-f="${i}">${opts}</select></div>`
    }
    return `<div class="field"><label>${esc(f.label)}</label>
      <input data-f="${i}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}" placeholder="${esc(f.placeholder || '')}"></div>`
  }).join('')

  const bd = modal({
    title,
    body,
    actions: [
      { text: '取消', kind: 'btn' },
      {
        text: submitText,
        kind: 'btn primary',
        close: false,
        onClick: async (backdrop) => {
          const values = {}
          backdrop.querySelectorAll('[data-f]').forEach((el) => {
            values[fields[Number(el.dataset.f)].name] = el.value
          })
          try {
            await onSubmit(values)
            backdrop.remove()
          } catch (err) {
            toast(err.message, true)
          }
        }
      }
    ]
  })
  return bd
}

// ── 登录 / 绑定超管 ─────────────────────────
async function renderGate() {
  navEl.hidden = true
  whoEl.innerHTML = ''
  let needsSuper = false
  try {
    needsSuper = (await api('/api/admin/bootstrap')).needsSuper
  } catch { /* 忽略 */ }

  const isBind = needsSuper
  appEl.innerHTML = `
    <h1>${isBind ? '绑定超级管理员' : '登录'}</h1>
    <div class="sub">${isBind ? '还没有超级管理员。第一次扫码的人会成为超级管理员。' : '用微信扫码登录。'}</div>
    <div class="card ticket" id="gate">
      <div class="qr">二维码</div>
      <div class="url" id="ticketUrl">还没有生成票据</div>
      <div class="actions" style="justify-content:center">
        <button class="btn primary" id="gen">生成二维码</button>
      </div>
      <div id="mockBox" hidden style="margin-top:20px;border-top:1px solid var(--line);padding-top:16px">
        <div style="font-size:12px;color:var(--dim);margin-bottom:8px">开发环境：没有接微信，直接模拟一次扫码</div>
        <div class="field" style="max-width:280px;margin:0 auto 12px">
          <input id="mockOpenid" value="dev-openid-001" placeholder="模拟 openid">
        </div>
        <button class="btn primary" id="mockScan">模拟扫码</button>
      </div>
    </div>`

  // 邀请链接 / 微信回调会带着 ?t=<ticketId> 进来，这张票据要能直接用
  const urlTicket = new URLSearchParams(location.search).get('t')
  let ticket = urlTicket ? { id: urlTicket } : null
  if (urlTicket) {
    document.getElementById('ticketUrl').textContent = location.href
    document.getElementById('mockBox').hidden = false
    const hint = document.createElement('div')
    hint.className = 'sub'
    hint.style.marginTop = '8px'
    hint.textContent = '你正在使用一张邀请/登录票据，直接扫码即可。'
    document.getElementById('mockBox').prepend(hint)
  }

  document.getElementById('gen').onclick = async () => {
    try {
      ticket = await api('/api/admin/auth/tickets', { method: 'POST', body: { purpose: isBind ? 'bind_super' : 'login' } })
      document.getElementById('ticketUrl').textContent = location.origin + ticket.url
      document.getElementById('mockBox').hidden = false
    } catch (err) { toast(err.message, true) }
  }

  document.getElementById('mockScan').onclick = async () => {
    if (!ticket) return toast('先生成二维码', true)
    try {
      const openid = document.getElementById('mockOpenid').value.trim() || 'dev-openid-001'
      const out = await api('/api/admin/auth/scan', { method: 'POST', body: { ticketId: ticket.id, openid } })
      S.token = out.token
      localStorage.setItem('pf.sid', out.token)
      S.me = out.staff
      history.replaceState({}, '', '/admin')
      toast('已登录：' + (out.staff.name || out.staff.role))
      renderShell()
      render()
    } catch (err) { toast(err.message, true) }
  }
}

function renderShell() {
  navEl.hidden = false
  const items = [['venues', '场地'], ['refunds', '退款'], ['invoices', '发票'], ['staff', '员工']]
  navEl.innerHTML = items.map(([k, label]) =>
    `<button data-view="${k}" class="${S.view === k ? 'on' : ''}">${label}</button>`).join('')
  whoEl.innerHTML = `<span>${esc(S.me.name || '')} · ${ROLE_CN[S.me.role] || S.me.role}</span>
    <button class="btn sm" id="logout">退出</button>`
  document.getElementById('logout').onclick = async () => {
    try { await api('/api/admin/auth/logout', { method: 'POST' }) } catch { /* 忽略 */ }
    S.token = ''
    localStorage.removeItem('pf.sid')
    S.me = null
    renderGate()
  }
}

// ── 视图：场地 ──────────────────────────────
async function renderVenues() {
  const venues = await api('/api/admin/venues')
  appEl.innerHTML = `
    <h1>场地</h1>
    <div class="sub">每个场地的包月车位分配情况。点进去可以改价、换牌、收费。</div>
    <div class="grid">
      ${venues.map((v) => `
        <div class="card click" data-venue="${esc(v.id)}">
          <h3>${esc(v.name)}</h3>
          <div class="addr">${esc(v.address || '')}</div>
          <div class="stats">
            <div class="stat"><b>${v.assigned}/${v.total}</b><span>已分配</span></div>
            <div class="stat"><b>${v.vacant}</b><span>可分配</span></div>
            <div class="stat"><b style="color:${v.overdue ? 'var(--amber)' : 'inherit'}">${v.overdue}</b><span>欠费</span></div>
            <div class="stat"><b>${yuan(v.priceCents)}</b><span>月价</span></div>
          </div>
          <div class="bar"><i style="width:${v.total ? Math.round(v.assigned / v.total * 100) : 0}%"></i></div>
        </div>`).join('')}
    </div>`
  appEl.querySelectorAll('[data-venue]').forEach((el) => {
    el.onclick = () => { S.params.venueId = el.dataset.venue; S.view = 'venue'; render() }
  })
}

async function renderVenueDetail() {
  const { venue, spaces } = await api('/api/admin/venues/' + S.params.venueId)
  const prices = await api(`/api/admin/venues/${S.params.venueId}/prices`)

  appEl.innerHTML = `
    <button class="back" id="back">← 全部场地</button>
    <div class="rowhead">
      <div>
        <h1>${esc(venue.name)}</h1>
        <div class="sub">${esc(venue.address || '')} · 包月车位 ${venue.capacity} 个 · 月价 ${yuan(venue.priceCents)}</div>
      </div>
      <div class="actions">
        <button class="btn" id="prices">改价</button>
      </div>
    </div>
    <div class="card" style="padding:0;overflow:hidden">
      <table>
        <thead><tr>
          <th>车位</th><th>客户</th><th>缴至</th><th>车牌</th><th>付款方</th><th style="width:260px">操作</th>
        </tr></thead>
        <tbody>
          ${spaces.map((s) => `
            <tr>
              <td class="mono">${esc(s.code)}</td>
              <td>${s.customerName ? esc(s.customerName) + `<div class="addr">${esc(s.customerRef || '')}</div>` : '<span class="tag">空闲</span>'}</td>
              <td>${s.paidTo ? `<span class="mono">${esc(s.paidTo)}</span>${s.overdue ? ' <span class="tag bad">欠费</span>' : ''}` : (s.status === 'assigned' ? '<span class="tag warn">未缴费</span>' : '—')}</td>
              <td class="mono">${s.vehicles.map((v) => esc(v.plate)).join('<br>') || '—'}</td>
              <td>${s.status === 'assigned' ? (s.payerType === 'company' ? '<span class="tag">公司付</span>' : '<span class="tag">个人付</span>') : '—'}</td>
              <td>
                <div class="actions">
                  ${s.status === 'assigned'
                    ? `<button class="btn sm" data-act="pay" data-id="${esc(s.id)}">收费</button>
                       <button class="btn sm" data-act="plate" data-id="${esc(s.id)}">换牌</button>
                       <button class="btn sm" data-act="payer" data-id="${esc(s.id)}">改付款方</button>
                       <button class="btn sm danger" data-act="release" data-id="${esc(s.id)}">释放</button>`
                    : `<button class="btn sm primary" data-act="assign" data-id="${esc(s.id)}">分配客户</button>`}
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`

  document.getElementById('back').onclick = () => { S.view = 'venues'; render() }
  document.getElementById('prices').onclick = () => pricesModal(prices)

  bindSpaceActions(spaces)
}

function bindSpaceActions(spaces) {
  appEl.querySelectorAll('[data-act]').forEach((btn) => {
    const space = spaces.find((s) => s.id === btn.dataset.id)
    const act = btn.dataset.act
    btn.onclick = () => {
      if (act === 'pay') payModal(space)
      if (act === 'plate') plateModal(space)
      if (act === 'payer') payerModal(space)
      if (act === 'assign') assignModal(space)
      if (act === 'release') releaseConfirm(space)
    }
  })
}

function pricesModal(prices) {
  const body = prices.map((p) => `
    <div class="field">
      <label>${esc(p.month)}${p.editable ? '' : '（只能改本月和下月）'}</label>
      <input data-month="${esc(p.month)}" value="${(p.amountCents / 100).toFixed(2)}" ${p.editable ? '' : 'disabled'}>
    </div>`).join('')

  modal({
    title: '场地价格（元 / 月）',
    body,
    actions: [
      { text: '取消', kind: 'btn' },
      {
        text: '保存',
        kind: 'btn primary',
        close: false,
        onClick: async (bd) => {
          try {
            for (const input of bd.querySelectorAll('[data-month]:not([disabled])')) {
              const cents = Math.round(Number(input.value) * 100)
              if (!Number.isFinite(cents) || cents < 0) throw new Error('价格不对')
              await api(`/api/admin/venues/${S.params.venueId}/prices`, {
                method: 'PUT',
                body: { month: input.dataset.month, amountCents: cents }
              })
            }
            bd.remove()
            toast('价格已更新')
            render()
          } catch (err) { toast(err.message, true) }
        }
      }
    ]
  })
}

function payModal(space) {
  formModal({
    title: `收费 · ${space.code}`,
    fields: [
      { name: 'months', label: '月数（1–12）', value: '1' },
      { name: 'channel', label: '渠道', type: 'select', value: 'wechat', options: [{ value: 'wechat', label: '微信' }, { value: 'alipay', label: '支付宝' }] }
    ],
    submitText: '创建并标记已付',
    onSubmit: async (v) => {
      const order = await api(`/api/admin/spaces/${space.id}/orders`, {
        method: 'POST', body: { months: Number(v.months), channel: v.channel }
      })
      await api(`/api/admin/orders/${order.id}/pay`, { method: 'POST' })
      toast(`已收款 ${yuan(order.amountCents)}`)
      render()
    }
  })
}

function plateModal(space) {
  const list = space.vehicles.map((v) =>
    `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)">
       <span class="mono">${esc(v.plate)}${v.isPrimary ? ' <span class="tag ok">主</span>' : ''}</span>
       <button class="btn sm danger" data-del="${esc(v.plate)}">删除</button>
     </div>`).join('') || '<div class="empty" style="padding:16px">还没有车牌</div>'

  const bd = modal({
    title: `换牌 · ${space.code}`,
    body: `<div id="plates">${list}</div>
      <div class="field" style="margin-top:14px"><label>新增车牌</label>
        <input id="newPlate" placeholder="沪A12345"></div>`,
    actions: [
      { text: '关闭', kind: 'btn' },
      {
        text: '添加',
        kind: 'btn primary',
        close: false,
        onClick: async (b) => {
          const plate = b.querySelector('#newPlate').value.trim()
          if (!plate) return toast('填个车牌', true)
          try {
            await api(`/api/admin/spaces/${space.id}/vehicles`, { method: 'POST', body: { plate } })
            b.remove()
            toast('已添加')
            render()
          } catch (err) { toast(err.message, true) }
        }
      }
    ]
  })

  bd.querySelectorAll('[data-del]').forEach((btn) => {
    btn.onclick = async () => {
      try {
        await api(`/api/admin/spaces/${space.id}/vehicles/${encodeURIComponent(btn.dataset.del)}`, { method: 'DELETE' })
        bd.remove()
        toast('已删除')
        render()
      } catch (err) { toast(err.message, true) }
    }
  })
}

function payerModal(space) {
  formModal({
    title: `付款方 · ${space.code}`,
    fields: [{
      name: 'payerType', label: '这个车位由谁付费', type: 'select', value: space.payerType,
      options: [{ value: 'person', label: '客户个人' }, { value: 'company', label: '客户所在公司' }]
    }],
    submitText: '保存',
    onSubmit: async (v) => {
      await api(`/api/admin/spaces/${space.id}`, { method: 'PATCH', body: { payerType: v.payerType } })
      toast('已更新')
      render()
    }
  })
}

function releaseConfirm(space) {
  modal({
    title: '释放车位',
    body: `<p>释放 <b class="mono">${esc(space.code)}</b> 后，绑定的车牌会一并解除，客户不能再使用这个车位。</p>`,
    actions: [
      { text: '取消', kind: 'btn' },
      {
        text: '确认释放', kind: 'btn danger', close: false,
        onClick: async (bd) => {
          try {
            await api(`/api/admin/spaces/${space.id}/release`, { method: 'POST' })
            bd.remove()
            toast('已释放')
            render()
          } catch (err) { toast(err.message, true) }
        }
      }
    ]
  })
}

async function assignModal(space) {
  const bd = modal({
    title: `分配客户 · ${space.code}`,
    body: `<div class="field"><label>搜索客户（姓名 / 手机号）</label>
        <input id="kw" placeholder="张"></div>
      <div id="results" style="max-height:240px;overflow:auto"></div>
      <div class="sub" style="margin:12px 0 0">客户数据来自外部系统，这里只存 ref。</div>`,
    actions: [
      { text: '取消', kind: 'btn' },
      {
        text: '分配', kind: 'btn primary', close: false,
        onClick: async (b) => {
          const picked = b.querySelector('[data-picked]')
          if (!picked) return toast('先选一个客户', true)
          try {
            await api(`/api/admin/spaces/${space.id}/assign`, {
              method: 'POST', body: { customerRef: picked.dataset.ref }
            })
            b.remove()
            toast('已分配')
            render()
          } catch (err) { toast(err.message, true) }
        }
      }
    ]
  })

  const input = bd.querySelector('#kw')
  const results = bd.querySelector('#results')

  async function search() {
    const list = await api('/api/admin/customers?keyword=' + encodeURIComponent(input.value.trim()))
    results.innerHTML = list.map((c) => `
      <div class="item" data-ref="${esc(c.ref)}" style="padding:8px 10px;border-bottom:1px solid var(--line);cursor:pointer">
        <b>${esc(c.name)}</b> <span class="addr">${esc(c.phone || '')} · ${esc(c.companyName || '')}</span>
      </div>`).join('') || '<div class="empty" style="padding:16px">没搜到</div>'
    results.querySelectorAll('[data-ref]').forEach((el) => {
      el.onclick = () => {
        results.querySelectorAll('[data-picked]').forEach((x) => x.removeAttribute('data-picked'))
        results.querySelectorAll('.item').forEach((x) => (x.style.background = ''))
        el.setAttribute('data-picked', '1')
        el.style.background = 'rgba(61,242,176,0.08)'
      }
    })
  }
  input.oninput = () => { clearTimeout(input._t); input._t = setTimeout(search, 250) }
  search()
}

// ── 视图：退款 ──────────────────────────────
async function renderRefunds() {
  const list = await api('/api/admin/refunds')
  appEl.innerHTML = `
    <h1>退款</h1>
    <div class="sub">客户在小程序申请的，和这里由管理员代客户发起的，都走同一套审核。</div>
    ${list.length ? `<div class="card" style="padding:0;overflow:hidden"><table>
      <thead><tr><th>车位</th><th>客户</th><th>金额</th><th>服务期</th><th>发起</th><th>状态</th><th>申请原因</th><th style="width:180px">操作</th></tr></thead>
      <tbody>${list.map((r) => `<tr>
        <td class="mono">${esc(r.spaceCode || '')}</td>
        <td>${esc(r.customerRef || '')}</td>
        <td class="mono">${yuan(r.amountCents)}</td>
        <td class="mono" style="font-size:12px">${esc(r.periodStart || '')} ~ ${esc(r.periodEnd || '')}</td>
        <td>${r.initiator === 'customer' ? '客户' : '管理员'}</td>
        <td><span class="tag ${r.status === 'pending_finance' ? 'warn' : r.status === 'refunded' ? 'ok' : 'bad'}">${STATUS_CN[r.status] || r.status}</span></td>
        <td style="color:var(--muted);font-size:12px">${esc(r.reason || '')}</td>
        <td>${r.status === 'pending_finance'
          ? `<div class="actions"><button class="btn sm primary" data-r="${esc(r.id)}" data-d="approve">通过</button>
             <button class="btn sm danger" data-r="${esc(r.id)}" data-d="reject">驳回</button></div>`
          : `<span class="addr">${esc(r.remark || '')}</span>`}</td>
      </tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">没有退款单</div>'}`

  appEl.querySelectorAll('[data-r]').forEach((btn) => {
    btn.onclick = () => {
      formModal({
        title: btn.dataset.d === 'approve' ? '通过退款' : '驳回退款',
        fields: [{ name: 'remark', label: '备注', value: btn.dataset.d === 'approve' ? '已退款' : '不符合退款条件' }],
        submitText: btn.dataset.d === 'approve' ? '确认通过' : '确认驳回',
        onSubmit: async (v) => {
          await api(`/api/admin/refunds/${btn.dataset.r}/review`, {
            method: 'POST', body: { decision: btn.dataset.d, remark: v.remark }
          })
          toast('已处理')
          render()
        }
      })
    }
  })
}

// ── 视图：发票 ──────────────────────────────
async function renderInvoices() {
  const list = await api('/api/admin/invoice-profiles')
  appEl.innerHTML = `
    <h1>开票信息</h1>
    <div class="sub">客户在小程序提交后是待审核，确认过才能开票。</div>
    ${list.length ? `<div class="card" style="padding:0;overflow:hidden"><table>
      <thead><tr><th>客户</th><th>类型</th><th>抬头</th><th>税号</th><th>接收</th><th>状态</th><th style="width:160px">操作</th></tr></thead>
      <tbody>${list.map((p) => `<tr>
        <td>${esc(p.customerRef)}</td>
        <td>${p.kind === 'company' ? '单位' : '个人'}</td>
        <td>${esc(p.title)}</td>
        <td class="mono" style="font-size:12px">${esc(p.taxNo || '—')}</td>
        <td>${p.delivery === 'email' ? esc(p.email || '邮箱') : '微信卡包'}</td>
        <td><span class="tag ${p.status === 'pending' ? 'warn' : p.status === 'approved' ? 'ok' : 'bad'}">${STATUS_CN[p.status] || p.status}</span></td>
        <td>${p.status === 'pending'
          ? `<div class="actions"><button class="btn sm primary" data-p="${esc(p.id)}" data-d="approve">通过</button>
             <button class="btn sm danger" data-p="${esc(p.id)}" data-d="reject">驳回</button></div>`
          : `<span class="addr">${esc(p.rejectReason || '')}</span>`}</td>
      </tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">没有待审核的开票信息</div>'}`

  appEl.querySelectorAll('[data-p]').forEach((btn) => {
    btn.onclick = () => {
      formModal({
        title: btn.dataset.d === 'approve' ? '通过开票信息' : '驳回开票信息',
        fields: [{ name: 'reason', label: '备注 / 驳回原因', value: '' }],
        submitText: '确定',
        onSubmit: async (v) => {
          await api(`/api/admin/invoice-profiles/${btn.dataset.p}/review`, {
            method: 'POST', body: { decision: btn.dataset.d, reason: v.reason }
          })
          toast('已处理')
          render()
        }
      })
    }
  })
}

// ── 视图：员工 ──────────────────────────────
async function renderStaff() {
  const list = await api('/api/admin/staff')
  appEl.innerHTML = `
    <h1>员工</h1>
    <div class="sub">只有超级管理员能邀请和停用。</div>
    <div class="rowhead"><span></span>
      ${S.me.role === 'super' ? '<button class="btn primary" id="invite">邀请员工</button>' : ''}
    </div>
    <div class="card" style="padding:0;overflow:hidden"><table>
      <thead><tr><th>姓名</th><th>角色</th><th>状态</th><th>激活时间</th><th style="width:160px">操作</th></tr></thead>
      <tbody>${list.map((s) => `<tr>
        <td>${esc(s.name || '—')}</td>
        <td>${ROLE_CN[s.role] || s.role}</td>
        <td><span class="tag ${s.status === 'active' ? 'ok' : s.status === 'invited' ? 'warn' : 'bad'}">${STATUS_CN[s.status] || s.status}</span></td>
        <td class="addr">${esc((s.activatedAt || '').slice(0, 19).replace('T', ' ') || '—')}</td>
        <td>${s.role !== 'super' && S.me.role === 'super'
          ? `<button class="btn sm ${s.status === 'disabled' ? 'primary' : 'danger'}" data-s="${esc(s.id)}" data-to="${s.status === 'disabled' ? 'active' : 'disabled'}">${s.status === 'disabled' ? '启用' : '停用'}</button>`
          : ''}</td>
      </tr>`).join('')}</tbody></table></div>`

  const inviteBtn = document.getElementById('invite')
  if (inviteBtn) {
    inviteBtn.onclick = () => {
      formModal({
        title: '邀请员工',
        fields: [
          { name: 'role', label: '角色', type: 'select', value: 'admin', options: [{ value: 'admin', label: '管理员' }, { value: 'finance', label: '财务' }] },
          { name: 'name', label: '姓名', value: '' },
          { name: 'phone', label: '手机号（可选）', value: '' }
        ],
        submitText: '生成邀请',
        onSubmit: async (v) => {
          const out = await api('/api/admin/staff/invites', { method: 'POST', body: v })
          const url = location.origin + out.ticket.url
          modal({
            title: '把这条链接发给对方',
            body: `<p>对方用微信打开并扫码后，账号就会激活。</p>
                   <div class="url" style="font-family:monospace;font-size:12px;background:var(--bg);border:1px solid var(--line);padding:10px;border-radius:6px;word-break:break-all">${esc(url)}</div>
                   <p class="sub">开发环境没有微信，让对方直接打开这个链接，页面上有「模拟扫码」按钮。</p>`
          })
          render()
        }
      })
    }
  }

  appEl.querySelectorAll('[data-s]').forEach((btn) => {
    btn.onclick = async () => {
      try {
        await api('/api/admin/staff/' + btn.dataset.s, { method: 'PATCH', body: { status: btn.dataset.to } })
        toast('已更新')
        render()
      } catch (err) { toast(err.message, true) }
    }
  })
}

// ── 路由 ───────────────────────────────────
async function render() {
  if (!S.token) return renderGate()
  navEl.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.view === S.view))
  try {
    if (S.view === 'venues') await renderVenues()
    else if (S.view === 'venue') await renderVenueDetail()
    else if (S.view === 'refunds') await renderRefunds()
    else if (S.view === 'invoices') await renderInvoices()
    else if (S.view === 'staff') await renderStaff()
  } catch (err) {
    if (/未登录|401/.test(err.message)) {
      S.token = ''
      localStorage.removeItem('pf.sid')
      return renderGate()
    }
    appEl.innerHTML = `<div class="empty">${esc(err.message)}</div>`
  }
}

navEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-view]')
  if (!btn) return
  S.view = btn.dataset.view
  render()
})

async function boot() {
  if (!S.token) return renderGate()
  try {
    S.me = await api('/api/admin/me')
    renderShell()
    render()
  } catch {
    S.token = ''
    localStorage.removeItem('pf.sid')
    renderGate()
  }
}

boot()
