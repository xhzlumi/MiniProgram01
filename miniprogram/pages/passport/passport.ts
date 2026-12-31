import { getSpotDetailUrl } from '../../utils/cover'
import { spots } from '../../data/spots'
import { WalkStats } from '../../types/citywalk'
import { getProvinces } from '../../utils/regions'
import { getVisitedSpotIds, getWalkStats } from '../../utils/stats'
import { loadCheckins, loadFavorites } from '../../utils/store'
import { DayWatcher, startDayWatcher } from '../../utils/day'
import {
  Album,
  AlbumCity,
  AlbumProvince,
  AlbumStatus,
  AlbumView,
  buildAlbum,
  filterAlbum,
  getProvinceFilterOptions,
  getRegionFilterOptions,
  ProvinceFilterOption,
  RegionFilterOption,
} from '../../utils/passport'

/** 尚未加载数据时的空统计，字段与 WalkStats 保持一致 */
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

/** 徽章基础视图模型（statusText 在 buildBadges 中补上） */
interface BadgeBase {
  key: string
  name: string
  mark: string
  description: string
  unlocked: boolean
  progressText: string
}

/** 成就徽章视图模型 */
interface BadgeVM extends BadgeBase {
  /** “已解锁”或“进度 x/y” */
  statusText: string
}

/**
 * 生成本页 6 个成就徽章：全部由本地打卡/收藏统计推导，不新增存储。
 * 注意：徽章始终按全量 186 格统计，不受集章册检索/筛选影响。
 * @param stats 当前 WalkStats（已打卡地点/城市/省份、收藏数、连续天数）
 * @param hotVisitedCount 已打卡的热门地点数
 * @returns 徽章视图数组；每个徽章都带解锁状态、进度与可展示的 statusText
 */
function buildBadges(stats: WalkStats, hotVisitedCount: number): BadgeVM[] {
  const base: BadgeBase[] = [
    {
      key: 'first',
      name: '第一枚印章',
      mark: '印',
      description: '完成第一次打卡',
      unlocked: stats.visitedSpotCount >= 1,
      progressText: `${Math.min(stats.visitedSpotCount, 1)}/1`,
    },
    {
      key: 'city',
      name: '城市漫步者',
      mark: '城',
      description: '走过 3 座城市',
      unlocked: stats.visitedCityCount >= 3,
      progressText: `${Math.min(stats.visitedCityCount, 3)}/3`,
    },
    {
      key: 'province',
      name: '省级旅人',
      mark: '省',
      description: '走过 2 个省份',
      unlocked: stats.visitedProvinceCount >= 2,
      progressText: `${Math.min(stats.visitedProvinceCount, 2)}/2`,
    },
    {
      key: 'hot',
      name: '热门捕手',
      mark: '热',
      description: '打卡 5 个热门地点',
      unlocked: hotVisitedCount >= 5,
      progressText: `${Math.min(hotVisitedCount, 5)}/5`,
    },
    {
      key: 'collector',
      name: '收藏家',
      mark: '藏',
      description: '收藏 5 个地点',
      unlocked: stats.favoriteCount >= 5,
      progressText: `${Math.min(stats.favoriteCount, 5)}/5`,
    },
    {
      key: 'streak',
      name: '三日不辍',
      mark: '恒',
      description: '连续打卡 3 天',
      unlocked: stats.currentStreak >= 3,
      progressText: `${Math.min(stats.currentStreak, 3)}/3`,
    },
  ]
  return base.map(badge => ({
    ...badge,
    statusText: badge.unlocked ? '已解锁' : `进度 ${badge.progressText}`,
  }))
}

