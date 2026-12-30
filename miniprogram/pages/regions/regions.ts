import { getSpotDetailUrl } from '../../utils/cover'
import { spots } from '../../data/spots'
import { City, Province, ProvinceType, RegionGroup, SpotCardVM } from '../../types/citywalk'
import {
  getCitiesByProvince,
  getCityById,
  getCityKindLabel,
  getHotCities,
  getProvinceById,
  getProvinces,
  getRegionGroups,
  getSpotsByCity,
} from '../../utils/regions'
import { buildSpotCards } from '../../utils/stats'
import { loadCheckins, loadFavorites, loadLastRegion, saveLastRegion } from '../../utils/store'

/** 省份芯片视图模型（区域页第一步） */
interface ProvinceVM {
  id: string
  /** 省级简称，如“浙江” */
  name: string
  /** 该省已收录的漫步地点数，0 表示暂未收录 */
  spotCount: number
}

/** 城市芯片 / 热门城市 / 空状态推荐城市共用的视图模型 */
interface CityVM {
  id: string
  /** 城市短名，如“杭州”“阿坝” */
  name: string
  /** 官方全称，如“杭州市”“阿坝藏族羌族自治州” */
  fullName: string
  /** 行政级别后缀（自治州/地区/盟/直辖市/特别行政区），地级市为空字符串 */
  badge: string
  /** 这座城市当前是否已有漫步地点 */
  hasSpots: boolean
}

/** 把 Province 转成省份芯片视图模型 */
function toProvinceVM(province: Province, spotCount: number): ProvinceVM {
  return {
    id: province.id,
    name: province.shortName,
    spotCount,
  }
}

/** 把 City 转成城市芯片/热门城市/推荐城市通用的视图模型 */
function toCityVM(city: City): CityVM {
  return {
    id: city.id,
    name: city.name,
    fullName: city.fullName,
    badge: getCityKindLabel(city),
    hasSpots: getSpotsByCity(city.id).length > 0,
  }
}

/** 统计每个省级行政区已收录的地点数量（读 spots 的 provinceId） */
function countSpotsByProvince(): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const spot of spots) {
    if (spot.provinceId) {
      counts[spot.provinceId] = (counts[spot.provinceId] || 0) + 1
    }
  }
  return counts
}

/** 构建某个大区下的省份芯片列表（按行政区划代码顺序） */
function buildProvinces(region: RegionGroup): ProvinceVM[] {
  const counts = countSpotsByProvince()
  return getProvinces()
    .filter(province => province.region === region)
    .map(province => toProvinceVM(province, counts[province.id] || 0))
}

/** 构建某个省份下的城市 / 地级项芯片列表（按省内 order） */
function buildCities(provinceId: string): CityVM[] {
  return getCitiesByProvince(provinceId).map(toCityVM)
}

/** 构建顶部“热门城市”列表（包含暂无地点的热门城市，点击后显示空状态） */
function buildHotCities(): CityVM[] {
  return getHotCities().map(toCityVM)
}

/** 构建空状态里的推荐城市：取前 6 个已有地点的热门城市 */
function buildSuggestCities(): CityVM[] {
  return getHotCities()
    .filter(city => getSpotsByCity(city.id).length > 0)
    .slice(0, 6)
    .map(toCityVM)
}

/** 判断省级行政区是否只有一层：直辖市与特别行政区只需选省级，无需再选城市 */
function isSingleLayerProvince(province: Province): boolean {
  return province.type === 'municipality' || province.type === 'specialAdministrativeRegion'
}

/** 省级类型的中文名称（用于“北京市是直辖市”这类说明） */
function getProvinceTypeTitle(type: ProvinceType): string {
  switch (type) {
    case 'municipality':
      return '直辖市'
    case 'autonomousRegion':
      return '自治区'
    case 'specialAdministrativeRegion':
      return '特别行政区'
    default:
      return '省'
  }
}

/** 结果标题用的行政级别中文名（地级市也显示为“地级市”） */
function getCityKindTitle(city: City): string {
  switch (city.kind) {
    case 'autonomousPrefecture':
      return '自治州'
    case 'prefecture':
      return '地区'
    case 'league':
      return '盟'
    case 'municipality':
      return '直辖市'
    case 'specialAdministrativeRegion':
      return '特别行政区'
    default:
      return '地级市'
  }
}

/**
 * 区域页默认城市 id：与 v1 示例一致的杭州（6 个地点），让首次进入时省份与城市两步都能看到。
 * 若该数据不存在或暂无地点，findDefaultCity 会回退到热门城市。
 */
const DEFAULT_CITY_ID = 'zhejiang-hangzhou'

/**
 * 选择默认城市：优先使用 DEFAULT_CITY_ID（杭州）；
 * 若它不存在或暂无地点，再取“热门、已有地点、且需要选城市层级”的第一座城，
 * 最后退回第一个已有地点的热门城市、第一个热门城市。
 */
