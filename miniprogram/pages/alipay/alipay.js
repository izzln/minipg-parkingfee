const store = require('../../utils/store.js')
const pay = require('../../utils/pay.js')

Page({
  data: {
    carId: '',
    months: 3,
    amount: 0,
    amountText: '',
    site: '',
    plate: '',
    orderNo: '',
    saving: false,
    steps: [
      { n: '1', t: '长按上面那张码', s: '选「保存图片」' },
      { n: '2', t: '打开支付宝', s: '点「扫一扫」' },
      { n: '3', t: '点右上角相册', s: '选中这张图' }
    ]
  },

  onLoad(q) {
    const car = store.carById(q.carId) || store.mainCar()
    const months = Number(q.months) || 1
    const amount = Number(q.amount) || car.planPrice * months
    this.setData({
      carId: car.id,
      months,
      amount,
      amountText: store.money(amount),
      site: car.site,
      plate: car.plate,
      orderNo: pay.createOrderNo()
    })
  },

  onReady() {
    this.drawQR()
  },

  /**
   * 画一张占位的「支付宝小程序码」。
   * 真接入时把这里换成后端下发的图片：后端用 alipay.open.app.qrcode.create
   * 生成带 page + query(orderNo, sign) 的小程序码，前端只负责展示。
   * 现在这张码扫不出东西，只是让版式成立。
   */
  drawQR() {
    const query = wx.createSelectorQuery()
    query.select('#qr').fields({ node: true, size: true }).exec((res) => {
      const info = res && res[0]
      if (!info || !info.node) return
      const canvas = info.node
      const ctx = canvas.getContext('2d')
      const win = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      const dpr = win.pixelRatio || 2
      const size = info.width

      canvas.width = size * dpr
      canvas.height = size * dpr
      ctx.scale(dpr, dpr)

      const N = 25
      const cell = size / N
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, size, size)
      ctx.fillStyle = '#0B0F12'
      ctx.strokeStyle = '#0B0F12'

      const inFinder = (x, y) =>
        (x < 7 && y < 7) || (x > N - 8 && y < 7) || (x < 7 && y > N - 8)

      // 固定种子，保证每次画出来一样（否则每次进页面图案都变，像 bug）
      let s = 23
      const rnd = () => {
        s = (s * 1103515245 + 12345) % 2147483648
        return s / 2147483648
      }

      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          if (inFinder(x, y)) continue
          if (rnd() > 0.5) {
            ctx.fillRect(x * cell + cell * 0.12, y * cell + cell * 0.12, cell * 0.76, cell * 0.76)
          }
        }
      }

      const finder = (x, y) => {
        ctx.lineWidth = cell
        ctx.strokeRect(x * cell + cell / 2, y * cell + cell / 2, cell * 6, cell * 6)
        ctx.fillRect(x * cell + cell * 2, y * cell + cell * 2, cell * 3, cell * 3)
      }
      finder(0, 0)
      finder(N - 7, 0)
      finder(0, N - 7)

      this.canvas = canvas
    })
  },

  saveQR() {
    if (!this.canvas) {
      wx.showToast({ title: '码还没画好', icon: 'none' })
      return
    }
    if (this.data.saving) return
    this.setData({ saving: true })
    wx.showLoading({ title: '保存中', mask: true })

    wx.canvasToTempFilePath({
      canvas: this.canvas,
      success: (res) => {
        wx.saveImageToPhotosAlbum({
          filePath: res.tempFilePath,
          success: () => {
            wx.hideLoading()
            this.setData({ saving: false })
            wx.showToast({ title: '已存进相册', icon: 'none' })
          },
          fail: (err) => {
            wx.hideLoading()
            this.setData({ saving: false })
            const msg = (err && err.errMsg) || ''
            if (msg.indexOf('auth') >= 0 || msg.indexOf('deny') >= 0) {
              wx.showModal({
                title: '需要相册权限',
                content: '去设置里打开「保存到相册」，回来再点一次。',
                confirmText: '去设置',
                success: (r) => {
                  if (r.confirm) wx.openSetting()
                }
              })
            } else {
              wx.showToast({ title: '保存失败，长按图片也能存', icon: 'none' })
            }
          }
        })
      },
      fail: () => {
        wx.hideLoading()
        this.setData({ saving: false })
        wx.showToast({ title: '生成图片失败', icon: 'none' })
      }
    })
  },

  /**
   * 演示用快捷入口。
   * 真实场景里这一跳由支付宝小程序的支付回调触发，微信侧靠 onShow 拉状态，
   * 用户不需要点任何东西。这里留着是为了走通流程。
   */
  markPaid() {
    const res = store.renew(this.data.carId, this.data.months, 'alipay')
    wx.redirectTo({ url: '/pages/done/done?orderId=' + res.order.id })
  }
})
