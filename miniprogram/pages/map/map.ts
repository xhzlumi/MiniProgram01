import { getSpotDetailUrl } from '../../utils/cover'
import { spots } from '../../data/spots'
import { City, Spot, SpotCardVM, WalkMarker } from '../../types/citywalk'
import { MarkerFilter } from '../../types/map'
import { buildSpotCards, getVisitedSpotIds } from '../../utils/stats'
import { addCheckin, loadCheckins, loadFavorites, loadLastRegion, saveLastRegion } from '../../utils/store'
import { toDateKey } from '../../utils/date'
import { computeCityViewport, hasValidCoordinate } from '../../utils/map'
import { getCityById, getCityByName, getSpotsByCity } from '../../utils/regions'

/** 旧版地图页自己维护的 key：仅用于迁移到共享的 lastRegion，迁移后删除 */
const LEGACY_LAST_CITY_KEY = 'citywalk:map:lastCity:v1'

/** 兼容旧数据：把旧的地图 lastCity 名称迁移成共享 lastRegion（省 id + 城市 id） */
function migrateLegacyLastCity(): City | undefined {
  try {
    const legacy = wx.getStorageSync(LEGACY_LAST_CITY_KEY)
    if (typeof legacy !== 'string' || !legacy) {
      return undefined
    }
    const city = getCityByName(legacy)
    if (!city) {
      return undefined
    }
    saveLastRegion({ provinceId: city.provinceId, cityId: city.id })
    try {
      wx.removeStorageSync(LEGACY_LAST_CITY_KEY)
    } catch (error) {
      // 删除旧 key 失败不影响迁移结果
    }
    return city
  } catch (error) {
    return undefined
  }
}

