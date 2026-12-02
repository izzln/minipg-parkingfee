/**
 * 品牌与环境的单一入口。
 *
 * 名字还没定。这里先用功能名顶着——定了只改 APP_NAME 这一行，
 * 或者跑一次 scripts/rename-app.sh <新名字>，全仓库一起换。
 */
module.exports = {
  APP_NAME: '车位月卡',
  // 演示开关：关掉之后，那些「演示：我已经付好了」的快捷入口就不该再出现
  DEMO_MODE: true
}
