import { getSpotDetailUrl } from '../../utils/cover'
import { spots } from '../../data/spots'
import { CalendarCell, CheckinItemVM, SpotCardVM, WalkStats } from '../../types/citywalk'
import { formatDayLabel, toDateKey } from '../../utils/date'
import { getProvinces } from '../../utils/regions'
import {
  buildDayRecords,
  buildMonthCalendar,
  buildRecentRecords,
  buildSpotCards,
  getCheckinDateSet,
  getWalkStats,
} from '../../utils/stats'
import { clearAllWalkData, loadCheckins, loadFavorites } from '../../utils/store'
import { DayWatcher, startDayWatcher } from '../../utils/day'

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日']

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
    /** “最近打卡”区块标题右侧文案（供 section-head 组件使用） */
    recentCountText: '',
    /** “我的收藏”区块标题右侧文案（供 section-head 组件使用） */
    favoriteCountText: '',
  },

  /** 初始化月历游标到当前年月，并默认选中今天 */
  onLoad() {
    const now = new Date()
    this.cursorYear = now.getFullYear()
    this.cursorMonth = now.getMonth() + 1
    this.setData({ selectedDate: toDateKey(now) })
  },

  /** 每次显示“我的足迹”时，以本地存储刷新统计、日历、记录与收藏 */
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

  /** 启动跨午夜监听（E1）：我的页停留在前台跨过零点时刷新日历今天标记、连续天数与最近打卡 */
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

  /** 以存储为准，重算统计（含全国省份总量）、月历、当日明细、最近打卡与收藏 */
  refresh() {
    const now = new Date()
    const todayKey = toDateKey(now)
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const stats = getWalkStats(checkins, favorites, spots, now, getProvinces().length)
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
    const recentCountText = recentRecords.length > 0 ? `最近 ${recentRecords.length} 次到访` : ''
    const favoriteCountText = favoriteCards.length > 0 ? `${favoriteCards.length} 个` : ''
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
      recentCountText,
      favoriteCountText,
    })
  },

  /**
   * 切换月历月份：跨年自动调整；切到当前月时选中今天，否则清空选中日期，随后刷新。
   * @param delta 月份增量，-1 为上一月、1 为下一月
   */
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

  /** 点击上月箭头：向前切换一个月 */
  onPrevMonth() {
    this.shiftMonth(-1)
  },

  /** 点击下月箭头：向后切换一个月 */
  onNextMonth() {
    this.shiftMonth(1)
  },

  /** 点击“回到本月”：游标回到当前年月并选中今天后刷新 */
  onBackToThisMonth() {
    const now = new Date()
    this.cursorYear = now.getFullYear()
    this.cursorMonth = now.getMonth() + 1
    this.setData({ selectedDate: toDateKey(now) })
    this.refresh()
  },

  /**
   * 点击日历中的某一天：更新选中日期并刷新当日打卡明细。
   * @param e 事件对象；currentTarget.dataset.date 为 YYYY-MM-DD
   */
  onSelectDay(e: { currentTarget?: { dataset?: { date?: string } } }) {
    const date = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.date || '') : ''
    if (!date) {
      return
    }
    this.setData({ selectedDate: date })
    this.refresh()
  },

  /**
   * 点击打卡明细 / 最近打卡记录：进入对应地点详情。
   * @param e 事件对象；currentTarget.dataset.id 为地点 id
   */
  onRecordTap(e: { currentTarget?: { dataset?: { id?: string } } }) {
    const id = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.id || '') : ''
    if (id) {
      wx.navigateTo({ url: getSpotDetailUrl(id) })
    }
  },

  /**
   * 点击收藏地点：进入对应地点详情。
   * @param e 事件对象；currentTarget.dataset.id 为地点 id
   */
  onSelectSpot(e: { currentTarget?: { dataset?: { id?: string } } }) {
    const id = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.id || '') : ''
    if (id) {
      wx.navigateTo({ url: getSpotDetailUrl(id) })
    }
  },

  /** 点击“去选地点”：进入地点列表页 */
  onGoSpots() {
    wx.navigateTo({ url: '/pages/spots/spots' })
  },

  /** 点击“漫步长图”：进入 Canvas 海报生成页（F3） */
  onGoPoster() {
    wx.navigateTo({ url: '/pages/poster/poster' })
  },

  /** 点击“护照集章”：进入护照集章与成就徽章页（F4） */
  onGoPassport() {
    wx.navigateTo({ url: '/pages/passport/passport' })
  },

  /** 点击“想去清单”：进入收藏按城市分组与半日路线页（F6） */
  onGoWishlist() {
    wx.navigateTo({ url: '/pages/wishlist/wishlist' })
  },

  /** 点击“漫步报告”：进入月度/年度报告、热力图与城市分布页（F7） */
  onGoReport() {
    wx.navigateTo({ url: '/pages/report/report' })
  },

  /**
   * 点击“清空本机足迹”：二次确认后清除收藏、打卡记录与已保存的路线（保留上次地区偏好），
   * 并把月历、选中日期重置回本月/今天；失败时提示且不改动页面状态。
   */
  onResetData() {
    wx.showModal({
      title: '清空本机足迹？',
      content: '收藏、打卡记录与已保存的路线将全部删除，且无法恢复。',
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
