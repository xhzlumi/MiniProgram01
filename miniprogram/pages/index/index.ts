import { spots } from '../../data/spots'
import { SpotCardVM, WalkStats } from '../../types/citywalk'
import { buildSpotCards, getWalkStats, pickRecommended } from '../../utils/stats'
import { loadCheckins, loadFavorites } from '../../utils/store'

const EMPTY_STATS: WalkStats = {
  visitedSpotCount: 0,
  totalSpotCount: 0,
  visitedCityCount: 0,
  totalCityCount: 0,
  currentStreak: 0,
  favoriteCount: 0,
  totalCheckinCount: 0,
  totalSpotPercent: 0,
}

Page({
  data: {
    stats: EMPTY_STATS as WalkStats,
    recommended: [] as SpotCardVM[],
    progressStyle: 'width: 0%;',
  },

  onShow() {
    this.refresh()
  },

  /** 以本地存储为准，重新计算护照统计与推荐卡片 */
  refresh() {
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const stats = getWalkStats(checkins, favorites, spots)
    const picks = pickRecommended(spots, checkins, 3)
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
    this.setData({ stats, recommended, progressStyle: `width: ${stats.totalSpotPercent}%;` })
  },

  onStartWalk() {
    wx.navigateTo({ url: '/pages/spots/spots' })
  },

  onViewAll() {
    wx.navigateTo({ url: '/pages/spots/spots' })
  },

  onOpenMap() {
    wx.switchTab({ url: '/pages/map/map' })
  },

  onSelectSpot(e: { detail?: { id?: string } }) {
    const id = e.detail && e.detail.id
    if (id) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    }
  },
})
