const store = require('./utils/store.js')

App({
  globalData: {
    // 后端接入后，这里换成真实登录态
    session: null
  },

  onLaunch() {
    // 预留：wx.login + 后端换取 openid，用于把微信身份落到 tenant 上。
    // 注意：微信 openid / unionid 与支付宝 user_id 是两套体系，
    // 同一个租户要靠「车牌 + 手机号」归一到同一个 tenant_id，不能靠 openid。
  }
})
