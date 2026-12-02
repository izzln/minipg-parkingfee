const store = require('../../utils/store.js')

const PLATE_RE = /^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领][A-HJ-NP-Z][A-HJ-NP-Z0-9]{4,5}[A-HJ-NP-Z0-9挂学警港澳]$/

Page({
  data: { cars: [] },

  onShow() {
    this.refresh()
  },

  refresh() {
    this.setData({ cars: store.getAll().cars })
  },

  /**
   * 真实环境：wx.chooseMedia 拍行驶证 → OCR 出车牌 → 人工确认 → 提交审核。
   * 现在用输入框代替，省掉一个不该假的识别结果。
   */
  addCar() {
    wx.showModal({
      title: '添加车牌',
      editable: true,
      placeholderText: '沪A·12345',
      success: (res) => {
        if (!res.confirm) return
        const raw = (res.content || '').replace(/[·\s]/g, '').toUpperCase()
        if (!PLATE_RE.test(raw)) {
          wx.showToast({ title: '车牌格式不对', icon: 'none' })
          return
        }
        const data = store.getAll()
        if (data.cars.some((c) => c.plate.replace(/[·\s]/g, '') === raw)) {
          wx.showToast({ title: '这个车牌已经绑过了', icon: 'none' })
          return
        }
        const main = store.mainCar()
        data.cars.push({
          id: 'c' + Date.now(),
          plate: raw.slice(0, 2) + '·' + raw.slice(2),
          site: main ? main.site : '',
          planPrice: 450,
          paidTo: '',
          main: false,
          boundAt: '',
          pendingReview: true
        })
        store.save(data)
        this.refresh()
        wx.showToast({ title: '已提交，待审核', icon: 'none' })
      }
    })
  },

  setMain(e) {
    const id = e.currentTarget.dataset.id
    const data = store.getAll()
    data.cars.forEach((c) => { c.main = c.id === id })
    store.save(data)
    this.refresh()
  },

  remove(e) {
    const id = e.currentTarget.dataset.id
    const data = store.getAll()
    if (data.cars.length <= 1) {
      wx.showToast({ title: '至少留一个车牌', icon: 'none' })
      return
    }
    wx.showModal({
      title: '解绑车牌',
      content: '解绑后这辆车就不能再用月卡进出。',
      success: (r) => {
        if (!r.confirm) return
        data.cars = data.cars.filter((c) => c.id !== id)
        if (!data.cars.some((c) => c.main) && data.cars.length) data.cars[0].main = true
        store.save(data)
        this.refresh()
      }
    })
  }
})
