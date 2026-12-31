import { getSpotDetailUrl } from '../../utils/cover'
import { spots } from '../../data/spots'
import { City, Spot } from '../../types/citywalk'
import { getCityById, getCityByName, getSpotsByCity } from '../../utils/regions'
import { getVisitedSpotIds } from '../../utils/stats'
import { addCheckin, loadCheckins, loadLastRegion, saveLastRegion } from '../../utils/store'
import { clearSavedRoute, loadSavedRoute, saveSavedRoute } from '../../utils/route-store'
import { buildRoutePlan, formatRouteDistance, formatRouteDuration } from '../../utils/route'
import { computeCityViewport, hasValidCoordinate } from '../../utils/map'
import { toDateKey } from '../../utils/date'
import { buildSavedRoute, getRouteProgress, hasCheckinOnDate, sanitizeSavedRoute, SavedRoute } from '../../utils/route-session'

const MAX_STOPS = 10

interface StartOption {
  id: string
  name: string
  selected: boolean
}

interface VisitOption {
  id: string
  name: string
  category: string
  district: string
  checked: boolean
  selected: boolean
}

interface RouteItemVM {
  id: string
  orderText: string
  name: string
  meta: string
  /** 累计是否打过卡（至少有一次记录） */
  checked: boolean
  /** 今天是否已打卡（决定行内「打卡 / 今日已打卡」按钮状态） */
  checkedToday: boolean
  legText: string
  isStart: boolean
}

interface RouteMarker {
  id: number
  latitude: number
  longitude: number
  iconPath: string
  width: number
  height: number
  zIndex: number
  label: {
    content: string
    color: string
    fontSize: number
    bgColor: string
    borderRadius: number
    padding: number
    textAlign: string
    anchorX: number
    anchorY: number
  }
}

interface RoutePolyline {
  points: Array<{ latitude: number; longitude: number }>
  color: string
  width: number
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch (error) {
    return value
  }
}

