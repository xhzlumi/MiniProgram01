import { spots } from '../../data/spots'
import { SpotCardVM, SpotFilter } from '../../types/citywalk'
import { buildSpotCards, getVisitedSpotIds } from '../../utils/stats'
import { loadCheckins, loadFavorites } from '../../utils/store'

interface FilterOption {
  key: SpotFilter
  label: string
  count: number
}

Page({
  data: {
    activeFilter: 'all' as SpotFilter,
    filters: [] as FilterOption[],
    visibleSpots: [] as SpotCardVM[],
    totalCount: spots.length,
    visitedCount: 0,
  },

  onShow() {
    this.refreshView(this.data.activeFilter)
  },

  /** 以存储为准重算筛选数量与可见卡片；filter 同时写回 data */
  refreshView(filter: SpotFilter) {
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const visitedCount = getVisitedSpotIds(checkins, spots).size
    const totalCount = spots.length
    const filters: FilterOption[] = [
      { key: 'all', label: '全部', count: totalCount },
      { key: 'unvisited', label: '未打卡', count: totalCount - visitedCount },
      { key: 'visited', label: '已打卡', count: visitedCount },
    ]
    const visibleSpots = buildSpotCards(spots, checkins, favorites, filter)
    this.setData({ activeFilter: filter, filters, visibleSpots, totalCount, visitedCount })
  },

  onFilterTap(e: { currentTarget?: { dataset?: { key?: string } } }) {
    const raw = e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.key : ''
    if (raw === 'all' || raw === 'unvisited' || raw === 'visited') {
      this.refreshView(raw)
    }
  },

  onClearFilter() {
    this.refreshView('all')
  },

  onSelectSpot(e: { detail?: { id?: string } }) {
    const id = e.detail && e.detail.id
    if (id) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    }
  },
})
