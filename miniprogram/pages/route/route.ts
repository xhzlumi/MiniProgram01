import { getSpotDetailUrl } from '../../utils/cover'
import { spots } from '../../data/spots'
import { City, Spot } from '../../types/citywalk'
import { getCityById, getCityByName, getSpotsByCity } from '../../utils/regions'
import { getVisitedSpotIds } from '../../utils/stats'
import { loadCheckins, loadLastRegion, saveLastRegion } from '../../utils/store'
import { buildRoutePlan, formatRouteDistance, formatRouteDuration } from '../../utils/route'
import { computeCityViewport, hasValidCoordinate } from '../../utils/map'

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
  checked: boolean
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
    let city: City | undefined
    if (cityIdOpt) {
      city = getCityById(cityIdOpt)
    }
    if (!city && cityNameOpt) {
      city = getCityByName(cityNameOpt)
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
    if (city) {
      this.loadCity(city.id, requestedStart)
    } else {
      this.showEmptyCity(null)
    }
  },

  onShow() {
    const last = loadLastRegion()
    if (last && last.cityId && last.cityId !== this.data.activeCityId) {
      const city = getCityById(last.cityId)
      if (city) {
        this.loadCity(city.id, '')
        return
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

  /** 切换/载入一个城市：写入共享 lastRegion，确定起点与默认勾选的未打卡地点 */
  loadCity(cityId: string, preferredStartId: string) {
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

    const visited = getVisitedSpotIds(loadCheckins(), spots)
    let startId = preferredStartId && citySpots.some(spot => spot.id === preferredStartId)
      ? preferredStartId
      : ''
    if (!startId) {
      const firstUnvisited = citySpots.find(spot => !visited.has(spot.id))
      startId = firstUnvisited ? firstUnvisited.id : citySpots[0].id
    }
    const others = citySpots.filter(spot => spot.id !== startId)
    let selectedIds = others.filter(spot => !visited.has(spot.id)).map(spot => spot.id)
    if (selectedIds.length === 0) {
      selectedIds = others.slice(0, MAX_STOPS).map(spot => spot.id)
    }
    this.setData({
      activeCity: city.name,
      activeCityId: city.id,
      emptyCity: false,
      emptyTitle: '',
      emptySub: '',
      startId,
      selectedIds: selectedIds.slice(0, MAX_STOPS),
      mapError: false,
    })
    this.refreshView()
  },

  /** 根据起点、勾选地点与本地打卡数据，计算路线、marker、连线与列表 */
  refreshView() {
    const citySpots = this.citySpots
    if (citySpots.length === 0) {
      return
    }
    const visited = getVisitedSpotIds(loadCheckins(), spots)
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
      legText: index === 0 ? '从这里出发' : formatRouteDistance(plan.legs[index - 1].distanceKm),
      isStart: index === 0,
    }))

    const routeReady = selectedStops.length > 0
    this.setData({
      startOptions,
      visitOptions,
      routeItems,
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

  /** 打开区域页选城市；选中后写入共享 lastRegion，返回时 onShow 自动切换 */
  onChooseCity() {
    const cityId = this.data.activeCityId
    const query = cityId ? `?cityId=${encodeURIComponent(cityId)}` : ''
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
  },

  onClearSelected() {
    this.setData({ selectedIds: [] })
    this.refreshView()
  },

  onGenerateRoute() {
    if (this.data.selectedIds.length === 0) {
      wx.showToast({ title: '请至少勾选一个要打卡的地点', icon: 'none' })
      return
    }
    this.refreshView()
    wx.showToast({ title: '已按顺路顺序生成路线', icon: 'none' })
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
