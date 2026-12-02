/**
 * 支付层。
 *
 * 真实接入时：
 *   微信 —— 后端下单拿 prepay_id，返回 timeStamp / nonceStr / package / signType / paySign，
 *           前端调 wx.requestPayment，成功后由后端回调改状态（前端只做展示）。
 *   支付宝 —— 这里唤不起。后端生成支付宝小程序码（page + query 带 orderNo），
 *           客户保存图片去支付宝扫，付款在支付宝小程序里完成。
 *
 * 现在两个通道都是假的，只是让流程能走完。
 */

function payWithWechat(order) {
  return new Promise((resolve) => {
    wx.showModal({
      title: '示例环境',
      content: '这里应该调 wx.requestPayment。当前没有商户号，只演示流程。',
      confirmText: '知道了',
      showCancel: false,
      success: () => resolve({ ok: true, mock: true, order })
    })
  })
}

function createOrderNo() {
  const p = (n) => (n < 10 ? '0' + n : '' + n)
  const d = new Date()
  return (
    'PO' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
    p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds())
  )
}

module.exports = { payWithWechat, createOrderNo }
