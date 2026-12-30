// @ts-nocheck
const terms = require('../../data/terms')
const storage = require('../../utils/storage')
const solar = require('../../utils/solar')

const DEFAULT = terms[21] // 冬至

Page({
  data: {
    term: DEFAULT,
    next: terms[0],
    countdown: 0,
    todayText: '',
    orderText: '',
    signedToday: false,
    stats: { total: 0, streak: 0, favorites: 0 },
    houList: DEFAULT.hou.map((text, i) => ({ label: ['一候', '二候', '三候'][i], text })),
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const info = solar.getCurrentInfo(new Date())
    const term = info.current
    const sign = storage.getSigninStats()
    const d = new Date()
    const week = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()]
    this.setData({
      term,
      next: info.nextTerm,
      countdown: info.countdown,
      todayText: d.getMonth() + 1 + '月' + d.getDate() + '日 · 周' + week,
      orderText: '第 ' + term.order + ' 个节气',
      signedToday: sign.signedToday,
      stats: {
        total: sign.total,
        streak: sign.streak,
        favorites: storage.getFavorites().length,
      },
      houList: term.hou.map((text, i) => ({ label: ['一候', '二候', '三候'][i], text })),
    })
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

  goDetail() {
    wx.navigateTo({ url: '/pages/detail/detail?id=' + this.data.term.id })
  },

  goList() {
    wx.switchTab({ url: '/pages/list/list' })
  },

  goHandbook() {
    wx.switchTab({ url: '/pages/handbook/handbook' })
  },
})
