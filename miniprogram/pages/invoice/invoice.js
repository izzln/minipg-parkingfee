const store = require('../../utils/store.js')

const PROFILES = [
  { type: 0, name: '张明', sub: '个人抬头 · 无需税号', taxNo: '', delivery: '微信卡包' },
  { type: 1, name: '上海岸线科技有限公司', sub: '91310115MA1K2X7D9Q', taxNo: '91310115MA1K2X7D9Q', delivery: '微信卡包' }
]

Page({
  data: {
    type: 0,
    profile: PROFILES[0],
    amount: 0,
    amountText: '¥0.00',
    months: 0,
    records: [],
    issuing: false
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const inv = store.invoicable()
    const data = store.getAll()
    this.setData({
      amount: inv.amount,
      amountText: store.money(inv.amount),
      months: inv.months,
      records: data.invoices
    })
  },

  chooseType(e) {
    const type = Number(e.currentTarget.dataset.type)
    this.setData({ type, profile: PROFILES[type] })
  },

  issue() {
    if (this.data.amount <= 0) {
      wx.showToast({ title: '没有可开票的订单', icon: 'none' })
      return
    }
    if (this.data.issuing) return
    this.setData({ issuing: true })
    const inv = store.issueInvoice(this.data.profile)
    this.setData({ issuing: false })
    if (inv) {
      wx.showToast({ title: '已提交，进微信卡包', icon: 'none' })
      this.refresh()
    }
  },

  /**
   * 真实环境：跳一个抬头编辑页，企业抬头要校验税号，个人抬头可只填姓名。
   * 示例环境里只说明一下，不假装能改。
   */
  editProfile() {
    wx.showModal({
      title: '抬头管理',
      content: '真实环境里这里是抬头列表：企业抬头校验税号，个人抬头只填姓名，改过一次就记住。',
      showCancel: false,
      confirmText: '知道了'
    })
  },

  goCars() {
    wx.navigateTo({ url: '/pages/cars/cars' })
  }
})
