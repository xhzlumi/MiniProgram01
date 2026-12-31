import { spots } from '../data/spots'
import { Checkins } from '../types/citywalk'
import { getCityById, getProvinceById, getProvinces, getRegionGroups } from './regions'
import { getVisitedSpotIds } from './stats'

/**
 * 护照集章册的检索、筛选与省份汇总（纯函数，2026-12-31）。
 *
 * 设计约定：
 * - 全部由本地 `checkins` 与 `data/spots.ts` 推导，不新增存储 key；
 * - 所有筛选都在「完整集章册」上做纯函数过滤，页面只 setData 过滤后的结果；
 * - 护照摘要卡与成就徽章始终按全量 186 格计算，本文件只负责集章册的筛选结果；
 * - 筛选条件之间是 AND 关系：关键词、大区、省份、点亮状态同时生效。
 */

/** 集章册视图：按城市 / 按省份 */
export type AlbumView = 'city' | 'province'

/** 集章册点亮状态筛选：按城市卡是否有至少 1 枚印章判断 */
export type AlbumStatus = 'all' | 'visited' | 'unvisited'

/** 一枚印章格 */
export interface AlbumStamp {
  id: string
  name: string
  /** 印章里显示的首字（仅已盖章时绘制） */
  char: string
  visited: boolean
  /** 地点分类（如 公园 / 古镇 / 博物馆），参与关键词检索 */
  category: string
  /** 一句话摘要，参与关键词检索（如搜“西湖”可命中“断桥残雪”的摘要） */
  summary: string
}

/** 城市卡（同时用于按城市视图与按省份视图中的城市行） */
export interface AlbumCity {
  cityId: string
  cityName: string
  cityFullName: string
  provinceId: string
  provinceName: string
  provinceFullName: string
  region: string
  visitedCount: number
  totalCount: number
  spots: AlbumStamp[]
  /**
   * 关键词只命中部分地点时为 true：此时 spots 只保留命中印章，
   * 卡头显示「匹配 N 格」；城市卡的 visitedCount/totalCount 仍是整城全量进度。
   */
  isSpotMatch: boolean
  /** 关键词命中的印章数；整城命中或未搜索时为 0 */
  matchCount: number
}

/** 省份卡（按省份视图） */
export interface AlbumProvince {
  provinceId: string
  provinceName: string
  provinceFullName: string
  region: string
  /** 全省已点亮格数（全量口径，不随筛选变化） */
  visitedCount: number
  /** 全省总格数（全量口径） */
  totalCount: number
  /** 数据中该省收录的城市总数（全量口径） */
  cityCount: number
  /** 当前筛选后实际展示的城市数 */
  visibleCityCount: number
  /** 已点亮城市数（全量口径） */
  visitedCityCount: number
  /** 展示用：“2 城”或筛选后的“1/2 城” */
  cityCountText: string
  /** 已点亮比例 0–100（全量口径） */
  progressPercent: number
  cities: AlbumCity[]
}

/** 大区汇总（用于大区筛选 chips 的数量提示） */
export interface AlbumRegion {
  region: string
  provinceCount: number
  cityCount: number
  totalCount: number
  visitedCount: number
}

/** 完整集章册（未筛选） */
export interface Album {
  /** 按城市视图顺序：地点数据中首次出现的城市顺序（与旧版集章册一致） */
  cities: AlbumCity[]
  /** 按省份视图顺序：大区顺序 → 省内顺序 → 城市顺序 */
  provinces: AlbumProvince[]
  regions: AlbumRegion[]
  totalCityCount: number
  totalSpotCount: number
  totalVisitedCount: number
}

/** 集章册筛选条件；空字符串 / 'all' 表示不限制该项 */
export interface AlbumFilters {
  keyword?: string
  region?: string
  provinceId?: string
  status?: AlbumStatus
}

