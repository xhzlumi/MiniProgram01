// @ts-nocheck
const terms = require('../../data/terms')
const solar = require('../../utils/solar')

function pad(n) {
  return n < 10 ? '0' + n : '' + n
}

Page({
  data: {
    seasons: ['全部', '春', '夏', '秋', '冬'],
    activeSeason: '全部',
    list: [],
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const info = solar.getCurrentInfo(new Date())
    const curId = info.current.id
    const active = this.data.activeSeason
    const list = terms
      .filter(t => active === '全部' || t.season === active)
      .map(t =>
        Object.assign({}, t, {
          isCurrent: t.id === curId,
          dateLabel: pad(t.month) + '.' + pad(t.day),
        })
      )
    this.setData({ list })
  },

  onSeason(e) {
    this.setData({ activeSeason: e.currentTarget.dataset.season })
    this.refresh()
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/detail/detail?id=' + e.currentTarget.dataset.id })
  },
})
