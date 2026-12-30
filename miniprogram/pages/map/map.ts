import { spots } from '../../data/spots'
import { SpotCardVM, WalkMarker } from '../../types/citywalk'
import { buildSpotCards, getCityList, getVisitedSpotIds } from '../../utils/stats'
import { loadCheckins, loadFavorites } from '../../utils/store'

Page({
  selectedSpotId: '',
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
    this.setData({
      cities,
      activeCity: cities.length > 0 ? cities[0] : '',
    })
  },

  onShow() {
    const app = getApp<IAppOption>()
    const focusId = app.globalData.mapFocusSpotId || ''
    let focusCity: string | undefined
    if (focusId) {
      const focusSpot = spots.find(spot => spot.id === focusId)
      if (focusSpot) {
        this.selectedSpotId = focusSpot.id
        focusCity = focusSpot.city
      }
      app.globalData.mapFocusSpotId = ''
    }
    const targetCity = focusCity || this.data.activeCity
    const citySpots = spots.filter(spot => spot.city === targetCity)
    if (!this.selectedSpotId || !citySpots.some(spot => spot.id === this.selectedSpotId)) {
      this.selectedSpotId = citySpots.length > 0 ? citySpots[0].id : ''
    }
    this.refreshView(targetCity)
  },

  /**
   * 以本地存储为准刷新当前城市的 marker 与底部选中卡片。
   * activeCity 与视图数据在同一次 setData 中提交，避免标签与地图/卡片不同步。
   */
  refreshView(city?: string) {
    const activeCity = city || this.data.activeCity
    const citySpots = spots.filter(spot => spot.city === activeCity)
    if (citySpots.length === 0) {
      this.markerSpotIds = {}
      this.setData({
        activeCity,
        markers: [],
        selectedSpot: null,
        mapLatitude: 0,
        mapLongitude: 0,
      })
      return
    }
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const visited = getVisitedSpotIds(checkins, spots)
    const markerSpotIds: Record<number, string> = {}
    const markers: WalkMarker[] = citySpots.map((spot, index) => {
      const markerId = index + 1
      markerSpotIds[markerId] = spot.id
      return {
        id: markerId,
        latitude: spot.latitude,
        longitude: spot.longitude,
        iconPath: visited.has(spot.id) ? '/assets/icons/pin-visited.png' : '/assets/icons/pin-unvisited.png',
        width: 34,
        height: 42,
        zIndex: spot.id === this.selectedSpotId ? 3 : 1,
      }
    })
    const selected = citySpots.find(spot => spot.id === this.selectedSpotId) || citySpots[0]
    this.selectedSpotId = selected.id
    let latSum = 0
    let lngSum = 0
    for (const spot of citySpots) {
      latSum += spot.latitude
      lngSum += spot.longitude
    }
    const allCards = buildSpotCards(spots, checkins, favorites, 'all')
    const selectedSpot = allCards.find(card => card.id === selected.id) || null
    this.markerSpotIds = markerSpotIds
    this.setData({
      activeCity,
      markers,
      mapLatitude: Number((latSum / citySpots.length).toFixed(6)),
      mapLongitude: Number((lngSum / citySpots.length).toFixed(6)),
      // scale 11 可稳定容纳同一城市的全部示例地点，避免边缘图钉被裁剪
      mapScale: 11,
      selectedSpot,
    })
  },

  onCityTap(e: { currentTarget?: { dataset?: { city?: string } } }) {
    const city = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.city || '') : ''
    if (!city || city === this.data.activeCity) {
      return
    }
    this.selectedSpotId = ''
    this.refreshView(city)
  },

  onMarkerTap(e: { detail?: { markerId?: number } }) {
    const markerId = Number(e.detail && e.detail.markerId)
    const spotId = this.markerSpotIds[markerId]
    if (!spotId) {
      return
    }
    this.selectedSpotId = spotId
    this.refreshView()
  },

  onViewDetail() {
    if (!this.selectedSpotId) {
      return
    }
    wx.navigateTo({ url: `/pages/detail/detail?id=${this.selectedSpotId}` })
  },
})