/** 筛选结果：同时给出按城市与按省份两种视图所需的数据 */
export interface AlbumFilterResult {
  cities: AlbumCity[]
  provinces: AlbumProvince[]
  matchedCityCount: number
  /** 当前实际展示的印章格数（关键词仅命中部分地点时按命中格计） */
  matchedSpotCount: number
  matchedVisitedCount: number
}

/** 大区筛选 chip */
export interface RegionFilterOption {
  key: string
  label: string
  countText: string
  provinceCount: number
  cityCount: number
  spotCount: number
  visitedCount: number
}

/** 省份筛选 chip */
export interface ProvinceFilterOption {
  key: string
  label: string
  countText: string
  cityCount: number
  totalCount: number
  visitedCount: number
}

/** 标准化关键词：去首尾空白并转小写（中文不受影响，英文/数字不区分大小写） */
function normalizeKeyword(value: string | undefined): string {
  return (value || '').trim().toLowerCase()
}

/** 关键词是否命中任一候选文本（包含即命中） */
function matchesKeyword(keyword: string, candidates: string[]): boolean {
  for (const candidate of candidates) {
    if (candidate && candidate.toLowerCase().indexOf(keyword) >= 0) {
      return true
    }
  }
  return false
}

/** 计算百分比（0–100，四舍五入；总数为 0 时返回 0） */
function percent(visited: number, total: number): number {
  return total > 0 ? Math.round((visited / total) * 100) : 0
}

/**
 * 构建完整集章册：31 个有地点省份 / 60 城 / 186 格，以及大区汇总。
 * @param checkins 本地打卡记录
 * @returns 未筛选的完整集章册
 */
export function buildAlbum(checkins: Checkins): Album {
  const visited = getVisitedSpotIds(checkins, spots)
  const cities: AlbumCity[] = []
  const cityIndexByKey: Record<string, number> = {}

  // 1) 按地点数据顺序生成城市卡（保持旧版集章册的城市顺序）
  for (const spot of spots) {
    const cityId = spot.cityId || spot.city
    let index = cityIndexByKey[cityId]
    if (typeof index !== 'number') {
      const city = spot.cityId ? getCityById(spot.cityId) : undefined
      const provinceId = city ? city.provinceId : spot.provinceId || ''
      const province = provinceId ? getProvinceById(provinceId) : undefined
      cities.push({
        cityId,
        cityName: spot.city,
        cityFullName: city ? city.fullName : spot.city,
        provinceId: province ? province.id : provinceId,
        provinceName: province ? province.shortName : '',
        provinceFullName: province ? province.name : '',
        region: province ? province.region : '',
        visitedCount: 0,
        totalCount: 0,
        spots: [],
        isSpotMatch: false,
        matchCount: 0,
      })
      index = cities.length - 1
      cityIndexByKey[cityId] = index
    }
    const section = cities[index]
    const isVisited = visited.has(spot.id)
    section.spots.push({
      id: spot.id,
      name: spot.name,
      char: spot.name.slice(0, 1),
      visited: isVisited,
      category: spot.category,
      summary: spot.summary,
    })
    section.totalCount += 1
    if (isVisited) {
      section.visitedCount += 1
    }
  }

  // 2) 按省汇总：先按大区顺序、再按省内顺序排序，城市保持城市视图中的相对顺序
  const citiesByProvince: Record<string, AlbumCity[]> = {}
  for (const city of cities) {
    if (!citiesByProvince[city.provinceId]) {
      citiesByProvince[city.provinceId] = []
    }
    citiesByProvince[city.provinceId].push(city)
  }
  const regionOrder: Record<string, number> = {}
  getRegionGroups().forEach((region, index) => {
    regionOrder[region] = index
  })
  const orderedProvinces = getProvinces()
    .slice()
    .sort((a, b) => {
      const orderA = typeof regionOrder[a.region] === 'number' ? regionOrder[a.region] : 99
      const orderB = typeof regionOrder[b.region] === 'number' ? regionOrder[b.region] : 99
      if (orderA !== orderB) {
        return orderA - orderB
      }
      return (a.order || 0) - (b.order || 0)
    })
  const provinces: AlbumProvince[] = []
  for (const province of orderedProvinces) {
    const list = citiesByProvince[province.id]
    if (!list || list.length === 0) {
      continue
    }
    let visitedCount = 0
    let totalCount = 0
    let visitedCityCount = 0
    for (const city of list) {
      visitedCount += city.visitedCount
      totalCount += city.totalCount
      if (city.visitedCount > 0) {
        visitedCityCount += 1
      }
    }
    provinces.push({
      provinceId: province.id,
      provinceName: province.shortName,
      provinceFullName: province.name,
      region: province.region,
      visitedCount,
      totalCount,
      cityCount: list.length,
      visibleCityCount: list.length,
      visitedCityCount,
      cityCountText: `${list.length} 城`,
      progressPercent: percent(visitedCount, totalCount),
      cities: list,
    })
  }

  // 3) 大区汇总（只包含有地点的大区）
  const regions: AlbumRegion[] = []
  for (const region of getRegionGroups()) {
    const list = provinces.filter(item => item.region === region)
    if (list.length === 0) {
      continue
    }
    let cityCount = 0
    let totalCount = 0
    let visitedCount = 0
    for (const province of list) {
      cityCount += province.cityCount
      totalCount += province.totalCount
      visitedCount += province.visitedCount
    }
    regions.push({
      region,
      provinceCount: list.length,
      cityCount,
      totalCount,
      visitedCount,
    })
  }

  // 4) 全量合计
  let totalCityCount = 0
  let totalSpotCount = 0
  let totalVisitedCount = 0
  for (const city of cities) {
    totalCityCount += 1
    totalSpotCount += city.totalCount
    totalVisitedCount += city.visitedCount
  }
  return { cities, provinces, regions, totalCityCount, totalSpotCount, totalVisitedCount }
}

