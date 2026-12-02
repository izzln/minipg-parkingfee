const store = require('../../utils/store.js')

Page({
  data: {
    ready: false,
    car: null,
    days: 0,
    paidToDot: '',
    priceText: ''
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const car = store.mainCar()
    if (!car) {
      this.setData({ ready: true, car: null })
      return
    }
    this.setData({
      ready: true,
      car,
      days: store.daysLeft(car.paidTo),
      paidToDot: store.dotDate(car.paidTo),
      priceText: store.money(car.planPrice)
    })
  },

  goRenew() {
    if (!this.data.car) return
    wx.navigateTo({ url: '/pages/renew/renew?carId=' + this.data.car.id })
  },

  goCars() {
    wx.navigateTo({ url: '/pages/cars/cars' })
  }
})