Page({
  selectedSpotId: '',
  /** 当前在地图上显示气泡的地标；为空表示不显示气泡 */
  calloutSpotId: '',
  /** 防止点击 marker 时地图的 tap 事件顺带把气泡关掉 */
  markerTapTime: 0,
  markerSpotIds: {} as Record<number, string>,

  data: {
    activeCity: '',
    activeCityId: '',
    mapLatitude: 0,
    mapLongitude: 0,
    mapScale: 11,
    markers: [] as WalkMarker[],
    selectedSpot: null as SpotCardVM | null,
    selectedCheckedToday: false,
    checkinBusy: false,
    markerFilter: 'all' as MarkerFilter,
    emptyHint: '点一下地图上的图钉，看看这是哪里。',
    cityCheckedCount: 0,
    cityTotal: 0,
    emptyCity: false,
    emptyTitle: '',
    emptySub: '',
    mapError: false,
  },

  onLoad() {
    const initialCity = this.resolveInitialCity()
    if (initialCity) {
      this.setCityView(initialCity.id)
    } else {
      this.showEmptyCity(null)
    }
  },

  /** 解析首次进入的初始城市：共享 lastRegion -> 旧 lastCity 迁移 -> 成都 -> 第一个有地点城市 */
  resolveInitialCity(): City | undefined {
    const last = loadLastRegion()
    if (last && last.cityId) {
      const city = getCityById(last.cityId)
      if (city) {
        return city
      }
    }
    const migrated = migrateLegacyLastCity()
    if (migrated) {
      return migrated
    }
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

  /** 根据地点找到所属城市对象（优先 cityId，其次短名兼容旧数据） */
  resolveCityForSpot(spot: Spot): City | undefined {
    if (spot.cityId) {
      const byId = getCityById(spot.cityId)
      if (byId) {
        return byId
      }
    }
    return getCityByName(spot.city)
  },

  onShow() {
    const app = getApp<IAppOption>()
    const focusId = app.globalData.mapFocusSpotId || ''
    if (focusId) {
      const focusSpot = spots.find(spot => spot.id === focusId)
      app.globalData.mapFocusSpotId = ''
      if (focusSpot) {
        if (hasValidCoordinate(focusSpot)) {
          this.focusSpotView(focusSpot)
        } else {
          const city = this.resolveCityForSpot(focusSpot)
          if (city) {
            this.setCityView(city.id)
          } else {
            this.showEmptyCity(null)
          }
        }
        return
      }
    }

    // 区域页选城后会写入共享 lastRegion；发现城市变了就切换地图城市
    const last = loadLastRegion()
    if (last && last.cityId && last.cityId !== this.data.activeCityId) {
      const city = getCityById(last.cityId)
      if (city) {
        this.selectedSpotId = ''
        this.calloutSpotId = ''
        this.setCityView(city.id)
        return
      }
    }

    if (!this.data.activeCityId) {
      const initialCity = this.resolveInitialCity()
      if (initialCity) {
        this.setCityView(initialCity.id)
        return
      }
    }

    // 普通切回地图时只刷新标记与卡片的最新状态，不重置用户当前的拖动/缩放
    this.refreshMarkers()
  },

  /** 取一个城市里坐标合法的地点；不再依赖 getCityList 顺序或 60 个城市 chips */
  getValidCitySpots(cityId: string): Spot[] {
    if (!cityId) {
      return []
    }
    return getSpotsByCity(cityId).filter(hasValidCoordinate)
  },

  /** 一次读取本地存储并生成地图页常用状态 */
  collectState() {
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const visited = getVisitedSpotIds(checkins, spots)
    return {
      checkins,
      favorites,
      visited,
      todayKey: toDateKey(new Date()),
    }
  },

  /** 生成当前城市某个地点的气泡文案 */
  buildCalloutText(spot: Spot, visited: Set<string>): string {
    const status = visited.has(spot.id) ? '已打卡' : '未打卡'
    return `${spot.name} · ${status} · ${spot.category}`
  },

  /** 构造当前可见的 marker；只有被选中的地标才带 callout 气泡 */
  buildMarkers(citySpots: Spot[], visited: Set<string>): WalkMarker[] {
    const markerSpotIds: Record<number, string> = {}
    const markers: WalkMarker[] = citySpots.map((spot, index) => {
      const markerId = index + 1
      markerSpotIds[markerId] = spot.id
      const marker: WalkMarker = {
        id: markerId,
        latitude: spot.latitude,
        longitude: spot.longitude,
        iconPath: spot.id === this.selectedSpotId
          ? '/assets/icons/pin-selected.png'
          : visited.has(spot.id)
            ? '/assets/icons/pin-visited.png'
            : '/assets/icons/pin-unvisited.png',
        width: spot.id === this.selectedSpotId ? 40 : 34,
        height: spot.id === this.selectedSpotId ? 50 : 42,
        zIndex: spot.id === this.selectedSpotId ? 3 : 1,
      }
      if (spot.id === this.calloutSpotId) {
        marker.callout = {
          content: this.buildCalloutText(spot, visited),
          color: '#223B34',
          fontSize: 12,
          borderRadius: 10,
          bgColor: '#FFFDF8',
          padding: 8,
          display: 'ALWAYS',
          textAlign: 'center',
        }
      }
      return marker
    })
    this.markerSpotIds = markerSpotIds
    return markers
  },

  /**
   * 按当前筛选构造 markers、底部卡片与统计。
   * 不修改地图中心/缩放；筛选时如果选中的地标被隐藏，会切换到第一个可见地标。
   */
  buildViewState(citySpots: Spot[], filter: MarkerFilter) {
    const state = this.collectState()
    const visibleSpots = citySpots.filter(spot => {
      if (filter === 'visited') {
        return state.visited.has(spot.id)
      }
      if (filter === 'unvisited') {
        return !state.visited.has(spot.id)
      }
      return true
    })
    if (!this.selectedSpotId || !visibleSpots.some(spot => spot.id === this.selectedSpotId)) {
      this.selectedSpotId = visibleSpots.length > 0 ? visibleSpots[0].id : ''
    }
    if (this.calloutSpotId && !visibleSpots.some(spot => spot.id === this.calloutSpotId)) {
      this.calloutSpotId = ''
    }
    const markers = this.buildMarkers(visibleSpots, state.visited)
    const allCards = buildSpotCards(spots, state.checkins, state.favorites, 'all')
    const selectedSpot = allCards.find(card => card.id === this.selectedSpotId) || null
    const selectedCheckedToday = selectedSpot
      ? (state.checkins[selectedSpot.id] || []).some(record => record.date === state.todayKey)
      : false
    const cityCheckedCount = citySpots.filter(spot => state.visited.has(spot.id)).length
    const emptyHint = visibleSpots.length === 0
      ? '这个筛选下暂时没有地点，换个筛选看看吧。'
      : '点一下地图上的图钉，看看这是哪里。'
    return {
      markers,
      selectedSpot,
      selectedCheckedToday,
      cityCheckedCount,
      cityTotal: citySpots.length,
      emptyHint,
    }
  },

  /**
   * 仅刷新 marker 与底部卡片，不修改 mapLatitude / mapLongitude / mapScale。
   * 用于：点选 marker、从其他页面返回地图、地图空白处关闭气泡、筛选、打卡后刷新。
   */
  refreshMarkers() {
    const cityId = this.data.activeCityId
    const citySpots = this.getValidCitySpots(cityId)
    if (citySpots.length === 0) {
      this.showEmptyCity(getCityById(cityId) || null)
      return
    }
    const viewState = this.buildViewState(citySpots, this.data.markerFilter)
    this.setData({
      markers: viewState.markers,
      selectedSpot: viewState.selectedSpot,
      selectedCheckedToday: viewState.selectedCheckedToday,
      cityCheckedCount: viewState.cityCheckedCount,
      cityTotal: viewState.cityTotal,
      emptyHint: viewState.emptyHint,
    })
  },

  /**
   * 切换城市（或首次进入一个城市）时才设置地图中心与缩放，
   * 同时在一个 setData 中提交城市标签、markers、中心和选中卡片，避免状态不一致。
   */
  setCityView(cityId: string) {
    const city = getCityById(cityId)
    if (!city) {
      this.showEmptyCity(null)
      return
    }
    saveLastRegion({ provinceId: city.provinceId, cityId: city.id })
    const citySpots = this.getValidCitySpots(city.id)
    if (citySpots.length === 0) {
      this.selectedSpotId = ''
      this.calloutSpotId = ''
      this.showEmptyCity(city)
      return
    }
    if (!this.selectedSpotId || !citySpots.some(spot => spot.id === this.selectedSpotId)) {
      this.selectedSpotId = citySpots[0].id
    }
    if (this.calloutSpotId && !citySpots.some(spot => spot.id === this.calloutSpotId)) {
      this.calloutSpotId = ''
    }
    const viewState = this.buildViewState(citySpots, 'all')
    const viewport = computeCityViewport(citySpots)
    this.setData({
      activeCity: city.name,
      activeCityId: city.id,
      markerFilter: 'all',
      markers: viewState.markers,
      selectedSpot: viewState.selectedSpot,
      selectedCheckedToday: viewState.selectedCheckedToday,
      cityCheckedCount: viewState.cityCheckedCount,
      cityTotal: viewState.cityTotal,
      emptyHint: viewState.emptyHint,
      emptyCity: false,
      emptyTitle: '',
      emptySub: '',
      mapError: false,
      mapLatitude: viewport.latitude,
      mapLongitude: viewport.longitude,
      mapScale: viewport.scale,
    })
  },

  /** 城市没有可用地点时显示友好的空状态，而不是空白地图 */
  showEmptyCity(city: City | null) {
    this.markerSpotIds = {}
    this.selectedSpotId = ''
    this.calloutSpotId = ''
    this.setData({
      activeCity: city ? city.name : '',
      activeCityId: city ? city.id : '',
      markerFilter: 'all',
      markers: [],
      selectedSpot: null,
      selectedCheckedToday: false,
      checkinBusy: false,
      cityCheckedCount: 0,
      cityTotal: 0,
      emptyHint: '点一下地图上的图钉，看看这是哪里。',
      emptyCity: true,
      emptyTitle: city ? '这个城市暂时没有可漫步的地点' : '还没有可漫步的城市',
      emptySub: city ? '换一个城市看看，或者等待地点数据补充。' : '地点数据还在整理中，稍后再来看看吧。',
      mapLatitude: 0,
      mapLongitude: 0,
      mapScale: 11,
      mapError: false,
    })
  },

  /** 从详情页「在地图中查看」进入：切到该地点所在城市，聚焦该地点并显示气泡 */
  focusSpotView(spot: Spot) {
    const city = this.resolveCityForSpot(spot)
    if (!city) {
      this.showEmptyCity(null)
      return
    }
    saveLastRegion({ provinceId: city.provinceId, cityId: city.id })
    if (!hasValidCoordinate(spot)) {
      this.setCityView(city.id)
      return
    }
    const citySpots = this.getValidCitySpots(city.id)
    if (citySpots.length === 0) {
      this.showEmptyCity(city)
      return
    }
    this.selectedSpotId = spot.id
    this.calloutSpotId = spot.id
    const viewState = this.buildViewState(citySpots, 'all')
    this.setData({
      activeCity: city.name,
      activeCityId: city.id,
      markerFilter: 'all',
      markers: viewState.markers,
      selectedSpot: viewState.selectedSpot,
      selectedCheckedToday: viewState.selectedCheckedToday,
      cityCheckedCount: viewState.cityCheckedCount,
      cityTotal: viewState.cityTotal,
      emptyHint: viewState.emptyHint,
      emptyCity: false,
      emptyTitle: '',
      emptySub: '',
      mapError: false,
      mapLatitude: spot.latitude,
      mapLongitude: spot.longitude,
      mapScale: 13,
    })
  },

  /** 显式回到当前城市的全城视野（例如用户拖动/缩放地图之后） */
  onResetView() {
    if (!this.data.activeCityId) {
      return
    }
    this.calloutSpotId = ''
    this.setCityView(this.data.activeCityId)
  },

  /** 打开 B 的区域页选城市；选中后写入共享 lastRegion，返回地图时 onShow 自动切换 */
  onChooseCity() {
    const cityId = this.data.activeCityId
    const query = cityId ? `?cityId=${encodeURIComponent(cityId)}` : ''
    wx.navigateTo({ url: `/pages/regions/regions${query}` })
  },

  /**
   * 点击地标：只切换选中态和气泡，不改变地图中心与缩放，
   * 这样用户拖动/缩放后的视野不会被“弹回原始状态”。
   */
  onMarkerTap(e: { detail?: { markerId?: number } }) {
    const markerId = Number(e.detail && e.detail.markerId)
    const spotId = this.markerSpotIds[markerId]
    if (!spotId) {
      return
    }
    this.markerTapTime = Date.now()
    this.selectedSpotId = spotId
    this.calloutSpotId = spotId
    this.refreshMarkers()
  },

  /** 点击地图空白处只关闭地标旁的气泡，保留底部地点卡片与当前视野 */
  onMapTap() {
    if (Date.now() - this.markerTapTime < 350) {
      return
    }
    if (!this.calloutSpotId) {
      return
    }
    this.calloutSpotId = ''
    this.refreshMarkers()
  },

  /** 切换已打卡/未打卡筛选；只刷新 marker 与卡片，不改变地图视野 */
  onFilterTap(e: { currentTarget?: { dataset?: { filter?: string } } }) {
    const raw = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.filter || '') : ''
    if (raw !== 'all' && raw !== 'visited' && raw !== 'unvisited') {
      return
    }
    if (raw === this.data.markerFilter) {
      return
    }
    const citySpots = this.getValidCitySpots(this.data.activeCityId)
    if (citySpots.length === 0) {
      return
    }
    const viewState = this.buildViewState(citySpots, raw)
    this.setData({
      markerFilter: raw,
      markers: viewState.markers,
      selectedSpot: viewState.selectedSpot,
      selectedCheckedToday: viewState.selectedCheckedToday,
      cityCheckedCount: viewState.cityCheckedCount,
      cityTotal: viewState.cityTotal,
      emptyHint: viewState.emptyHint,
    })
  },

  /** 地图底部卡片的快捷打卡入口：复用 store 的 addCheckin，不改存储结构 */
  onQuickCheckin() {
    if (this.data.checkinBusy) {
      return
    }
    const spot = this.data.selectedSpot
    if (!spot) {
      return
    }
    if (this.data.selectedCheckedToday) {
      wx.showToast({ title: '今天已经在这里打过卡啦', icon: 'none' })
      return
    }
    this.setData({ checkinBusy: true })
    const result = addCheckin(spot.id)
    if (result === 'duplicate') {
      this.setData({ checkinBusy: false })
      wx.showToast({ title: '今天已经在这里打过卡啦', icon: 'none' })
      this.refreshMarkers()
      return
    }
    if (result === 'error') {
      this.setData({ checkinBusy: false })
      wx.showToast({ title: '保存失败，请再试一次', icon: 'none' })
      return
    }
    this.setData({ checkinBusy: false })
    this.refreshMarkers()
    wx.showToast({ title: '打卡成功 +1', icon: 'success', duration: 1200 })
    try {
      ;(wx as any).vibrateShort({ type: 'light', fail: () => undefined })
    } catch (error) {
      // 震动只是增强反馈，失败不影响打卡
    }
  },

  /** map 组件创建/鉴权失败等错误兜底 */
  onMapError() {
    this.setData({ mapError: true })
  },

  /** 地图加载失败后的重试 */
  onRetryMap() {
    if (!this.data.activeCityId) {
      return
    }
    this.setData({ mapError: false }, () => {
      this.setCityView(this.data.activeCityId)
    })
  },

  onViewDetail() {
    if (!this.selectedSpotId) {
      return
    }
    wx.navigateTo({ url: getSpotDetailUrl(this.selectedSpotId) })
  },

  /** 进入路线规划：带上当前城市 id 与当前选中地点（作为默认起点） */
  onGoRoute() {
    if (!this.data.activeCityId) {
      return
    }
    const cityId = encodeURIComponent(this.data.activeCityId)
    const start = this.selectedSpotId ? `&start=${encodeURIComponent(this.selectedSpotId)}` : ''
    wx.navigateTo({ url: `/pages/route/route?cityId=${cityId}${start}` })
  },
})
