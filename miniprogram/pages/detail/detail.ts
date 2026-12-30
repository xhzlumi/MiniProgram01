import { spots } from '../../data/spots'
import { CheckinItemVM, Spot } from '../../types/citywalk'
import { formatStampDate, toDateKey } from '../../utils/date'
import { getCityById, getCityKindLabel, getProvinceById } from '../../utils/regions'
import { buildSpotHistory } from '../../utils/stats'
import { addCheckin, loadCheckins, loadFavorites, toggleFavorite } from '../../utils/store'

/**
 * 取详情页的省/市层级文案（R11）：
 * - 省 / 自治区城市显示“省简称 / 城市官方全称”（如“浙江 / 杭州市”“云南 / 大理白族自治州”）；
 * - 直辖市 / 特别行政区显示“北京（直辖市）”“香港（特别行政区）”；
 * - 找不到地区数据时退回地点自身城市短名（旧数据兜底）。
 * @param spot 地点数据
 * @returns 可直接展示的层级文案
 */
function buildRegionPath(spot: Spot): string {
  const city = spot.cityId ? getCityById(spot.cityId) : undefined
  if (!city) {
    return spot.city
  }
  const province = getProvinceById(city.provinceId)
  const singleLayer = !!province && (province.type === 'municipality' || province.type === 'specialAdministrativeRegion')
  if (province && singleLayer) {
    return `${city.name}（${getCityKindLabel(city) || '直辖市'}）`
  }
  return province ? `${province.shortName} / ${city.fullName}` : city.fullName
}

Page({
  spotId: '',
  stampTimer: 0,

  data: {
    spot: null as Spot | null,
    notFound: false,
    /** 省/市层级文案（如“浙江 / 杭州市”“北京（直辖市）”） */
    regionPath: '',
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

  /** 读取地点 id（含 URI 解码兜底）并刷新详情；id 来自路径参数 ?id= */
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

  /** 每次显示（如从地图或其他页面返回）时以本地存储刷新打卡与收藏状态 */
  onShow() {
    if (this.spotId) {
      this.refresh(false)
    }
  },

  /** 页面隐藏时清理印章计时器，并收起印章、恢复打卡按钮状态 */
  onHide() {
    this.clearStampTimer()
    if (this.data.showStamp || this.data.checkinBusy) {
      this.setData({ showStamp: false, checkinBusy: false })
    }
  },

  /** 页面卸载时清理印章计时器 */
  onUnload() {
    this.clearStampTimer()
  },

  /** 清理打卡印章的自动收起计时器（重复调用安全） */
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
        regionPath: '',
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
      regionPath: buildRegionPath(spot),
      checked: records.length > 0,
      checkedToday: records.some(record => record.date === toDateKey(new Date())),
      favorite: favorites.indexOf(spot.id) >= 0,
      visitCount: records.length,
      lastVisitText: latest ? latest.dateTimeText : '',
      history,
    })
  },

  /** 切换收藏状态：写入失败提示不改状态；成功提示并立即刷新页面数据 */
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

  /**
   * 点击打卡：已打卡/重复/写入失败均给出提示并保持状态；
   * 成功则以本地存储刷新状态、展示印章动效并轻震动（震动失败不影响打卡）。
   */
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

  /** 从详情页查看地图：沿用 globalData.mapFocusSpotId 协议并切到地图 tab */
  onGoMap() {
    if (!this.data.spot) {
      return
    }
    getApp<IAppOption>().globalData.mapFocusSpotId = this.spotId
    wx.switchTab({ url: '/pages/map/map' })
  },

  /** 返回上一页；没有上一页时回到首页 */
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
