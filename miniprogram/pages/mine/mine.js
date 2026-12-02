const store = require('../../utils/store.js')
const config = require('../../utils/config.js')

Page({
  data: { plate: '', cars: 0, invoiced: 0, appName: config.APP_NAME },

  onShow() {
    const data = store.getAll()
    const main = store.mainCar()
    this.setData({
      plate: main ? main.plate : '未绑定',
      cars: data.cars.length,
      invoiced: data.invoices.length
    })
  },

  goCars() {
    wx.navigateTo({ url: '/pages/cars/cars' })
  },

  goInvoice() {
    wx.navigateTo({ url: '/pages/invoice/invoice' })
  },

  resetDemo() {
    wx.showModal({
      title: '重置演示数据',
      content: '会把车牌、订单、发票恢复成初始状态。',
      success: (r) => {
        if (!r.confirm) return
        store.reset()
        wx.showToast({ title: '已重置', icon: 'none' })
        this.onShow()
      }
    })
  }
})
