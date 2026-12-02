const store = require('../../utils/store.js')
const pay = require('../../utils/pay.js')

const MONTHS = [1, 3, 6]

Page({
  data: {
    carId: '',
    car: null,
    months: 3,
    opts: [],
    amountText: '',
    endLabel: '',
    extra: 3,
    onlyFour: false,
    payIndex: 0,
    methods: [
      { name: '微信支付', hint: '直接付' },
      { name: '支付宝', hint: '存码 → 支付宝扫相册' }
    ],
    submitting: false
  },

  onLoad(query) {
    const car = store.carById(query.carId) || store.mainCar()
    this.setData({ carId: car.id, car })
    this.apply(3)
  },

  apply(months) {
    const { car } = this.data
    const base = car.paidTo ? new Date(car.paidTo.replace(/-/g, '/')) : new Date()
    const opts = MONTHS.map((m) => {
      const to = new Date(base.getFullYear(), base.getMonth() + m + 1, 0)
      return {
        m,
        to: to.getFullYear() + '.' + pad(to.getMonth() + 1) + '.' + pad(to.getDate()),
        amount: car.planPrice * m
      }
    })
    const hit = opts.find((o) => o.m === months)
    this.setData({
      months,
      opts,
      extra: Math.min(months, 3),
      onlyFour: months > 3,
      endLabel: '至 ' + hit.to,
      amountText: store.money(hit.amount)
    })
  },

  chooseMonth(e) {
    this.apply(Number(e.currentTarget.dataset.m))
  },

  choosePay(e) {
    this.setData({ payIndex: Number(e.currentTarget.dataset.i) })
  },

  async goPay() {
    if (this.data.submitting) return
    const { carId, months, payIndex } = this.data
    const amount = this.data.car.planPrice * months

    // 支付宝：这里唤不起支付宝，只能把客户带去「存码」那一屏
    if (payIndex === 1) {
      wx.navigateTo({
        url: '/pages/alipay/alipay?carId=' + carId + '&months=' + months + '&amount=' + amount
      })
      return
    }

    this.setData({ submitting: true })
    try {
      const order = {
        orderNo: pay.createOrderNo(),
        carId,
        months,
        amount,
        channel: 'wechat'
      }
      await pay.payWithWechat(order)
      const res = store.renew(carId, months, 'wechat')
      wx.redirectTo({ url: '/pages/done/done?orderId=' + res.order.id })
    } catch (err) {
      wx.showToast({ title: '支付未完成', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  }
})

function pad(n) {
  return n < 10 ? '0' + n : '' + n
}