/**
 * 按条件筛选集章册。
 *
 * 关键词命中规则（统一转为小写后做子串匹配）：
 * - 命中城市名/城市全称/省份简称/省份全称/大区名 → 该城市整卡命中，显示全部印章；
 * - 否则命中地点名/分类/一句话摘要 → 该城市只显示命中的印章，并标记 isSpotMatch/matchCount；
 * - 两者都未命中 → 该城市不出现。
 *
 * 点亮状态按「城市卡是否有至少 1 枚印章」判断；状态筛选不会改变卡内展示的印章（整卡显示）。
 *
 * @param album 完整集章册
 * @param filters 筛选条件（关键词/大区/省份/状态，AND 组合）
 * @returns 按城市与按省份两种视图的筛选结果 + 当前展示统计
 */
export function filterAlbum(album: Album, filters: AlbumFilters): AlbumFilterResult {
  const keyword = normalizeKeyword(filters.keyword)
  const region = filters.region && filters.region !== 'all' ? filters.region : ''
  const provinceId = filters.provinceId && filters.provinceId !== 'all' ? filters.provinceId : ''
  const status: AlbumStatus = filters.status || 'all'

  const filteredCities: AlbumCity[] = []
  for (const city of album.cities) {
    if (region && city.region !== region) {
      continue
    }
    if (provinceId && city.provinceId !== provinceId) {
      continue
    }
    if (status === 'visited' && city.visitedCount === 0) {
      continue
    }
    if (status === 'unvisited' && city.visitedCount > 0) {
      continue
    }
    if (!keyword) {
      filteredCities.push(city)
      continue
    }
    const wholeCityMatch = matchesKeyword(keyword, [
      city.cityName,
      city.cityFullName,
      city.provinceName,
      city.provinceFullName,
      city.region,
    ])
    if (wholeCityMatch) {
      filteredCities.push(city)
      continue
    }
    const matchedSpots = city.spots.filter(stamp => matchesKeyword(keyword, [stamp.name, stamp.category, stamp.summary]))
    if (matchedSpots.length === 0) {
      continue
    }
    filteredCities.push({
      ...city,
      spots: matchedSpots,
      isSpotMatch: true,
      matchCount: matchedSpots.length,
    })
  }

  // 按省份视图：沿用完整集章册的大区 → 省份顺序，只保留有命中城市的省份
  const citiesByProvince: Record<string, AlbumCity[]> = {}
  for (const city of filteredCities) {
    if (!citiesByProvince[city.provinceId]) {
      citiesByProvince[city.provinceId] = []
    }
    citiesByProvince[city.provinceId].push(city)
  }
  const provinces: AlbumProvince[] = []
  for (const province of album.provinces) {
    const list = citiesByProvince[province.provinceId]
    if (!list || list.length === 0) {
      continue
    }
    const visibleCityCount = list.length
    provinces.push({
      ...province,
      cities: list,
      visibleCityCount,
      cityCountText: visibleCityCount === province.cityCount ? `${province.cityCount} 城` : `${visibleCityCount}/${province.cityCount} 城`,
    })
  }

  // 当前展示统计（按实际展示的印章格计）
  let matchedSpotCount = 0
  let matchedVisitedCount = 0
  for (const city of filteredCities) {
    for (const stamp of city.spots) {
      matchedSpotCount += 1
      if (stamp.visited) {
        matchedVisitedCount += 1
      }
    }
  }
  return {
    cities: filteredCities,
    provinces,
    matchedCityCount: filteredCities.length,
    matchedSpotCount,
    matchedVisitedCount,
  }
}

