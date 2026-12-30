import { spots } from '../../data/spots'
import { CheckinItemVM, Spot } from '../../types/citywalk'
import { formatStampDate, toDateKey } from '../../utils/date'
import { buildSpotHistory } from '../../utils/stats'
import { addCheckin, loadCheckins, loadFavorites, toggleFavorite } from '../../utils/store'

Page({
  spotId: '',
  stampTimer: 0,

  data: {
    spot: null as Spot | null,
    notFound: false,
    checked: false,
    checkedToday: false,
    favorite: false,
    visitCount: 0,
    lastVisitText: '',
    history: [] as CheckinItemVM[],
    showStamp: false,
    stampDateText: '',
    checkinBusy: false,
  },

  onLoad(options: Record<string, string | undefined>) {
    const raw = options && options.id ? options.id : ''
    let id = raw
    try {
      id = decodeURIComponent(raw)
    } catch (error) {
      id = raw
    }
    this.spotId = id
    this.refresh(true)
  },

  onShow() {
    if (this.spotId) {
      this.refresh(false)
    }
  },

  onHide() {
    this.clearStampTimer()
    if (this.data.showStamp || this.data.checkinBusy) {
      this.setData({ showStamp: false, checkinBusy: false })
    }
  },

  onUnload() {
    this.clearStampTimer()
  },

  clearStampTimer() {
    if (this.stampTimer) {
      clearTimeout(this.stampTimer)
      this.stampTimer = 0
    }
  },

  /** 以本地存储为准刷新详情页的所有状态 */
  refresh(updateTitle: boolean = false) {
    const spot = spots.find(item => item.id === this.spotId) || null
    if (!spot) {
      this.clearStampTimer()
      if (updateTitle) {
        wx.setNavigationBarTitle({ title: '地点详情' })
      }
      this.setData({
        spot: null,
        notFound: true,
        checked: false,
        checkedToday: false,
        favorite: false,
        visitCount: 0,
        lastVisitText: '',
        history: [],
        showStamp: false,
        checkinBusy: false,
      })
      return
    }
    if (updateTitle) {
      wx.setNavigationBarTitle({ title: spot.name })
    }
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const records = checkins[spot.id] || []
    const history = buildSpotHistory(spot, checkins)
    const latest = history.length > 0 ? history[0] : null
    this.setData({
      spot,
      notFound: false,
      checked: records.length > 0,
      checkedToday: records.some(record => record.date === toDateKey(new Date())),
      favorite: favorites.indexOf(spot.id) >= 0,
      visitCount: records.length,
      lastVisitText: latest ? latest.dateTimeText : '',
      history,
    })
  },

  onToggleFavorite() {
    if (!this.data.spot) {
      return
    }
    const next = toggleFavorite(this.spotId)
    if (next === null) {
      wx.showToast({ title: '操作失败，请再试一次', icon: 'none' })
      return
    }
    wx.showToast({ title: next ? '已加入收藏' : '已取消收藏', icon: 'none', duration: 1200 })
    this.refresh(false)
  },

  onCheckin() {
    if (!this.data.spot || this.data.checkinBusy) {
      return
    }
    if (this.data.checkedToday) {
      wx.showToast({ title: '今天已经在这里打过卡啦', icon: 'none' })
      return
    }
    this.setData({ checkinBusy: true })
    const result = addCheckin(this.spotId)
    if (result === 'duplicate') {
      this.setData({ checkinBusy: false })
      wx.showToast({ title: '今天已经在这里打过卡啦', icon: 'none' })
      this.refresh(false)
      return
    }
    if (result === 'error') {
      this.setData({ checkinBusy: false })
      wx.showToast({ title: '保存失败，请再试一次', icon: 'none' })
      return
    }
    this.refresh(false)
    this.setData({
      showStamp: true,
      stampDateText: formatStampDate(new Date()),
      checkinBusy: false,
    })
    try {
      // 旧版类型声明里没有 type 字段，这里运行时传 light；不支持时会静默失败
      ;(wx as any).vibrateShort({ type: 'light', fail: () => undefined })
    } catch (error) {
      // 震动只是增强反馈，失败不影响打卡
    }
    this.clearStampTimer()
    this.stampTimer = setTimeout(() => {
      this.setData({ showStamp: false })
      this.stampTimer = 0
    }, 1600)
  },

  onGoMap() {
    if (!this.data.spot) {
      return
    }
    getApp<IAppOption>().globalData.mapFocusSpotId = this.spotId
    wx.switchTab({ url: '/pages/map/map' })
  },

  onBack() {
    wx.navigateBack({
      fail: () => {
        wx.switchTab({ url: '/pages/index/index' })
      },
    })
  },

  /** 印章遮罩上消费点击，避免穿透到底部操作条 */
  noop() {},
})
