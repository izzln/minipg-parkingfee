# 泊安停车 · 微信小程序

原生 WXML/WXSS，没有构建步骤，直接用微信开发者工具打开本目录（`miniprogram/`）。

## 打开

1. 微信开发者工具 → 导入项目
2. 目录选这个 `miniprogram/` 文件夹
3. AppID 选「测试号」（`project.config.json` 里是 `touristappid`，游客模式也能预览）

## 页面

| 路径 | 是什么 | 入口 |
|---|---|---|
| `pages/card/card` | 月卡状态：还剩几天、尺子、续费 | 首页（tab） |
| `pages/renew/renew` | 选月数、选支付方式 | 首页「续费」 |
| `pages/alipay/alipay` | 微信内→支付宝的小程序码那一屏 | 续费页选支付宝 |
| `pages/done/done` | 已续费：同一把尺子变长了 | 支付完成 |
| `pages/mine/mine` | 我的 | tab |
| `pages/cars/cars` | 车牌绑定、设主车、解绑 | 首页点车牌 / 我的 |
| `pages/invoice/invoice` | 可开票金额、抬头、开票记录 | 我的 / 已续费页 |

组件：`components/ruler` —— 尺子，四个页面在用。

## 现在是真的

- 页面跳转、状态回填、本地持久化（`utils/store.js`，存 `wx.storage`）
- 续费后 `paidTo` 顺延、订单落库、金额随之变化
- 车牌增删改、主车切换、格式校验
- 发票：可开票金额按未开票订单实时算，开完归零，记录进列表
- 支付宝二维码用 canvas 画出来，**能真的存进相册**（含相册权限被拒时的引导）

## 现在是假的（都标了 TODO）

| 位置 | 现状 | 接真时要做什么 |
|---|---|---|
| `utils/pay.js` `payWithWechat` | 弹窗代替收银台 | 后端下单拿 `prepay_id`，调 `wx.requestPayment` |
| `pages/alipay` 的码 | 固定种子画的占位图，扫不出东西 | 后端 `alipay.open.app.qrcode.create` 生成带 `orderNo + sign` 的小程序码，前端展示图片即可 |
| `pages/alipay` `markPaid` | 「演示：我已经付好了」按钮 | 删掉。真实场景由支付宝回调改状态，微信侧 `onShow` 拉一次订单状态 |
| `pages/cars` `addCar` | 弹窗手输车牌 | `wx.chooseMedia` 拍行驶证 → OCR → 人工确认 → 提交审核 |
| `utils/store.js` | 本地 storage | 换成 request，函数签名已经是可异步的形状 |
| `app.js` `onLaunch` | 空 | `wx.login` 换 openid，后端落 `tenant` |

## 两个容易踩的坑（写在这里免得忘）

1. **微信里唤不起支付宝**。`alipays://` 会被拦，H5 直链也会被拦。
   所以只有「存码 → 支付宝扫相册」这一条路，别想着加个按钮跳过去。
2. **双端身份归一**。微信的 `openid/unionid` 和支付宝的 `user_id` 是两套体系，
   同一个租户要靠「车牌 + 手机号」归到同一个 `tenant_id`，不能靠 openid。
