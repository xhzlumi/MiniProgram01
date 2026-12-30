import { provinces } from '../data/regions'
import { spots } from '../data/spots'
import { City, Province, RegionGroup, Spot } from '../types/citywalk'

/**
 * 地区查询工具（成员 B · R6）。
 *
 * 约定：
 * - 只读查询，不修改 data/regions.ts、data/spots.ts 的原始数据；
 * - 所有函数对未知 id / 空关键字都返回空数组或 undefined，不抛异常，页面无需 try/catch；
 * - 地图页（成员 A）可直接使用 getSpotsByCity / getHotSpots / getCitiesByProvince。
 */

/** 地区搜索结果：省份与城市分两组返回，未命中时均为空数组 */
export interface RegionSearchResult {
  provinces: Province[]
  cities: City[]
}

/**
 * 标准化查询关键字：去掉首尾空白并转小写，使拼音 id 查询不区分大小写。
 * @param value 用户输入或调用方传入的关键字
 * @returns 处理后的关键字；空输入返回空字符串
 */
function normalizeKeyword(value: string): string {
  return (value || '').trim().toLowerCase()
}

/**
 * 取全部省级行政区，按行政区划代码顺序（order 升序）排列。
 * @returns 新的省级数组；调用方改动返回数组不会影响内置数据
 */
export function getProvinces(): Province[] {
  return provinces.slice().sort((a, b) => (a.order || 0) - (b.order || 0))
}

/**
 * 取大区顺序：按全国数据中首次出现的顺序返回（华北、东北、华东、华中、华南、西南、西北、港澳台）。
 * @returns 新的大区名称数组；数据为空时返回空数组
 */
export function getRegionGroups(): RegionGroup[] {
  const groups: RegionGroup[] = []
  for (const province of getProvinces()) {
    if (groups.indexOf(province.region) === -1) {
      groups.push(province.region)
    }
  }
  return groups
}

/**
 * 取城市项的行政级别后缀，用于城市芯片/结果标题上的小徽标：
 * 自治州 -> '自治州'、地区 -> '地区'、盟 -> '盟'、直辖市 -> '直辖市'、特别行政区 -> '特别行政区'；
 * 地级市返回空字符串（普通城市不显示后缀）。
 * @param city 城市 / 地级项
 * @returns 展示用后缀；地级市为空字符串
 */
export function getCityKindLabel(city: City): string {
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
      return ''
  }
}

/**
 * 按 id 查询省级行政区。
 * @param provinceId 省级 id，如 'sichuan'、'beijing'
 * @returns 命中的省级对象；不存在时返回 undefined
 */
export function getProvinceById(provinceId: string): Province | undefined {
  const key = (provinceId || '').trim()
  if (!key) {
    return undefined
  }
  return provinces.find(province => province.id === key)
}

/**
 * 取某省级行政区下的城市 / 地级项，按省内 order 升序排列。
 * 直辖市与特别行政区只返回唯一城市项（id 与省级 id 相同），页面可据此跳过城市选择步骤。
 * @param provinceId 省级 id
 * @returns 新的城市数组；未知 id 返回空数组
 */
export function getCitiesByProvince(provinceId: string): City[] {
  const province = getProvinceById(provinceId)
  if (!province) {
    return []
  }
  return province.cities.slice().sort((a, b) => (a.order || 0) - (b.order || 0))
}

/**
 * 按城市 id 查询城市 / 地级项（全国唯一，如 'sichuan-chengdu'、'beijing'）。
 * @param cityId 城市 id
 * @returns 命中的城市项；未知或空 id 返回 undefined
 */
export function getCityById(cityId: string): City | undefined {
  const key = (cityId || '').trim()
  if (!key) {
    return undefined
  }
  for (const province of provinces) {
    const city = province.cities.find(item => item.id === key)
    if (city) {
      return city
    }
  }
  return undefined
}

