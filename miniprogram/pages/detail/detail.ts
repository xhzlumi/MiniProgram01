// @ts-nocheck
const terms = require('../../data/terms')
const storage = require('../../utils/storage')

Page({
  data: {
    term: null,
    houList: [],
    isFavTerm: false,
    isFavPoem: false,
  },

  onLoad(options) {
    const id = options && options.id
    const term = terms.find(t => t.id === id) || terms[21]
    this.termId = term.id
    this.setData({
      term,
      houList: term.hou.map((text, i) => ({ label: ['一候', '二候', '三候'][i], text })),
    })
    wx.setNavigationBarTitle({ title: term.name })
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const id = this.termId
    this.setData({
      isFavTerm: storage.isFavorite('term:' + id),
      isFavPoem: storage.isFavorite('poem:' + id),
    })
  },

  onFavTerm() {
    const now = storage.toggleFavorite('term:' + this.termId)
    this.setData({ isFavTerm: now })
    wx.showToast({ title: now ? '已收藏节气' : '已取消收藏节气', icon: 'none' })
  },

  onFavPoem() {
    const now = storage.toggleFavorite('poem:' + this.termId)
    this.setData({ isFavPoem: now })
    wx.showToast({ title: now ? '已收藏诗句' : '已取消收藏诗句', icon: 'none' })
  },

  goPoster() {
    wx.navigateTo({ url: '/pages/poster/poster?id=' + this.termId })
  },

  onShareAppMessage() {
    const term = this.data.term || terms[21]
    return {
      title: term.name + ' · ' + term.tagline,
      path: '/pages/detail/detail?id=' + term.id,
    }
  },
})