Page({
  citySpots: [] as Spot[],
  /** P1：是否正在从本页「切换城市」进入区域页，返回时据此决定是否按 lastRegion 切城市 */
  pendingCitySwitch: false,

  data: {
    activeCity: '',
    activeCityId: '',
    emptyCity: false,
    emptyTitle: '',
    emptySub: '',
    startId: '',
    selectedIds: [] as string[],
    startOptions: [] as StartOption[],
    visitOptions: [] as VisitOption[],
    routeItems: [] as RouteItemVM[],
    /** P1：当前路线是否由“已保存路线”恢复而来（控制顶部提示横条） */
    routeRestored: false,
    /** P1：恢复提示的副文案（起点 / 站数） */
    routeRestoredText: '',
    /** 路线累计已打卡站点数（含起点，按当前路线顺序统计） */
    routeCheckedCount: 0,
    /** 路线今日已打卡站点数 */
    routeTodayCheckedCount: 0,
    /** 路线站点总数（含起点） */
    routeTotalCount: 0,
    /** 今日打卡进度 0–100 */
    routeTodayPercent: 0,
    /** 路线所有站点今日是否都已打卡 */
    allCheckedToday: false,
    /** 路线页内打卡请求进行中，防止连点 */
    checkinBusy: false,
    markers: [] as RouteMarker[],
    polyline: [] as RoutePolyline[],
    routeReady: false,
    routeHint: '',
    totalDistanceText: '',
    totalMinutesText: '',
    mapLatitude: 0,
    mapLongitude: 0,
    mapScale: 11,
    mapError: false,
    maxStops: MAX_STOPS,
  },

  onLoad(options: Record<string, string | undefined>) {
    const cityIdOpt = options && options.cityId ? safeDecode(options.cityId) : ''
    const cityNameOpt = options && options.city ? safeDecode(options.city) : ''
    const requestedStart = options && options.start ? safeDecode(options.start) : ''

    // P1：读取上次保存的路线（基础校验）；是否属于当前城市由 sanitizeSavedRoute 再校验
    const savedRaw = loadSavedRoute()
    let savedRoute: SavedRoute | null = null
    let city: City | undefined

    // 1) 显式指定城市（例如从地图「规划路线」进入）
    if (cityIdOpt) {
      city = getCityById(cityIdOpt)
    }
    if (!city && cityNameOpt) {
      city = getCityByName(cityNameOpt)
    }
    if (city) {
      // 同城有合法保存路线 → 恢复；不同城市 → 按新城市默认规划（之后会覆盖旧路线）
      if (savedRaw && savedRaw.cityId === city.id) {
        savedRoute = sanitizeSavedRoute(savedRaw, city.id, this.getValidCitySpots(city.id).map(spot => spot.id))
      }
    } else {
      // 2) 没有显式城市：优先恢复上次路线所在城市；否则沿用 lastRegion；否则默认城市
      if (savedRaw) {
        const savedCity = getCityById(savedRaw.cityId)
        if (savedCity) {
          const normalized = sanitizeSavedRoute(savedRaw, savedCity.id, this.getValidCitySpots(savedCity.id).map(spot => spot.id))
          if (normalized) {
            city = savedCity
            savedRoute = normalized
          }
        }
      }
      if (!city) {
        const last = loadLastRegion()
        if (last && last.cityId) {
          city = getCityById(last.cityId)
        }
      }
      if (!city) {
        city = this.resolveDefaultCity()
      }
    }
    if (city) {
      this.loadCity(city.id, requestedStart, savedRoute)
    } else {
      this.showEmptyCity(null)
    }
  },

  onShow() {
    // P1：只有从本页「切换城市」进入区域页再返回时，才按 lastRegion 切换城市；
    // 其他页面切换城市不应重置当前路线（避免路线丢失）。
    if (this.pendingCitySwitch) {
      this.pendingCitySwitch = false
      const last = loadLastRegion()
      if (last && last.cityId && last.cityId !== this.data.activeCityId) {
        const city = getCityById(last.cityId)
        if (city) {
          this.loadCity(city.id, '')
          return
        }
      }
    }
    if (this.citySpots.length > 0) {
      this.refreshView()
    }
  },

  /** 没有显式城市参数/共享 lastRegion 时的默认城市：优先成都，其次第一个有地点城市 */
  resolveDefaultCity(): City | undefined {
    const chengdu = getCityByName('成都')
    if (chengdu) {
      return chengdu
    }
    const firstSpot = spots.find(hasValidCoordinate)
    if (!firstSpot) {
      return undefined
    }
    if (firstSpot.cityId) {
      const byId = getCityById(firstSpot.cityId)
      if (byId) {
        return byId
      }
    }
    return getCityByName(firstSpot.city)
  },

  getValidCitySpots(cityId: string): Spot[] {
    if (!cityId) {
      return []
    }
    return getSpotsByCity(cityId).filter(hasValidCoordinate)
  },

  /** 城市无可用地点时的空状态 */
  showEmptyCity(city: City | null) {
    this.citySpots = []
    this.setData({
      activeCity: city ? city.name : '',
      activeCityId: city ? city.id : '',
      emptyCity: true,
      emptyTitle: city ? '这个城市暂时没有可漫步的地点' : '还没有可漫步的城市',
      emptySub: city ? '换一个城市看看，或者等待地点数据补充。' : '地点数据还在整理中，稍后再来看看吧。',
      startId: '',
      selectedIds: [],
      startOptions: [],
      visitOptions: [],
      routeItems: [],
      routeRestored: false,
      routeRestoredText: '',
      routeCheckedCount: 0,
      routeTodayCheckedCount: 0,
      routeTotalCount: 0,
      routeTodayPercent: 0,
      allCheckedToday: false,
      checkinBusy: false,
      markers: [],
      polyline: [],
      routeReady: false,
      routeHint: '',
      totalDistanceText: '',
      totalMinutesText: '',
      mapLatitude: 0,
      mapLongitude: 0,
      mapScale: 11,
      mapError: false,
    })
  },

  /**
   * 切换/载入一个城市：写入共享 lastRegion；有合法保存路线时恢复（起点 + 勾选），
   * 否则沿用原逻辑（优先未打卡地点）生成默认路线并立即保存，供下次进入恢复。
   * @param cityId 城市 id
   * @param preferredStartId 仅在没有可恢复路线时作为默认起点（如地图入口带 selectedStart）
   * @param savedRoute 已通过 sanitizeSavedRoute 校验的保存路线；无则传 null
   */
  loadCity(cityId: string, preferredStartId: string, savedRoute: SavedRoute | null = null) {
    const city = getCityById(cityId)
    if (!city) {
      this.showEmptyCity(null)
      return
    }
    saveLastRegion({ provinceId: city.provinceId, cityId: city.id })
    const citySpots = this.getValidCitySpots(city.id)
    this.citySpots = citySpots
    if (citySpots.length === 0) {
      this.showEmptyCity(city)
      return
    }

    // P1：优先恢复保存路线（再校验一次地点仍属于当前城市可用列表）
    let startId = ''
    let selectedIds: string[] = []
    let restored = false
    if (savedRoute && savedRoute.cityId === city.id) {
      const validIds: Record<string, boolean> = {}
      citySpots.forEach(spot => {
        validIds[spot.id] = true
      })
      const savedSelected = savedRoute.selectedIds
        .filter(id => !!validIds[id] && id !== savedRoute.startId)
        .slice(0, MAX_STOPS)
      if (!!validIds[savedRoute.startId] && savedSelected.length > 0) {
        startId = savedRoute.startId
        selectedIds = savedSelected
        restored = true
      }
    }

    if (!restored) {
      const visited = getVisitedSpotIds(loadCheckins(), spots)
      startId = preferredStartId && citySpots.some(spot => spot.id === preferredStartId)
        ? preferredStartId
        : ''
      if (!startId) {
        const firstUnvisited = citySpots.find(spot => !visited.has(spot.id))
        startId = firstUnvisited ? firstUnvisited.id : citySpots[0].id
      }
      const others = citySpots.filter(spot => spot.id !== startId)
      selectedIds = others.filter(spot => !visited.has(spot.id)).map(spot => spot.id)
      if (selectedIds.length === 0) {
        selectedIds = others.slice(0, MAX_STOPS).map(spot => spot.id)
      }
      selectedIds = selectedIds.slice(0, MAX_STOPS)
    }

    const startSpot = citySpots.find(spot => spot.id === startId)
    this.setData({
      activeCity: city.name,
      activeCityId: city.id,
      emptyCity: false,
      emptyTitle: '',
      emptySub: '',
      startId,
      selectedIds,
      routeRestored: restored,
      routeRestoredText: restored
        ? `起点 ${startSpot ? startSpot.name : ''} · ${selectedIds.length + 1} 站 · 继续上次的顺路安排`
        : '',
      mapError: false,
    })
    this.refreshView()
    // 新城市 / 首次进入 / 重新规划生成的默认路线立即保存；恢复的路线不覆盖原保存
    if (!restored) {
      this.persistRoute()
    }
  },

  /**
   * P1：把当前起点与勾选保存到独立 key（勾选为空时清除保存）。
   * 保存失败不影响当前页面使用（只影响下次能否恢复）。
   */
  persistRoute() {
    const route = buildSavedRoute(this.data.activeCityId, this.data.startId, this.data.selectedIds, Date.now())
    if (route) {
      saveSavedRoute(route)
    } else {
      clearSavedRoute()
    }
  },

  /** P1：用户修改起点/勾选后，隐藏“已恢复上次路线”提示并保存当前路线 */
  markRouteEdited() {
    if (this.data.routeRestored || this.data.routeRestoredText) {
      this.setData({ routeRestored: false, routeRestoredText: '' })
    }
    this.persistRoute()
  },

  /**
   * P1：重新规划路线——二次确认后清除保存的路线，并按当前城市默认推荐（未打卡优先）重新生成，
   * 新生成的默认路线会成为当前保存路线。
   */
  onResetRoute() {
    if (!this.data.activeCityId) {
      return
    }
    const cityId = this.data.activeCityId
    wx.showModal({
      title: '重新规划路线？',
      content: '会清空当前起点与勾选，按未打卡优先重新推荐，并覆盖上次保存的路线。',
      confirmText: '重新规划',
      confirmColor: '#C8603F',
      success: res => {
        if (!res.confirm) {
          return
        }
        clearSavedRoute()
        this.loadCity(cityId, '', null)
        wx.pageScrollTo({ scrollTop: 0, duration: 200 })
      },
    })
  },

  /** 根据起点、勾选地点与本地打卡数据，计算路线、marker、连线与列表 */
  refreshView() {
    const citySpots = this.citySpots
    if (citySpots.length === 0) {
      return
    }
    const checkins = loadCheckins()
    const todayKey = toDateKey(new Date())
    const visited = getVisitedSpotIds(checkins, spots)
    const startSpot = citySpots.find(spot => spot.id === this.data.startId) || citySpots[0]
    const selectedSet: Record<string, boolean> = {}
    this.data.selectedIds.forEach(id => {
      selectedSet[id] = true
    })
    const selectedStops = citySpots.filter(spot => spot.id !== startSpot.id && !!selectedSet[spot.id])
    const plan = buildRoutePlan(startSpot, selectedStops)
    const viewport = computeCityViewport(selectedStops.length > 0 ? plan.orderedSpots : citySpots)

    const startOptions: StartOption[] = citySpots.map(spot => ({
      id: spot.id,
      name: spot.name,
      selected: spot.id === startSpot.id,
    }))
    const visitOptions: VisitOption[] = citySpots
      .filter(spot => spot.id !== startSpot.id)
      .map(spot => ({
        id: spot.id,
        name: spot.name,
        category: spot.category,
        district: spot.district,
        checked: visited.has(spot.id),
        selected: !!selectedSet[spot.id],
      }))

    const markers = plan.orderedSpots.map((spot, index) => this.buildMarker(spot, index, visited))
    const polyline: RoutePolyline[] = plan.orderedSpots.length > 1
      ? [{
          points: plan.orderedSpots.map(spot => ({ latitude: spot.latitude, longitude: spot.longitude })),
          color: '#C8603F',
          width: 4,
        }]
      : []

    const routeItems: RouteItemVM[] = plan.orderedSpots.map((spot, index) => ({
      id: spot.id,
      orderText: index === 0 ? '起' : String(index),
      name: spot.name,
      meta: `${spot.category} · ${spot.district}`,
      checked: visited.has(spot.id),
      checkedToday: hasCheckinOnDate(checkins, spot.id, todayKey),
      legText: index === 0 ? '从这里出发' : formatRouteDistance(plan.legs[index - 1].distanceKm),
      isStart: index === 0,
    }))

    const progress = getRouteProgress(
      plan.orderedSpots.map(spot => spot.id),
      checkins,
      todayKey,
    )
    const routeReady = selectedStops.length > 0
    this.setData({
      startOptions,
      visitOptions,
      routeItems,
      routeCheckedCount: progress.checked,
      routeTodayCheckedCount: progress.checkedToday,
      routeTotalCount: progress.total,
      routeTodayPercent: progress.todayPercent,
      allCheckedToday: progress.allCheckedToday,
      markers,
      polyline,
      routeReady,
      routeHint: routeReady ? '' : '再勾选一个地点就能生成路线。',
      totalDistanceText: routeReady ? formatRouteDistance(plan.totalKm) : '',
      totalMinutesText: routeReady ? formatRouteDuration(plan.estimatedMinutes) : '',
      mapLatitude: viewport.latitude,
      mapLongitude: viewport.longitude,
      mapScale: viewport.scale,
    })
  },

  buildMarker(spot: Spot, index: number, visited: Set<string>): RouteMarker {
    const isStart = index === 0
    return {
      id: index + 1,
      latitude: spot.latitude,
      longitude: spot.longitude,
      iconPath: isStart
        ? '/assets/icons/pin-selected.png'
        : visited.has(spot.id)
          ? '/assets/icons/pin-visited.png'
          : '/assets/icons/pin-unvisited.png',
      width: isStart ? 40 : 34,
      height: isStart ? 50 : 42,
      zIndex: isStart ? 4 : 2,
      label: {
        content: isStart ? '起' : String(index),
        color: '#FFFDF8',
        fontSize: 11,
        bgColor: isStart ? '#C8603F' : '#223B34',
        borderRadius: 8,
        padding: 4,
        textAlign: 'center',
        anchorX: 0,
        anchorY: -6,
      },
    }
  },

  /** 打开区域页选城市；选中后写入共享 lastRegion，返回时由 onShow 的 pendingCitySwitch 触发切换 */
  onChooseCity() {
    const cityId = this.data.activeCityId
    const query = cityId ? `?cityId=${encodeURIComponent(cityId)}` : ''
    this.pendingCitySwitch = true
    wx.navigateTo({ url: `/pages/regions/regions${query}` })
  },

  /** 切换起点；旧起点自动加入待选列表，新起点从待选列表中移除 */
  onStartTap(e: { currentTarget?: { dataset?: { id?: string } } }) {
    const id = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.id || '') : ''
    if (!id || id === this.data.startId) {
      return
    }
    const oldId = this.data.startId
    let nextSelected = this.data.selectedIds.filter(spotId => spotId !== id)
    if (oldId && this.citySpots.some(spot => spot.id === oldId) && nextSelected.indexOf(oldId) === -1) {
      nextSelected = nextSelected.concat(oldId)
    }
    if (nextSelected.length > MAX_STOPS) {
      nextSelected = nextSelected.slice(0, MAX_STOPS)
    }
    this.setData({ startId: id, selectedIds: nextSelected })
    this.refreshView()
    this.markRouteEdited()
  },

  onToggleSpot(e: { currentTarget?: { dataset?: { id?: string } } }) {
    const id = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.id || '') : ''
    if (!id) {
      return
    }
    const selected = this.data.selectedIds.slice()
    const index = selected.indexOf(id)
    if (index >= 0) {
      selected.splice(index, 1)
    } else {
      if (selected.length >= MAX_STOPS) {
        wx.showToast({ title: `最多选择 ${MAX_STOPS} 个打卡地点`, icon: 'none' })
        return
      }
      selected.push(id)
    }
    this.setData({ selectedIds: selected })
    this.refreshView()
    this.markRouteEdited()
  },

  onSelectAll() {
    const allIds = this.citySpots
      .filter(spot => spot.id !== this.data.startId)
      .map(spot => spot.id)
    const limited = allIds.slice(0, MAX_STOPS)
    if (allIds.length > MAX_STOPS) {
      wx.showToast({ title: `最多选择 ${MAX_STOPS} 个打卡地点`, icon: 'none' })
    }
    this.setData({ selectedIds: limited })
    this.refreshView()
    this.markRouteEdited()
  },

  onClearSelected() {
    this.setData({ selectedIds: [] })
    this.refreshView()
    this.markRouteEdited()
  },

  onGenerateRoute() {
    if (this.data.selectedIds.length === 0) {
      wx.showToast({ title: '请至少勾选一个要打卡的地点', icon: 'none' })
      return
    }
    this.refreshView()
    this.markRouteEdited()
    wx.showToast({ title: '已按顺路顺序生成路线', icon: 'none' })
  },

  /**
   * 路线页内直接打卡（P0，2026-12-31）：
   * - 复用 store 的 addCheckin（同一地点同一天只记一次），不改打卡存储结构；
   * - 成功后只刷新已打卡状态、图钉、进度，不改变起点/勾选/路线顺序，也不移除已打卡站点；
   * - 今天已打过则提示并不新增；写入失败不改变页面状态；
   * - 想写手账/看详情仍可点击整行进入详情页。
   * @param e 事件对象；currentTarget.dataset.id 为路线站点地点 id
   */
  onCheckinSpot(e: { currentTarget?: { dataset?: { id?: string } } }) {
    const id = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.id || '') : ''
    if (!id || this.data.checkinBusy) {
      return
    }
    if (!this.citySpots.some(spot => spot.id === id)) {
      return
    }
    const checkins = loadCheckins()
    const todayKey = toDateKey(new Date())
    if (hasCheckinOnDate(checkins, id, todayKey)) {
      wx.showToast({ title: '今天已经在这里打过卡啦', icon: 'none' })
      this.refreshView()
      return
    }
    this.setData({ checkinBusy: true })
    const result = addCheckin(id)
    if (result === 'duplicate') {
      this.setData({ checkinBusy: false })
      wx.showToast({ title: '今天已经在这里打过卡啦', icon: 'none' })
      this.refreshView()
      return
    }
    if (result === 'error') {
      this.setData({ checkinBusy: false })
      wx.showToast({ title: '保存失败，请再试一次', icon: 'none' })
      return
    }
    this.setData({ checkinBusy: false })
    this.refreshView()
    wx.showToast({ title: '打卡成功 +1', icon: 'success', duration: 1200 })
    try {
      // 震动只是增强反馈，失败不影响打卡
      ;(wx as any).vibrateShort({ type: 'light', fail: () => undefined })
    } catch (error) {
      // 旧版基础库不支持时忽略
    }
  },

  onViewSpot(e: { currentTarget?: { dataset?: { id?: string } } }) {
    const id = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.id || '') : ''
    if (id) {
      wx.navigateTo({ url: getSpotDetailUrl(id) })
    }
  },

  onMapError() {
    this.setData({ mapError: true })
  },

  onRetryMap() {
    this.setData({ mapError: false }, () => {
      this.refreshView()
    })
  },
})
