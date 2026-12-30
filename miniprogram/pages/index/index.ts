import { getSpotDetailUrl } from '../../utils/cover'
import { spots } from '../../data/spots'
import { SpotCardVM, WalkStats } from '../../types/citywalk'
import { getCityById, getProvinces } from '../../utils/regions'
import { buildSpotCards, getVisitedSpotIds, getWalkStats, pickContinueRecommendations } from '../../utils/stats'
import { loadCheckins, loadFavorites, loadLastRegion } from '../../utils/store'
import { DayWatcher, startDayWatcher } from '../../utils/day'

/** 首页热门城市直达的业务 id：覆盖不同片区，均已在 R5 中有地点 */
const QUICK_CITY_IDS: string[] = [
  'beijing',
  'shanghai',
  'zhejiang-hangzhou',
  'shaanxi-xian',
  'chongqing',
  'sichuan-chengdu',
  'guangdong-guangzhou',
  'hainan-sanya',
]

/** 首页热门城市 chip 视图模型 */
interface QuickCityVM {
  id: string
  name: string
}

/** 把快捷城市 id 转成展示用视图模型；不存在的 id 会被跳过 */
function buildQuickCities(): QuickCityVM[] {
  const list: QuickCityVM[] = []
  for (const id of QUICK_CITY_IDS) {
    const city = getCityById(id)
    if (city) {
      list.push({ id: city.id, name: city.name })
    }
  }
  return list
}

const EMPTY_STATS: WalkStats = {
  visitedSpotCount: 0,
  totalSpotCount: 0,
  visitedCityCount: 0,
  totalCityCount: 0,
  visitedProvinceCount: 0,
  totalProvinceCount: 0,
  currentStreak: 0,
  favoriteCount: 0,
  totalCheckinCount: 0,
  totalSpotPercent: 0,
}

Page({
  /** 跨午夜监听句柄（E1）；页面隐藏/卸载时停止 */
  dayWatcher: null as DayWatcher | null,

  data: {
    stats: EMPTY_STATS as WalkStats,
    recommended: [] as SpotCardVM[],
    progressStyle: 'width: 0%;',
    /** 全国省级行政区数量（来自 data/regions.ts） */
    provinceCount: 0,
    /** 首页热门城市直达 chip */
    quickCities: [] as QuickCityVM[],
    /** F2：推荐区标题（“继续漫步”或“为你推荐”） */
    recommendTitle: '为你推荐',
    recommendEyebrow: 'CURATED FOR YOU',
    recommendHint: '',
  },

  /** 首次加载：写入首页静态入口数据（34 个省级数量与热门城市 chip） */
  onLoad() {
    this.setData({
      provinceCount: getProvinces().length,
      quickCities: buildQuickCities(),
    })
  },

  /** 每次回到首页：以本地存储为准刷新护照统计与推荐 */
  onShow() {
    this.refresh()
    this.watchDay()
  },

  /** 页面隐藏时停止跨午夜监听（E1） */
  onHide() {
    this.stopDayWatch()
  },

  /** 页面卸载时停止跨午夜监听（E1） */
  onUnload() {
    this.stopDayWatch()
  },

  /** 启动跨午夜监听（E1）：首页停留在前台跨过零点时自动刷新“今日”相关统计与推荐 */
  watchDay() {
    this.stopDayWatch()
    this.dayWatcher = startDayWatcher(() => {
      this.refresh()
    })
  },

  /** 停止跨午夜监听（E1）；重复调用安全 */
  stopDayWatch() {
    if (this.dayWatcher) {
      this.dayWatcher.stop()
      this.dayWatcher = null
    }
  },

  /**
   * 以本地存储为准，重新计算护照统计与推荐卡片。
   * F2 推荐优先级：上次浏览城市（优先收藏/featured/hot）→ 收藏未打卡 → 热门未打卡 → 其他未打卡 → 已打卡补足；
   * 有上次城市且仍有未打卡地点时，推荐区显示“继续漫步”，否则显示“为你推荐”。
   */
  refresh() {
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const stats = getWalkStats(checkins, favorites, spots, new Date(), getProvinces().length)
    const last = loadLastRegion()
    const lastCity = last ? getCityById(last.cityId) : undefined
    const visited = getVisitedSpotIds(checkins, spots)
    const hasLocalUnvisited = !!lastCity && spots.some(spot => spot.cityId === lastCity.id && !visited.has(spot.id))
    const picks = pickContinueRecommendations(spots, checkins, favorites, 3, lastCity ? lastCity.id : '')
    const allCards = buildSpotCards(spots, checkins, favorites, 'all')
    const cardById: Record<string, SpotCardVM> = {}
    for (const card of allCards) {
      cardById[card.id] = card
    }
    const recommended: SpotCardVM[] = []
    picks.forEach((spot, index) => {
      const card = cardById[spot.id]
      if (card) {
        recommended.push({ ...card, delay: index * 70 })
      }
    })
    this.setData({
      stats,
      recommended,
      progressStyle: `width: ${stats.totalSpotPercent}%;`,
      recommendTitle: hasLocalUnvisited ? '继续漫步' : '为你推荐',
      recommendEyebrow: hasLocalUnvisited ? 'KEEP WANDERING' : 'CURATED FOR YOU',
      recommendHint: hasLocalUnvisited && lastCity
        ? `上次停在${lastCity.name} · 收藏与热门优先`
        : '收藏未打卡与热门优先',
    })
  },

  /** 点击“开始漫步”：进入全部地点列表 */
  onStartWalk() {
    wx.navigateTo({ url: '/pages/spots/spots' })
  },

  /** 点击“查看全部”：进入全部地点列表 */
  onViewAll() {
    wx.navigateTo({ url: '/pages/spots/spots' })
  },

  /** 点击“打开地图”：切换到地图 tab */
  onOpenMap() {
    wx.switchTab({ url: '/pages/map/map' })
  },

  /** 点击推荐地点卡片：进入对应地点详情 */
  onSelectSpot(e: { detail?: { id?: string } }) {
    const id = e.detail && e.detail.id
    if (id) {
      wx.navigateTo({ url: getSpotDetailUrl(id) })
    }
  },

  /** 点击“全国漫步”卡片：进入区域选择页（默认打开第一个有地点的热门城市） */
  onOpenRegions() {
    wx.navigateTo({ url: '/pages/regions/regions' })
  },

  /**
   * 点击热门城市 chip：带着 cityId 进入区域选择页，直接打开该城市并显示地点。
   * @param e 事件对象；currentTarget.dataset.cityId 为城市 id
   */
  onQuickCity(e: { currentTarget?: { dataset?: { cityId?: string } } }) {
    const cityId = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.cityId || '') : ''
    if (!cityId) {
      return
    }
    wx.navigateTo({ url: `/pages/regions/regions?cityId=${cityId}` })
  },
})
