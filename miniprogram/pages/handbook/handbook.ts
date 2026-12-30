// @ts-nocheck
const terms = require('../../data/terms')
const storage = require('../../utils/storage')
const solar = require('../../utils/solar')
const dateUtil = require('../../utils/date')

function pad(n) {
  return n < 10 ? '0' + n : '' + n
}

Page({
  data: {
    stats: { total: 0, streak: 0, favoriteCount: 0 },
    signedToday: false,
    todayText: '',
    term: terms[21],
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    cal: { title: '', cells: [] },
    favTerms: [],
    favPoems: [],
  },

  onLoad() {
    const now = new Date()
    this.year = now.getFullYear()
    this.month = now.getMonth() + 1
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const info = solar.getCurrentInfo(new Date())
    const term = info.current
    const sign = storage.getSigninStats()
    const favorites = storage.getFavorites()
    const termMap = {}
    terms.forEach(t => {
      termMap[t.id] = t
    })

    const favTerms = []
    const favPoems = []
    favorites.forEach(key => {
      const parts = String(key).split(':')
      const type = parts[0]
      const t = termMap[parts[1]]
      if (!t) return
      if (type === 'term') {
        favTerms.push(Object.assign({}, t, { dateLabel: pad(t.month) + '.' + pad(t.day) }))
      } else if (type === 'poem') {
        favPoems.push(t)
      }
    })

    const d = new Date()
    const week = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()]
    this.setData({
      stats: {
        total: sign.total,
        streak: sign.streak,
        favoriteCount: favorites.length,
      },
      signedToday: sign.signedToday,
      todayText: d.getMonth() + 1 + '月' + d.getDate() + '日 · 周' + week,
      term,
      favTerms,
      favPoems,
    })
    this.renderMonth()
  },

  renderMonth() {
    const sign = storage.getSigninStats()
    const cal = dateUtil.buildMonth(this.year, this.month)
    cal.cells = cal.cells.map(c => (c.empty ? c : Object.assign({}, c, { hasSign: !!sign.dateSet[c.date] })))
    this.setData({ cal })
  },

  prevMonth() {
    const m = dateUtil.addMonths(this.year, this.month, -1)
    this.year = m.year
    this.month = m.month
    this.renderMonth()
  },

  nextMonth() {
    const m = dateUtil.addMonths(this.year, this.month, 1)
    this.year = m.year
    this.month = m.month
    this.renderMonth()
  },

  onSign() {
    if (this.data.signedToday) {
      wx.showToast({ title: '今日已签到，静待明日', icon: 'none' })
      return
    }
    storage.addSignin()
    this.refresh()
    wx.showToast({ title: '今日已签到', icon: 'success' })
    if (wx.vibrateShort) wx.vibrateShort({ type: 'light' })
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/detail/detail?id=' + e.currentTarget.dataset.id })
  },

  goList() {
    wx.switchTab({ url: '/pages/list/list' })
  },

  goPoster() {
    wx.navigateTo({ url: '/pages/poster/poster?id=' + this.data.term.id })
  },
})
