/**
 * 尺子：整页的主结构。
 * 实心段 = 已经买过的月份，虚线 = 还没买的，琥珀色记号 = 今天。
 * extra 是这次往后推了几个月，最多画到 4 格。
 */
Component({
  properties: {
    extra: { type: Number, value: 0 },
    endLabel: { type: String, value: '' },
    today: { type: Boolean, value: true }
  },

  data: { cols: [] },

  observers: {
    extra(v) { this.build(v) }
  },

  lifetimes: {
    attached() { this.build(this.data.extra) }
  },

  methods: {
    build(extra) {
      const e = Number(extra) || 0
      this.setData({
        cols: [
          { label: '12月', sub: '已缴', on: true },
          { label: '1月', sub: e >= 1 ? '续' : '待缴', on: e >= 1 },
          { label: '2月', sub: e >= 2 ? '续' : '待缴', on: e >= 2 },
          { label: '3月', sub: e >= 3 ? '续' : '待缴', on: e >= 3 }
        ]
      })
    }
  }
})