function findDefaultCity(): City | undefined {
  const preferred = getCityById(DEFAULT_CITY_ID)
  if (preferred && getSpotsByCity(preferred.id).length > 0) {
    return preferred
  }
  const hotWithSpots = getHotCities().filter(city => getSpotsByCity(city.id).length > 0)
  const multiLayer = hotWithSpots.find(city => {
    const province = getProvinceById(city.provinceId)
    return !!province && !isSingleLayerProvince(province)
  })
  return multiLayer || hotWithSpots[0] || getHotCities()[0]
}

Page({
  data: {
    /** 全部省级行政区数量，用于页头说明 */
    provinceCount: getProvinces().length,
    regionGroups: [] as RegionGroup[],
    activeRegion: '华北' as RegionGroup,
    provinceStepHint: '',
    provinceList: [] as ProvinceVM[],
    activeProvinceId: '',
    activeProvinceName: '',
    activeProvinceTypeText: '',
    isSingleLayer: false,
    cityStepHint: '',
    cityList: [] as CityVM[],
    activeCityId: '',
    activeCityName: '',
    activeCityFullName: '',
    activeCityKind: '',
    citySpotCount: 0,
    citySpots: [] as SpotCardVM[],
    hotCities: [] as CityVM[],
    suggestCities: [] as CityVM[],
  },

  /**
   * 读取入口参数并初始化区域页。
   * 支持 `?cityId=`（首页热门城市直达）与 `?provinceId=`（只选到省份）；
   * 都没有时优先恢复上次选择的省/市（R13），没有记忆或数据已失效时再默认打开杭州
   * （DEFAULT_CITY_ID；数据缺失时按热门城市自动回退）。
   */
  onLoad(options: { cityId?: string; provinceId?: string }) {
    const cityId = options && options.cityId ? String(options.cityId) : ''
    if (cityId && getCityById(cityId)) {
      this.openCity(cityId, false)
      return
    }
    const provinceId = options && options.provinceId ? String(options.provinceId) : ''
    if (provinceId && getProvinceById(provinceId)) {
      this.openProvince(provinceId)
      return
    }
    const last = loadLastRegion()
    if (last) {
      const lastCity = getCityById(last.cityId)
      if (lastCity && lastCity.provinceId === last.provinceId) {
        this.openCity(lastCity.id, false)
        return
      }
    }
    const defaultCity = findDefaultCity()
    if (defaultCity) {
      this.openCity(defaultCity.id, false)
      return
    }
    const region = getRegionGroups()[0] || '华北'
    const provinceList = buildProvinces(region)
    this.setData({
      regionGroups: getRegionGroups(),
      hotCities: buildHotCities(),
      activeRegion: region,
      provinceStepHint: `${region} · ${provinceList.length} 个省级行政区`,
      provinceList,
    })
  },

  /** 从详情页返回时刷新当前城市的打卡/收藏状态（不重置已选省份与城市） */
  onShow() {
    if (this.data.activeCityId) {
      this.refreshCitySpots()
    }
  },

  /**
   * 打开并选中一座城市：同步大区标签、省份列表、城市列表、结果区与热门城市。
   * @param cityId 城市 id
   * @param scrollToResult 是否在渲染后滚动到结果区（用户点选城市时为 true，首次进入为 false）
   */
  openCity(cityId: string, scrollToResult: boolean) {
    const city = getCityById(cityId)
    if (!city) {
      return
    }
    const province = getProvinceById(city.provinceId)
    if (!province) {
      return
    }
    const single = isSingleLayerProvince(province)
    const provinces = buildProvinces(province.region)
    const cityList = single ? [] : buildCities(province.id)
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const citySpots = getSpotsByCity(city.id)
    // R13：用户每次明确选中/恢复一座城市时记住省/市，供首页“开始漫步”和下次进入区域页使用
    saveLastRegion({ provinceId: province.id, cityId: city.id })
    this.setData(
      {
        regionGroups: getRegionGroups(),
        hotCities: buildHotCities(),
        activeRegion: province.region,
        provinceStepHint: `${province.region} · ${provinces.length} 个省级行政区`,
        provinceList: provinces,
        activeProvinceId: province.id,
        activeProvinceName: province.name,
        activeProvinceTypeText: getProvinceTypeTitle(province.type),
        isSingleLayer: single,
        cityStepHint: single ? '' : `${province.name} · ${cityList.length} 个城市/地区`,
        cityList,
        activeCityId: city.id,
        activeCityName: city.name,
        activeCityFullName: city.fullName,
        activeCityKind: getCityKindTitle(city),
        citySpotCount: citySpots.length,
        citySpots: buildSpotCards(citySpots, checkins, favorites, 'all'),
        suggestCities: buildSuggestCities(),
      },
      () => {
        if (scrollToResult) {
          this.scrollToResult()
        }
      },
    )
  },

  /**
   * 选中一个省份：更新省份组件与大区标签，清空旧的城市结果并列出该省城市。
   * 直辖市与特别行政区会自动打开其唯一城市项，跳过城市选择层级。
   * @param provinceId 省级 id
   */
  openProvince(provinceId: string) {
    const province = getProvinceById(provinceId)
    if (!province) {
      return
    }
    const single = isSingleLayerProvince(province)
    const provinces = buildProvinces(province.region)
    const cityList = single ? [] : buildCities(province.id)
    this.setData({
      regionGroups: getRegionGroups(),
      hotCities: buildHotCities(),
      activeRegion: province.region,
      provinceStepHint: `${province.region} · ${provinces.length} 个省级行政区`,
      provinceList: provinces,
      activeProvinceId: province.id,
      activeProvinceName: province.name,
      activeProvinceTypeText: getProvinceTypeTitle(province.type),
      isSingleLayer: single,
      cityStepHint: single ? '' : `${province.name} · ${cityList.length} 个城市/地区`,
      cityList,
      activeCityId: '',
      activeCityName: '',
      activeCityFullName: '',
      activeCityKind: '',
      citySpotCount: 0,
      citySpots: [],
    })
    if (single && province.cities.length > 0) {
      this.openCity(province.cities[0].id, false)
    }
  },

  /**
   * 切换大区标签：只显示该大区的省份，并清空旧的省份/城市选中状态与结果。
   * @param e 事件对象；currentTarget.dataset.region 为大区名称
   */
  onRegionTap(e: { currentTarget?: { dataset?: { region?: string } } }) {
    const raw = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.region || '') : ''
    const region = getRegionGroups().find(group => group === raw)
    if (!region) {
      return
    }
    const provinceList = buildProvinces(region)
    this.setData({
      activeRegion: region,
      provinceStepHint: `${region} · ${provinceList.length} 个省级行政区`,
      provinceList,
      activeProvinceId: '',
      activeProvinceName: '',
      activeProvinceTypeText: '',
      isSingleLayer: false,
      cityStepHint: '先选择省份，再挑一座城',
      cityList: [],
      activeCityId: '',
      activeCityName: '',
      activeCityFullName: '',
      activeCityKind: '',
      citySpotCount: 0,
      citySpots: [],
    })
  },

  /**
   * 点击省份芯片：打开该省；直辖市/特别行政区自动进入其唯一城市。
   * @param e 事件对象；currentTarget.dataset.provinceId 为省级 id
   */
  onProvinceTap(e: { currentTarget?: { dataset?: { provinceId?: string } } }) {
    const provinceId = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.provinceId || '') : ''
    if (provinceId) {
      this.openProvince(provinceId)
    }
  },

  /**
   * 点击省份下的城市芯片：打开该城市，滚动到结果区。
   * @param e 事件对象；currentTarget.dataset.cityId 为城市 id
   */
  onCityTap(e: { currentTarget?: { dataset?: { cityId?: string } } }) {
    const cityId = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.cityId || '') : ''
    if (cityId) {
      this.openCity(cityId, true)
    }
  },

  /**
   * 点击热门城市芯片或空状态里的推荐城市：打开并选中该城市，滚动到结果区。
   * @param e 事件对象；currentTarget.dataset.cityId 为城市 id
   */
  onHotCityTap(e: { currentTarget?: { dataset?: { cityId?: string } } }) {
    const cityId = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.cityId || '') : ''
    if (cityId) {
      this.openCity(cityId, true)
    }
  },

  /**
   * 点击地点卡片：打开该地点的详情页。
   * @param e 事件对象；detail.id 为地点 id（来自 spot-card 组件）
   */
  onSelectSpot(e: { detail?: { id?: string } }) {
    const id = e.detail && e.detail.id
    if (id) {
      wx.navigateTo({ url: getSpotDetailUrl(id) })
    }
  },

  /** “换一座城”按钮：滚回省份/城市选择区（直辖市/特别行政区回到省份区） */
  onChangeCity() {
    wx.pageScrollTo({
      selector: this.data.isSingleLayer ? '#regionProvinceStep' : '#regionCityStep',
      duration: 260,
    })
  },

  /** 从当前城市进入地点列表页（带 cityId 参数，列表会显示该城的搜索/筛选） */
  onViewCityList() {
    if (!this.data.activeCityId) {
      return
    }
    wx.navigateTo({ url: `/pages/spots/spots?cityId=${this.data.activeCityId}` })
  },

  /** 以本地存储为准刷新当前城市的卡片（打卡、收藏状态），不改变已选中的地区 */
  refreshCitySpots() {
    const cityId = this.data.activeCityId
    if (!cityId) {
      return
    }
    const citySpots = getSpotsByCity(cityId)
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    this.setData({
      citySpotCount: citySpots.length,
      citySpots: buildSpotCards(citySpots, checkins, favorites, 'all'),
    })
  },

  /** 将页面滚动到当前城市的结果区（id=regionResult） */
  scrollToResult() {
    wx.pageScrollTo({ selector: '#regionResult', duration: 260 })
  },
})
