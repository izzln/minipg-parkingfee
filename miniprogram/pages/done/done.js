const store = require('../../utils/store.js')

Page({
  data: {
    plate: '',
    site: '',
    endLabel: '',
    extra: 3,
    amountText: '',
    orderNo: '',
    hasInvoice: false
  },

  onLoad(q) {
    const data = store.getAll()
    const order = data.orders.find((o) => o.id === q.orderId) || data.orders[0]
    if (!order) {
      wx.switchTab({ url: '/pages/card/card' })
      return
    }
    const car = store.carById(order.carId) || store.mainCar()
    this.setData({
      plate: car.plate,
      site: car.site,
      endLabel: '至 ' + store.dotDate(car.paidTo),
      extra: Math.min(order.months, 3),
      amountText: store.money(order.amount),
      orderNo: order.id,
      hasInvoice: !!order.invoiced
    })
  },

  goInvoice() {
    wx.navigateTo({ url: '/pages/invoice/invoice' })
  },

  finish() {
    wx.switchTab({ url: '/pages/card/card' })
  }
})