/**
 * 生成大区筛选 chips：全部 + 7 个有地点大区，数量为各大区总格数（如 华东 57 格）。
 * 数量为全量口径，不随关键词/状态变化，便于用户知道每区规模。
 * @param album 完整集章册
 * @returns 大区 chips 数组（首项 key 为 all）
 */
export function getRegionFilterOptions(album: Album): RegionFilterOption[] {
  const options: RegionFilterOption[] = [
    {
      key: 'all',
      label: '全部',
      countText: `${album.totalSpotCount} 格`,
      provinceCount: album.provinces.length,
      cityCount: album.totalCityCount,
      spotCount: album.totalSpotCount,
      visitedCount: album.totalVisitedCount,
    },
  ]
  for (const region of album.regions) {
    options.push({
      key: region.region,
      label: region.region,
      countText: `${region.totalCount} 格`,
      provinceCount: region.provinceCount,
      cityCount: region.cityCount,
      spotCount: region.totalCount,
      visitedCount: region.visitedCount,
    })
  }
  return options
}

/**
 * 生成省份筛选 chips：全部 + 当前大区下有地点的省份，显示「已点亮/总格数」（如 浙江 1/9）。
 * 未选大区时列出全部 31 个有地点省份；选了某大区后只列该省所在大区的省份。
 * @param album 完整集章册
 * @param region 当前大区；'' 或 'all' 表示全部
 * @returns 省份 chips 数组（首项 key 为 all）
 */
export function getProvinceFilterOptions(album: Album, region: string): ProvinceFilterOption[] {
  const activeRegion = region && region !== 'all' ? region : ''
  const list = album.provinces.filter(province => !activeRegion || province.region === activeRegion)
  let cityCount = 0
  let totalCount = 0
  let visitedCount = 0
  for (const province of list) {
    cityCount += province.cityCount
    totalCount += province.totalCount
    visitedCount += province.visitedCount
  }
  const options: ProvinceFilterOption[] = [
    {
      key: 'all',
      label: '全部',
      countText: `${list.length} 省`,
      cityCount,
      totalCount,
      visitedCount,
    },
  ]
  for (const province of list) {
    options.push({
      key: province.provinceId,
      label: province.provinceName,
      countText: `${province.visitedCount}/${province.totalCount}`,
      cityCount: province.cityCount,
      totalCount: province.totalCount,
      visitedCount: province.visitedCount,
    })
  }
  return options
}
