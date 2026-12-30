import { spots } from '../../../data/spots'
import { CheckinItemVM, CheckinMood, Spot } from '../../../types/citywalk'
import { formatDayLabel, formatStampDate, toDateKey } from '../../../utils/date'
import { getCityById, getCityKindLabel, getProvinceById } from '../../../utils/regions'
import { buildSpotHistory } from '../../../utils/stats'
import {
  CHECKIN_MOOD_OPTIONS,
  CHECKIN_NOTE_MAX_LENGTH,
  addCheckin,
  loadCheckins,
  loadFavorites,
  saveCheckinMemo,
  toggleFavorite,
} from '../../../utils/store'
import { DayWatcher, startDayWatcher } from '../../../utils/day'
import { getLargeCoverPath } from '../../../utils/cover'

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
  /** 跨午夜监听句柄（E1）；页面隐藏/卸载时停止 */
  dayWatcher: null as DayWatcher | null,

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
    /** 手账可选心情（F5，来自 store 常量，顺序固定） */
    moodOptions: CHECKIN_MOOD_OPTIONS,
    /** 手账备注最大长度（F5） */
    maxNoteLength: CHECKIN_NOTE_MAX_LENGTH,
    /** 今日日期文案（如“12月30日”），显示在手账卡右上角 */
    todayLabel: '',
    /** 今日手账当前选中的心情；'' 表示未选 */
    mood: '',
    /** 今日手账备注草稿或已保存内容 */
    note: '',
    /** 备注当前字数（用于 x/80 计数） */
    noteLength: 0,
    /** 备注/心情是否有尚未保存的修改；为 true 时 refresh 不覆盖草稿 */
    memoDirty: false,
    /** 今日打卡记录是否已经保存过手账内容（用于判断“清空后保存”是否有效） */
    memoSaved: false,
    /** 手账保存中，防止连续点击 */
    memoSaving: false,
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
    this.watchDay()
  },

  /** 启动跨午夜监听（E1）：详情页停留跨过零点时刷新“今日已打卡”与今日手账可编辑状态 */
  watchDay() {
    this.stopDayWatch()
    this.dayWatcher = startDayWatcher(() => {
      this.refresh(false)
    })
  },

  /** 停止跨午夜监听（E1）；重复调用安全 */
  stopDayWatch() {
    if (this.dayWatcher) {
      this.dayWatcher.stop()
      this.dayWatcher = null
    }
  },

  /** 页面隐藏时清理印章计时器，并收起印章、恢复打卡按钮状态 */
  onHide() {
    this.stopDayWatch()
    this.clearStampTimer()
    if (this.data.showStamp || this.data.checkinBusy) {
      this.setData({ showStamp: false, checkinBusy: false })
    }
  },

  /** 页面卸载时清理印章计时器 */
  onUnload() {
    this.stopDayWatch()
    this.clearStampTimer()
  },

  /** 清理打卡印章的自动收起计时器（重复调用安全） */
  clearStampTimer() {
    if (this.stampTimer) {
      clearTimeout(this.stampTimer)
      this.stampTimer = 0
    }
  },

  /**
   * 以本地存储为准刷新详情页的所有状态（F5 起含今日手账）。
   * 若用户正在编辑手账（memoDirty 为 true）且今天仍有打卡记录，则保留当前草稿，
   * 避免收藏/打卡等刷新覆盖未保存的备注与心情。
   */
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
        todayLabel: '',
        mood: '',
        note: '',
        noteLength: 0,
        memoDirty: false,
        memoSaved: false,
        memoSaving: false,
      })
      return
    }
    if (updateTitle) {
      wx.setNavigationBarTitle({ title: spot.name })
    }
    // 详情页大图使用所属区域分包内的 600×400 高清封面（主包 Spot.cover 仅作列表缩略图）
    const displaySpot: Spot = { ...spot, cover: getLargeCoverPath(spot) }
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const records = checkins[spot.id] || []
    const history = buildSpotHistory(spot, checkins)
    const latest = history.length > 0 ? history[0] : null
    const todayKey = toDateKey(new Date())
    const todayRecord = records.find(record => record.date === todayKey) || null
    const savedMood = todayRecord && todayRecord.mood ? todayRecord.mood : ''
    const savedNote = todayRecord && todayRecord.note ? todayRecord.note : ''
    const keepDraft = this.data.memoDirty && !!todayRecord
    const nextMood = keepDraft ? this.data.mood : savedMood
    const nextNote = keepDraft ? this.data.note : savedNote
    this.setData({
      spot: displaySpot,
      notFound: false,
      regionPath: buildRegionPath(spot),
      checked: records.length > 0,
      checkedToday: !!todayRecord,
      favorite: favorites.indexOf(spot.id) >= 0,
      visitCount: records.length,
      lastVisitText: latest ? latest.dateTimeText : '',
      history,
      todayLabel: formatDayLabel(todayKey),
      mood: nextMood,
      note: nextNote,
      noteLength: nextNote.length,
      memoDirty: keepDraft,
      memoSaved: !!(todayRecord && (savedMood || savedNote)),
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

  /**
   * 点击手账心情胶囊（F5）：未打卡时忽略；再次点击已选中的心情可取消选择。
   * 修改先留在页面草稿中，点击“保存手账”后才写入本地存储。
   * @param e 小程序点击事件，dataset.mood 为 CheckinMood 取值
   */
  onMoodTap(e: WechatMiniprogram.TouchEvent) {
    if (!this.data.checkedToday) {
      return
    }
    const raw = e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.mood : ''
    const value = typeof raw === 'string' && CHECKIN_MOOD_OPTIONS.indexOf(raw as CheckinMood) >= 0 ? raw : ''
    if (!value) {
      return
    }
    this.setData({
      mood: this.data.mood === value ? '' : value,
      memoDirty: true,
    })
  },

  /**
   * 输入手账备注（F5）：只更新草稿与字数计数，最多保留 80 字；
   * 未打卡时忽略输入（编辑区此时也不可编辑）。
   * @param e 小程序输入事件，detail.value 为当前文本
   */
  onNoteInput(e: WechatMiniprogram.Input) {
    if (!this.data.checkedToday) {
      return
    }
    const raw = e && e.detail && typeof e.detail.value === 'string' ? e.detail.value : ''
    const note = raw.slice(0, CHECKIN_NOTE_MAX_LENGTH)
    this.setData({
      note,
      noteLength: note.length,
      memoDirty: true,
    })
  },

  /**
   * 保存今日手账（F5）：把当前心情与备注写入今天那条打卡记录（不新增打卡、不影响统计）。
   * - 未打卡、未在编辑或保存中时忽略；
   * - 没有内容且此前也没保存过手账时提示先填写；
   * - 写入失败保留草稿并提示重试；成功提示“手账已保存”并刷新历史与最近打卡。
   */
  onSaveMemo() {
    if (!this.data.spot || !this.data.checkedToday || this.data.memoSaving) {
      return
    }
    const note = this.data.note.trim()
    const mood = this.data.mood as CheckinMood | ''
    if (!note && !mood && !this.data.memoSaved) {
      wx.showToast({ title: '写下一句心情或备注再保存吧', icon: 'none' })
      return
    }
    this.setData({ memoSaving: true })
    const ok = saveCheckinMemo(this.spotId, toDateKey(new Date()), { note, mood })
    if (!ok) {
      this.setData({ memoSaving: false })
      wx.showToast({ title: '保存失败，请再试一次', icon: 'none' })
      return
    }
    this.setData({ memoDirty: false, memoSaving: false })
    wx.showToast({ title: '手账已保存', icon: 'none', duration: 1200 })
    this.refresh(false)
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