Page({
  /** 跨午夜监听句柄（E1）；页面隐藏/卸载时停止 */
  dayWatcher: null as DayWatcher | null,
  /** 完整集章册（31 省 / 60 城 / 186 格）；每次 refresh 重建，筛选在其上做纯函数过滤 */
  album: null as Album | null,

  data: {
    stats: EMPTY_STATS as WalkStats,
    progressStyle: 'width: 0%;',
    badges: [] as BadgeVM[],
    unlockedCount: 0,
    hasVisits: false,
    // ---------- 集章册检索与筛选（2026-12-31） ----------
    /** 搜索关键词：地点名 / 城市 / 省份 / 大区 / 分类 / 一句话摘要 */
    searchKeyword: '',
    /** 当前大区筛选；'all' 表示全部 */
    activeRegion: 'all',
    /** 当前省份筛选；'all' 表示全部 */
    activeProvince: 'all',
    /** 点亮状态筛选：全部 / 已点亮 / 未点亮（按城市卡是否有至少 1 枚印章） */
    activeStatus: 'all' as AlbumStatus,
    /** 集章册视图：按城市 / 按省份（2026-12-31 P1） */
    albumView: 'city' as AlbumView,
    /** 大区筛选 chips（全部 + 7 个有地点大区，带总格数） */
    regionOptions: [] as RegionFilterOption[],
    /** 省份筛选 chips（全部 + 当前大区下有地点的省份，带已点亮/总格数） */
    provinceOptions: [] as ProvinceFilterOption[],
    /** 按城市视图的筛选结果（城市卡） */
    citySections: [] as AlbumCity[],
    /** 按省份视图的筛选结果（省份汇总卡；按大区 → 省份 → 城市顺序） */
    provinceSections: [] as AlbumProvince[],
    /** 当前结果的城市数（按实际命中城市计） */
    resultCityCount: 0,
    /** 当前实际展示的印章格数（关键词只命中部分地点时按命中格计） */
    resultSpotCount: 0,
    /** 当前实际展示的已点亮格数 */
    resultVisitedCount: 0,
    /** 是否处于任意筛选/搜索状态（决定“重置”按钮与摘要文案） */
    hasActiveFilter: false,
    /** 当前筛选是否有结果（false 时展示空状态） */
    hasAlbumResult: true,
  },

  /** 每次显示护照页：以本地打卡/收藏刷新统计、徽章与集章册（从详情页返回也会更新，但保留筛选） */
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

  /** 启动跨午夜监听（E1）：护照页停留跨过零点时重新计算连续天数、徽章与集章册 */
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
   * 以存储为准重算护照页数据：
   * 统计（地点/城市/省份/收藏/连续天数）、已打卡热门地点数、6 个徽章与完整集章册。
   * 顶部摘要与徽章始终按全量 186 格计算；集章册筛选状态保留并重新应用。
   */
  refresh() {
    const now = new Date()
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const stats = getWalkStats(checkins, favorites, spots, now, getProvinces().length)
    const visited = getVisitedSpotIds(checkins, spots)
    let hotVisitedCount = 0
    for (const spot of spots) {
      if (spot.hot === true && visited.has(spot.id)) {
        hotVisitedCount += 1
      }
    }
    const badges = buildBadges(stats, hotVisitedCount)
    const unlockedCount = badges.filter(badge => badge.unlocked).length
    this.album = buildAlbum(checkins)
    this.setData({
      stats,
      progressStyle: `width: ${stats.totalSpotPercent}%;`,
      badges,
      unlockedCount,
      hasVisits: stats.visitedSpotCount > 0,
    })
    // 在最新打卡数据上重新应用当前筛选（从详情页返回不丢筛选）
    this.applyAlbumFilters()
  },

  /**
   * 按当前筛选条件（搜索词 / 大区 / 省份 / 状态）重新计算集章册结果与 chips。
   * 纯函数过滤在 utils/passport.ts 中完成；这里只负责把结果 setData 给视图。
   * 若大区或省份在当前数据中已不存在，会自动回退到“全部”，避免空筛选卡死。
   */
  applyAlbumFilters() {
    const album = this.album
    if (!album) {
      return
    }
    const regionOptions = getRegionFilterOptions(album)
    let activeRegion = this.data.activeRegion || 'all'
    if (activeRegion !== 'all' && !regionOptions.some(option => option.key === activeRegion)) {
      activeRegion = 'all'
    }
    const provinceOptions = getProvinceFilterOptions(album, activeRegion)
    let activeProvince = this.data.activeProvince || 'all'
    if (activeProvince !== 'all' && !provinceOptions.some(option => option.key === activeProvince)) {
      activeProvince = 'all'
    }
    const result = filterAlbum(album, {
      keyword: this.data.searchKeyword,
      region: activeRegion,
      provinceId: activeProvince,
      status: this.data.activeStatus,
    })
    const keyword = (this.data.searchKeyword || '').trim()
    const hasActiveFilter = !!keyword || activeRegion !== 'all' || activeProvince !== 'all' || this.data.activeStatus !== 'all'
    this.setData({
      regionOptions,
      provinceOptions,
      activeRegion,
      activeProvince,
      citySections: result.cities,
      provinceSections: result.provinces,
      resultCityCount: result.matchedCityCount,
      resultSpotCount: result.matchedSpotCount,
      resultVisitedCount: result.matchedVisitedCount,
      hasAlbumResult: result.matchedCityCount > 0,
      hasActiveFilter,
    })
  },

  /**
   * 搜索输入：实时过滤（地点名 / 城市 / 省份 / 大区 / 分类 / 摘要）。
   * @param e 输入事件，e.detail.value 为当前文本
   */
  onSearchInput(e: WechatMiniprogram.Input) {
    const value = e && e.detail && typeof e.detail.value === 'string' ? e.detail.value : ''
    this.setData({ searchKeyword: value })
    this.applyAlbumFilters()
  },

  /** 清空搜索词（保留大区/省份/状态筛选） */
  onClearSearch() {
    if (!this.data.searchKeyword) {
      return
    }
    this.setData({ searchKeyword: '' })
    this.applyAlbumFilters()
  },

  /**
   * 点击大区 chip：切换大区并把省份重置为“全部”（省份 chips 只列当前大区有地点的省）。
   * @param e 事件对象；dataset.key 为大区名或 all
   */
  onRegionTap(e: { currentTarget?: { dataset?: { key?: string } } }) {
    const key = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.key || '') : ''
    if (!key || key === this.data.activeRegion) {
      return
    }
    this.setData({ activeRegion: key, activeProvince: 'all' })
    this.applyAlbumFilters()
  },

  /**
   * 点击省份 chip：只显示该省的城市卡（按省份视图下只显示该省卡）。
   * @param e 事件对象；dataset.key 为省份 id 或 all
   */
  onProvinceTap(e: { currentTarget?: { dataset?: { key?: string } } }) {
    const key = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.key || '') : ''
    if (!key || key === this.data.activeProvince) {
      return
    }
    this.setData({ activeProvince: key })
    this.applyAlbumFilters()
  },

  /**
   * 点击点亮状态 chip：全部 / 已点亮 / 未点亮（按城市卡是否有至少 1 枚印章）。
   * @param e 事件对象；dataset.status 为 all / visited / unvisited
   */
  onStatusTap(e: { currentTarget?: { dataset?: { status?: string } } }) {
    const raw = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.status || '') : ''
    const status: AlbumStatus = raw === 'visited' || raw === 'unvisited' ? raw : 'all'
    if (status === this.data.activeStatus) {
      return
    }
    this.setData({ activeStatus: status })
    this.applyAlbumFilters()
  },

  /**
   * 切换集章册视图：按城市（60 张城市卡）/ 按省份（31 张省份汇总卡）。
   * 视图切换不改变当前搜索、大区、省份、状态筛选，也不改变全量统计。
   * @param e 事件对象；dataset.view 为 city / province
   */
  onViewTap(e: { currentTarget?: { dataset?: { view?: string } } }) {
    const raw = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.view || '') : ''
    const view: AlbumView = raw === 'province' ? 'province' : 'city'
    if (view === this.data.albumView) {
      return
    }
    this.setData({ albumView: view })
  },

  /** 重置全部检索/筛选条件（保留当前视图）；空状态按钮与结果行“重置”共用 */
  onResetFilters() {
    if (!this.data.hasActiveFilter) {
      return
    }
    this.setData({
      searchKeyword: '',
      activeRegion: 'all',
      activeProvince: 'all',
      activeStatus: 'all',
    })
    this.applyAlbumFilters()
  },

  /**
   * 点击任意印章格（已盖章或空白）：进入该地点详情查看/打卡。
   * @param e 事件对象；currentTarget.dataset.id 为地点 id
   */
  onSpotTap(e: { currentTarget?: { dataset?: { id?: string } } }) {
    const id = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.id || '') : ''
    if (id) {
      wx.navigateTo({ url: getSpotDetailUrl(id) })
    }
  },

  /** 空状态按钮：进入地点列表挑一个地点开始集章 */
  onGoList() {
    wx.navigateTo({ url: '/pages/spots/spots' })
  },
})