/**
 * 按城市短名查询城市 / 地级项（短名在全国地级项中唯一）。
 * 注意：'海南' 在这里匹配青海省的海南藏族自治州，而不是海南省；查询省份请用 getProvinceById。
 * @param cityName 城市短名，如 '成都'、'阿坝'
 * @returns 命中的城市项；未知或空名称返回 undefined
 */
export function getCityByName(cityName: string): City | undefined {
  const key = (cityName || '').trim()
  if (!key) {
    return undefined
  }
  for (const province of provinces) {
    const city = province.cities.find(item => item.name === key)
    if (city) {
      return city
    }
  }
  return undefined
}

/**
 * 按城市取地点：支持城市 id 或城市短名，优先按 id 精确匹配，再按短名匹配。
 * 兼容旧地点尚未填写 cityId 的情况（会回退到 spot.city === 城市短名）。
 * @param cityNameOrId 城市 id（如 'sichuan-chengdu'）或城市短名（如 '成都'）
 * @returns 该城市的地点数组，保持 data/spots.ts 中的顺序；未知或空参数返回空数组
 */
export function getSpotsByCity(cityNameOrId: string): Spot[] {
  const key = (cityNameOrId || '').trim()
  if (!key) {
    return []
  }
  const city = getCityById(key) || getCityByName(key)
  const cityId = city ? city.id : ''
  const cityName = city ? city.name : key
  return spots.filter(spot => (cityId !== '' && spot.cityId === cityId) || spot.city === cityName)
}

/**
 * 热门省份：取 Province.hot 为 true 的省级行政区，按 order 升序。
 * @returns 热门省级数组；没有标记时返回空数组
 */
export function getHotProvinces(): Province[] {
  return getProvinces().filter(province => province.hot === true)
}

/**
 * 热门城市：取 City.hot 为 true 的城市项，按省份顺序、省内顺序排列。
 * @returns 热门城市数组；没有标记时返回空数组
 */
export function getHotCities(): City[] {
  const hotCities: City[] = []
  for (const province of getProvinces()) {
    for (const city of province.cities) {
      if (city.hot === true) {
        hotCities.push(city)
      }
    }
  }
  return hotCities
}

/**
 * 热门地点：取 Spot.hot 为 true 的地点，保持 data/spots.ts 中的顺序。
 * @returns 热门地点数组；没有标记时返回空数组
 */
export function getHotSpots(): Spot[] {
  return spots.filter(spot => spot.hot === true)
}

/**
 * 搜索省 / 市：
 * - 省份按全称、简称、id、大区匹配（如 '四川'、'sichuan'、'华东'）；
 * - 城市按短名、官方全称、id 匹配（如 '成都'、'阿坝'、'chengdu'）；
 * - 关键字去首尾空白，拼音不区分大小写；空关键字返回空结果。
 * @param keyword 搜索关键字
 * @returns { provinces, cities } 两组结果；未命中时两组都是空数组
 */
export function searchRegions(keyword: string): RegionSearchResult {
  const key = normalizeKeyword(keyword)
  if (!key) {
    return { provinces: [], cities: [] }
  }
  const matchedProvinces = getProvinces().filter(province =>
    province.name.toLowerCase().indexOf(key) !== -1 ||
    province.shortName.toLowerCase().indexOf(key) !== -1 ||
    province.id.toLowerCase().indexOf(key) !== -1 ||
    province.region.toLowerCase().indexOf(key) !== -1,
  )
  const matchedCities: City[] = []
  for (const province of getProvinces()) {
    for (const city of province.cities) {
      if (
        city.name.toLowerCase().indexOf(key) !== -1 ||
        city.fullName.toLowerCase().indexOf(key) !== -1 ||
        city.id.toLowerCase().indexOf(key) !== -1
      ) {
        matchedCities.push(city)
      }
    }
  }
  return { provinces: matchedProvinces, cities: matchedCities }
}
