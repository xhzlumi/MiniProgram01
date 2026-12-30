import { spots } from '../../data/spots'
import { Spot, SpotCardVM, WalkMarker } from '../../types/citywalk'
import { buildSpotCards, getCityList, getVisitedSpotIds } from '../../utils/stats'
import { loadCheckins, loadFavorites } from '../../utils/store'
import { computeCityViewport } from '../../utils/map'

Page({
  selectedSpotId: '',
  /** 当前在地图上显示气泡的地标；为空表示不显示气泡 */
  calloutSpotId: '',
  /** 防止点击 marker 时地图的 tap 事件顺带把气泡关掉 */
  markerTapTime: 0,
  markerSpotIds: {} as Record<number, string>,

  data: {
    cities: [] as string[],
    activeCity: '',
    mapLatitude: 0,
    mapLongitude: 0,
    mapScale: 11,
    markers: [] as WalkMarker[],
    selectedSpot: null as SpotCardVM | null,
  },

  onLoad() {
    const cities = getCityList(spots)
    const initialCity = cities.length > 0 ? cities[0] : ''
    this.setData({
      cities,
      activeCity: initialCity,
    })
    if (initialCity) {
      this.setCityView(initialCity)
    }
  },

  onShow() {
    const app = getApp<IAppOption>()
    const focusId = app.globalData.mapFocusSpotId || ''
    if (focusId) {
      const focusSpot = spots.find(spot => spot.id === focusId)
      app.globalData.mapFocusSpotId = ''
      if (focusSpot) {
        this.focusSpotView(focusSpot)
        return
      }
    }
    // 普通切回地图时只刷新标记与卡片的最新状态，不重置用户当前的拖动/缩放
    this.refreshMarkers()
  },

  /** 从详情页「在地图中查看」进入：切到该地点所在城市，聚焦该地点并显示气泡 */
  focusSpotView(spot: Spot) {
    const citySpots = spots.filter(item => item.city === spot.city)
    this.selectedSpotId = spot.id
    this.calloutSpotId = spot.id
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const visited = getVisitedSpotIds(checkins, spots)
    const markers = this.buildMarkers(citySpots, visited)
    const allCards = buildSpotCards(spots, checkins, favorites, 'all')
    const selectedSpot = allCards.find(card => card.id === spot.id) || null
    this.setData({
      activeCity: spot.city,
      markers,
      mapLatitude: spot.latitude,
      mapLongitude: spot.longitude,
      mapScale: 13,
      selectedSpot,
    })
  },

  /** 生成当前城市某个地点的气泡文案 */
  buildCalloutText(spot: Spot, visited: Set<string>): string {
    const status = visited.has(spot.id) ? '已打卡' : '未打卡'
    return `${spot.name} · ${status} · ${spot.category}`
  },

  /** 构造当前城市的 marker；只有被选中的地标才带 callout 气泡 */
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
   * 仅刷新 marker 与底部卡片，不修改 mapLatitude / mapLongitude / mapScale。
   * 用于：点选 marker、从其他页面返回地图、地图空白处关闭气泡。
   */
  refreshMarkers() {
    const activeCity = this.data.activeCity
    const citySpots = spots.filter(spot => spot.city === activeCity)
    if (citySpots.length === 0) {
      this.markerSpotIds = {}
      this.setData({
        markers: [],
        selectedSpot: null,
      })
      return
    }
    if (!this.selectedSpotId || !citySpots.some(spot => spot.id === this.selectedSpotId)) {
      this.selectedSpotId = citySpots[0].id
    }
    if (this.calloutSpotId && !citySpots.some(spot => spot.id === this.calloutSpotId)) {
      this.calloutSpotId = ''
    }
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const visited = getVisitedSpotIds(checkins, spots)
    const markers = this.buildMarkers(citySpots, visited)
    const allCards = buildSpotCards(spots, checkins, favorites, 'all')
    const selectedSpot = allCards.find(card => card.id === this.selectedSpotId) || null
    this.setData({ markers, selectedSpot })
  },

  /**
   * 切换城市（或首次进入一个城市）时才设置地图中心与缩放，
   * 同时在一个 setData 中提交城市标签、markers、中心和选中卡片，避免状态不一致。
   */
  setCityView(city: string) {
    const citySpots = spots.filter(spot => spot.city === city)
    if (citySpots.length === 0) {
      this.markerSpotIds = {}
      this.selectedSpotId = ''
      this.calloutSpotId = ''
      this.setData({
        activeCity: city,
        markers: [],
        selectedSpot: null,
        mapLatitude: 0,
        mapLongitude: 0,
      })
      return
    }
    if (!this.selectedSpotId || !citySpots.some(spot => spot.id === this.selectedSpotId)) {
      this.selectedSpotId = citySpots[0].id
    }
    if (this.calloutSpotId && !citySpots.some(spot => spot.id === this.calloutSpotId)) {
      this.calloutSpotId = ''
    }
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const visited = getVisitedSpotIds(checkins, spots)
    const markers = this.buildMarkers(citySpots, visited)
    const allCards = buildSpotCards(spots, checkins, favorites, 'all')
    const selectedSpot = allCards.find(card => card.id === this.selectedSpotId) || null
    const viewport = computeCityViewport(citySpots)
    this.setData({
      activeCity: city,
      markers,
      mapLatitude: viewport.latitude,
      mapLongitude: viewport.longitude,
      mapScale: viewport.scale,
      selectedSpot,
    })
  },

  /** 显式回到当前城市的全城视野（例如用户拖动/缩放地图之后） */
  onResetView() {
    if (!this.data.activeCity) {
      return
    }
    this.calloutSpotId = ''
    this.setCityView(this.data.activeCity)
  },

  onCityTap(e: { currentTarget?: { dataset?: { city?: string } } }) {
    const city = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.city || '') : ''
    if (!city || city === this.data.activeCity) {
      return
    }
    this.selectedSpotId = ''
    this.calloutSpotId = ''
    this.setCityView(city)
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

  onViewDetail() {
    if (!this.selectedSpotId) {
      return
    }
    wx.navigateTo({ url: `/pages/detail/detail?id=${this.selectedSpotId}` })
  },
})
