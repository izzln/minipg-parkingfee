/**
 * 本地数据层。
 *
 * 现在全部落在 wx.storage 上，够原型跑通。接后端时只需要把这里的方法
 * 换成 request，页面不用动——所以下面的函数签名都按「异步也成立」的方式
 * 设计（调用方一律 await）。
 *
 * 双端身份归一：微信 openid/unionid 与支付宝 user_id 是两套体系，
 * 同一个租户要靠「车牌 + 手机号」归到同一个 tenant_id。这里先用本地数据顶着。
 */

const KEY = 'parking_monthcard_v1'

function seed() {
  return {
    tenant: { name: '张明', phone: '13800000000', channel: 'wechat' },
    cars: [
      {
        id: 'c1',
        plate: '沪A·7K2D9',
        site: '张江科学城 · 3号地库 B2',
        planPrice: 450,
        paidTo: '2026-12-31',
        main: true,
        boundAt: '2026-03-14'
      },
      {
        id: 'c2',
        plate: '沪B·22F19',
        site: '张江科学城 · 2号地库 B1',
        planPrice: 450,
        paidTo: '',
        main: false,
        boundAt: '2026-08-02'
      }
    ],
    orders: [],
    invoices: [
      { id: 'i3', date: '2026.11.02', amount: 450, status: '已开 · 微信卡包' },
      { id: 'i2', date: '2026.10.03', amount: 450, status: '已开 · 微信卡包' },
      { id: 'i1', date: '2026.09.01', amount: 450, status: '已开 · 邮箱' }
    ],
    invoiceProfile: { type: 0, name: '张明', taxNo: '', delivery: '微信卡包' }
  }
}

function getAll() {
  let data = wx.getStorageSync(KEY)
  if (!data || !data.cars) {
    data = seed()
    wx.setStorageSync(KEY, data)
  }
  return data
}

function save(data) {
  wx.setStorageSync(KEY, data)
  return data
}

function reset() {
  wx.removeStorageSync(KEY)
  return getAll()
}

/** 主车（首页展示的那一辆） */
function mainCar() {
  const data = getAll()
  return data.cars.find((c) => c.main) || data.cars[0]
}

function carById(id) {
  return getAll().cars.find((c) => c.id === id)
}

/**
 * 续费：把 paidTo 往后推 N 个月，落在当月最后一天。
 * 真实环境里这一步应该由后端算，前端只负责展示返回值。
 */
function renew(carId, months, channel) {
  const data = getAll()
  const car = data.cars.find((c) => c.id === carId)
  if (!car) throw new Error('车辆不存在')

  const from = car.paidTo ? new Date(car.paidTo.replace(/-/g, '/')) : new Date()
  const to = new Date(from.getFullYear(), from.getMonth() + months + 1, 0)

  const order = {
    id: 'PO' + Date.now(),
    carId,
    plate: car.plate,
    months,
    amount: car.planPrice * months,
    channel,
    paidAt: Date.now(),
    status: 'paid'
  }

  car.paidTo = fmtDate(to)
  data.orders.unshift(order)
  save(data)
  return { order, car }
}

function fmtDate(d) {
  const p = (n) => (n < 10 ? '0' + n : '' + n)
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate())
}

/** 距离某天还有几天（当天算 0） */
function daysLeft(dateStr) {
  if (!dateStr) return 0
  const end = new Date(dateStr.replace(/-/g, '/'))
  const now = new Date()
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const b = new Date(end.getFullYear(), end.getMonth(), end.getDate())
  return Math.max(0, Math.round((b - a) / 86400000))
}

/** 2026-12-31 -> 2026.12.31，页面上的展示格式 */
function dotDate(dateStr) {
  return (dateStr || '').replace(/-/g, '.')
}

function money(n) {
  return '¥' + Number(n || 0).toFixed(2)
}

/** 待开票的订单合计 */
function invoicable() {
  const data = getAll()
  const list = data.orders.filter((o) => !o.invoiced)
  return {
    amount: list.reduce((sum, o) => sum + o.amount, 0),
    count: list.length,
    months: list.reduce((sum, o) => sum + o.months, 0)
  }
}

/** 开票：把待开票的订单一次性标记掉，记一条记录 */
function issueInvoice(profile) {
  const data = getAll()
  const list = data.orders.filter((o) => !o.invoiced)
  if (!list.length) return null
  const amount = list.reduce((sum, o) => sum + o.amount, 0)
  list.forEach((o) => { o.invoiced = true })
  const now = new Date()
  const inv = {
    id: 'i' + Date.now(),
    date: now.getFullYear() + '.' + pad(now.getMonth() + 1) + '.' + pad(now.getDate()),
    amount,
    status: '已开 · ' + profile.delivery
  }
  data.invoices.unshift(inv)
  data.invoiceProfile = profile
  save(data)
  return inv
}

function pad(n) {
  return n < 10 ? '0' + n : '' + n
}

module.exports = {
  getAll, save, reset, mainCar, carById, renew,
  daysLeft, dotDate, money, invoicable, issueInvoice
}
