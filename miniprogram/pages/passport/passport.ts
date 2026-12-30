import { getSpotDetailUrl } from '../../utils/cover'
import { spots } from '../../data/spots'
import { Checkins, WalkStats } from '../../types/citywalk'
import { getCityById, getProvinceById, getProvinces } from '../../utils/regions'
import { getVisitedSpotIds, getWalkStats } from '../../utils/stats'
import { loadCheckins, loadFavorites } from '../../utils/store'
import { DayWatcher, startDayWatcher } from '../../utils/day'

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

/** 护照集章册里的一枚印章格 */
interface StampVM {
  id: string
  name: string
  /** 印章里显示的首字（仅在已盖章时绘制） */
  char: string
  visited: boolean
}

/** 集章册的一个城市分组 */
interface CitySection {
  cityId: string
  cityName: string
  provinceName: string
  visitedCount: number
  totalCount: number
  spots: StampVM[]
}

/**
 * 生成本页 6 个成就徽章：全部由本地打卡/收藏统计推导，不新增存储。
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

/**
 * 按城市把全部地点分组成集章册：每个地点都占一格，visited 表示是否已盖章。
 * 城市顺序取地点数据中首次出现的顺序（成都、杭州、北京…），省名取 City 所属省级简称。
 * @param checkins 本地打卡记录
 * @returns 城市分组数组；没有地点时返回空数组
 */
function buildSections(checkins: Checkins): CitySection[] {
  const visited = getVisitedSpotIds(checkins, spots)
  const sections: CitySection[] = []
  const indexByKey: Record<string, number> = {}
  for (const spot of spots) {
    const key = spot.cityId || spot.city
    let index = indexByKey[key]
    if (typeof index !== 'number') {
      const city = spot.cityId ? getCityById(spot.cityId) : undefined
      const province = city ? getProvinceById(city.provinceId) : undefined
      sections.push({
        cityId: key,
        cityName: spot.city,
        provinceName: province ? province.shortName : '',
        visitedCount: 0,
        totalCount: 0,
        spots: [],
      })
      index = sections.length - 1
      indexByKey[key] = index
    }
    const section = sections[index]
    const isVisited = visited.has(spot.id)
    section.spots.push({
      id: spot.id,
      name: spot.name,
      char: spot.name.slice(0, 1),
      visited: isVisited,
    })
    section.totalCount += 1
    if (isVisited) {
      section.visitedCount += 1
    }
  }
  return sections
}

Page({
  /** 跨午夜监听句柄（E1）；页面隐藏/卸载时停止 */
  dayWatcher: null as DayWatcher | null,

  data: {
    stats: EMPTY_STATS as WalkStats,
    progressStyle: 'width: 0%;',
    badges: [] as BadgeVM[],
    sections: [] as CitySection[],
    unlockedCount: 0,
    hasVisits: false,
  },

  /** 每次显示护照页：以本地打卡/收藏刷新统计、徽章与集章册（从详情页返回也会更新） */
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
   * 统计（地点/城市/省份/收藏/连续天数）、已打卡热门地点数、6 个徽章与按城市分组的集章册。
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
    this.setData({
      stats,
      progressStyle: `width: ${stats.totalSpotPercent}%;`,
      badges,
      sections: buildSections(checkins),
      unlockedCount,
      hasVisits: stats.visitedSpotCount > 0,
    })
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
