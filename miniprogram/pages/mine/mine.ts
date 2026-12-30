import { spots } from '../../data/spots'
import { CalendarCell, CheckinItemVM, SpotCardVM, WalkStats } from '../../types/citywalk'
import { formatDayLabel, toDateKey } from '../../utils/date'
import {
  buildDayRecords,
  buildMonthCalendar,
  buildRecentRecords,
  buildSpotCards,
  getCheckinDateSet,
  getWalkStats,
} from '../../utils/stats'
import { clearAllWalkData, loadCheckins, loadFavorites } from '../../utils/store'

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日']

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
  cursorYear: 0,
  cursorMonth: 1,

  data: {
    stats: EMPTY_STATS as WalkStats,
    progressStyle: 'width: 0%;',
    weekLabels: WEEK_LABELS,
    monthTitle: '',
    blanks: [] as number[],
    cells: [] as CalendarCell[],
    isCurrentMonth: true,
    selectedDate: '',
    dayTitle: '',
    dayRecords: [] as CheckinItemVM[],
    recentRecords: [] as CheckinItemVM[],
    favoriteCards: [] as SpotCardVM[],
  },

  onLoad() {
    const now = new Date()
    this.cursorYear = now.getFullYear()
    this.cursorMonth = now.getMonth() + 1
    this.setData({ selectedDate: toDateKey(now) })
  },

  onShow() {
    this.refresh()
  },

  /** 以存储为准，重算统计、月历、当日明细、最近打卡与收藏 */
  refresh() {
    const now = new Date()
    const todayKey = toDateKey(now)
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const stats = getWalkStats(checkins, favorites, spots, now)
    const dateSet = getCheckinDateSet(checkins, spots)
    const selectedDate = this.data.selectedDate
    const calendar = buildMonthCalendar(this.cursorYear, this.cursorMonth, dateSet, todayKey, selectedDate)
    const blanks: number[] = []
    for (let index = 0; index < calendar.offset; index += 1) {
      blanks.push(index)
    }
    const dayRecords = selectedDate ? buildDayRecords(checkins, spots, selectedDate) : []
    const dayTitle = selectedDate ? `${formatDayLabel(selectedDate)} · ${dayRecords.length} 个地点` : ''
    const recentRecords = buildRecentRecords(checkins, spots, 5)
    const favoriteCards = buildSpotCards(spots, checkins, favorites, 'all').filter(card => card.favorite)
    this.setData({
      stats,
      progressStyle: `width: ${stats.totalSpotPercent}%;`,
      monthTitle: calendar.title,
      blanks,
      cells: calendar.cells,
      isCurrentMonth: this.cursorYear === now.getFullYear() && this.cursorMonth === now.getMonth() + 1,
      dayTitle,
      dayRecords,
      recentRecords,
      favoriteCards,
    })
  },

  shiftMonth(delta: number) {
    let year = this.cursorYear
    let month = this.cursorMonth + delta
    if (month < 1) {
      month = 12
      year -= 1
    } else if (month > 12) {
      month = 1
      year += 1
    }
    this.cursorYear = year
    this.cursorMonth = month
    const now = new Date()
    const isCurrent = year === now.getFullYear() && month === now.getMonth() + 1
    this.setData({ selectedDate: isCurrent ? toDateKey(now) : '' })
    this.refresh()
  },

  onPrevMonth() {
    this.shiftMonth(-1)
  },

  onNextMonth() {
    this.shiftMonth(1)
  },

  onBackToThisMonth() {
    const now = new Date()
    this.cursorYear = now.getFullYear()
    this.cursorMonth = now.getMonth() + 1
    this.setData({ selectedDate: toDateKey(now) })
    this.refresh()
  },

  onSelectDay(e: { currentTarget?: { dataset?: { date?: string } } }) {
    const date = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.date || '') : ''
    if (!date) {
      return
    }
    this.setData({ selectedDate: date })
    this.refresh()
  },

  onRecordTap(e: { currentTarget?: { dataset?: { id?: string } } }) {
    const id = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.id || '') : ''
    if (id) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    }
  },

  onSelectSpot(e: { currentTarget?: { dataset?: { id?: string } } }) {
    const id = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.id || '') : ''
    if (id) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    }
  },

  onGoSpots() {
    wx.navigateTo({ url: '/pages/spots/spots' })
  },

  onResetData() {
    wx.showModal({
      title: '清空本机足迹？',
      content: '收藏与打卡记录将全部删除，且无法恢复。',
      confirmText: '清空',
      confirmColor: '#B4453B',
      success: res => {
        if (!res.confirm) {
          return
        }
        const ok = clearAllWalkData()
        if (!ok) {
          wx.showToast({ title: '清空失败，请再试一次', icon: 'none' })
          return
        }
        const now = new Date()
        this.cursorYear = now.getFullYear()
        this.cursorMonth = now.getMonth() + 1
        this.setData({ selectedDate: toDateKey(now) })
        this.refresh()
        wx.showToast({ title: '已清空本机足迹', icon: 'none' })
      },
    })
  },
})
