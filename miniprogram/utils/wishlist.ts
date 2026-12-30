import {
  Checkins,
  HalfDayRoute,
  HalfDayStopVM,
  Spot,
  WishlistGroup,
  WishlistSort,
  WishlistSpotVM,
  WishlistSummary,
} from '../types/citywalk'
import { getCityById, getProvinceById } from './regions'

/** 半日路线最多串联的收藏站点数（F6）：同一城市收藏超过该数量时，只取最早收藏的前 3 个 */
export const HALF_DAY_MAX_STOPS = 3

/** 半日路线的口径说明（F6）：强调是直线距离与规划参考，不承诺实际步行/交通里程与时长 */
export const HALF_DAY_ROUTE_HINT = '按直线距离就近串联，最多 3 站，仅供半日规划参考'

/** 分组用的内部收藏条目：地点、收藏先后（0 最早）与在 spots 中的顺序 */
interface WishEntry {
  spot: Spot
  favIndex: number
  dataIndex: number
}

/**
 * 两点间的大圆直线距离（公里，未取整）。
 * 用于把同城收藏按“就近”顺序串联，不是地图导航距离，也不代表真实步行里程。
 * @param a 起点（含经纬度）
 * @param b 终点（含经纬度）
 * @returns 直线距离（公里）
 */
function straightLineKm(a: Spot, b: Spot): number {
  const rad = Math.PI / 180
  const dLat = (b.latitude - a.latitude) * rad
  const dLng = (b.longitude - a.longitude) * rad
  const s1 = Math.sin(dLat / 2)
  const s2 = Math.sin(dLng / 2)
  const h = s1 * s1 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * s2 * s2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * 把候选地点按“首站固定 + 之后每次选离当前站最近的一站”的顺序串联成半日路线（F6）。
 * 候选地点按收藏时间从早到晚传入，最多取 maxStops 个；不足 2 个或 maxStops 小于 2 时返回 null。
 * 每站距离为两站之间的直线距离（公里，保留 1 位小数，最小 0.1），总距离为各站距离之和再保留 1 位小数。
 * @param cityId 城市 id（或旧数据回退 key）
 * @param cityName 城市展示短名
 * @param candidates 候选地点（按收藏时间升序，通常不超过 3 个）
 * @param maxStops 最多站数
 * @returns 半日路线；无法成行时返回 null
 */
function buildRoute(cityId: string, cityName: string, candidates: Spot[], maxStops: number): HalfDayRoute | null {
  const limit = Math.floor(Number(maxStops))
  if (!Array.isArray(candidates) || candidates.length < 2 || !Number.isFinite(limit) || limit < 2) {
    return null
  }
  const pool = candidates.slice(0, limit)
  if (pool.length < 2) {
    return null
  }
  const ordered: Spot[] = [pool[0]]
  const remaining = pool.slice(1)
  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1]
    let nearestIndex = 0
    let nearestKm = straightLineKm(last, remaining[0])
    for (let i = 1; i < remaining.length; i += 1) {
      const km = straightLineKm(last, remaining[i])
      if (km < nearestKm) {
        nearestKm = km
        nearestIndex = i
      }
    }
    ordered.push(remaining.splice(nearestIndex, 1)[0])
  }
  const stops: HalfDayStopVM[] = []
  let total = 0
  ordered.forEach((spot, index) => {
    if (index === 0) {
      stops.push({
        order: 1,
        spotId: spot.id,
        name: spot.name,
        category: spot.category,
        distanceFromPrevKm: 0,
        distanceText: '起点',
      })
      return
    }
    const km = Math.max(0.1, Math.round(straightLineKm(ordered[index - 1], spot) * 10) / 10)
    total += km
    stops.push({
      order: index + 1,
      spotId: spot.id,
      name: spot.name,
      category: spot.category,
      distanceFromPrevKm: km,
      distanceText: `距上一站约 ${km.toFixed(1)} km`,
    })
  })
  return {
    cityId,
    cityName,
    stopCount: stops.length,
    stops,
    totalDistanceKm: Math.round(total * 10) / 10,
    hint: HALF_DAY_ROUTE_HINT,
  }
}

/**
 * 把收藏按城市分组并排序（F6 想去清单）。
 * - 只保留存在于 spots 的收藏 id，重复 id 只算一次，未知 id 忽略；
 * - recent：最近收藏的城市在前，同城最近收藏的地点在前；city：按城市/地点在 spots 数据中出现的顺序；
 * - favOrder 始终表示收藏序号（1 = 最近收藏），不随排序方式变化；
 * - 每个城市分组附带半日路线：候选为该城市最早收藏的最多 3 个地点（与当前排序无关），
 *   按“首站为最早收藏 + 之后就近串联”排序；同城不足 2 个收藏时 route 为 null；
 * - 不修改入参，不写存储。
 * @param spots 全部地点
 * @param favoriteIds 收藏地点 id 数组（按收藏时间从早到晚）
 * @param sort 排序方式，默认最近收藏在前
 * @param checkins 打卡记录，用于标记已打卡；不传时全部视为未打卡
 * @returns 城市分组数组；没有有效收藏时返回空数组
 */
export function buildWishlistGroups(
  spots: Spot[],
  favoriteIds: string[],
  sort: WishlistSort = 'recent',
  checkins: Checkins = {}
): WishlistGroup[] {
  const sourceSpots = Array.isArray(spots) ? spots : []
  const sourceFavorites = Array.isArray(favoriteIds) ? favoriteIds : []
  const safeCheckins = checkins && typeof checkins === 'object' ? checkins : {}
  const order: WishlistSort = sort === 'city' ? 'city' : 'recent'

  const spotById: Record<string, Spot> = {}
  const dataIndexById: Record<string, number> = {}
  sourceSpots.forEach((spot, index) => {
    if (!spot || typeof spot.id !== 'string' || spotById[spot.id]) {
      return
    }
    spotById[spot.id] = spot
    dataIndexById[spot.id] = index
  })

  const seen: Record<string, boolean> = {}
  const entries: WishEntry[] = []
  for (const id of sourceFavorites) {
    if (typeof id !== 'string' || seen[id] || !spotById[id]) {
      continue
    }
    seen[id] = true
    entries.push({ spot: spotById[id], favIndex: entries.length, dataIndex: dataIndexById[id] })
  }
  const total = entries.length

  const grouped: Record<string, WishEntry[]> = {}
  const keys: string[] = []
  for (const entry of entries) {
    const key = entry.spot.cityId || `city:${entry.spot.city}`
    if (!grouped[key]) {
      grouped[key] = []
      keys.push(key)
    }
    grouped[key].push(entry)
  }

  const built: { group: WishlistGroup; minData: number; maxFav: number }[] = []
  for (const key of keys) {
    const list = grouped[key].slice()
    list.sort((a, b) => (order === 'city' ? a.dataIndex - b.dataIndex : b.favIndex - a.favIndex))
    const first = list[0].spot
    const city = first.cityId ? getCityById(first.cityId) : undefined
    const province = city ? getProvinceById(city.provinceId) : undefined
    const cityName = city ? city.name : first.city
    const spotsVM: WishlistSpotVM[] = list.map(entry => ({
      id: entry.spot.id,
      name: entry.spot.name,
      city: entry.spot.city,
      district: entry.spot.district,
      category: entry.spot.category,
      cover: entry.spot.cover,
      summary: entry.spot.summary,
      favOrder: total - entry.favIndex,
      checked: (safeCheckins[entry.spot.id] || []).length > 0,
    }))
    const routeCandidates = grouped[key]
      .slice()
      .sort((a, b) => a.favIndex - b.favIndex)
      .slice(0, HALF_DAY_MAX_STOPS)
      .map(entry => entry.spot)
    built.push({
      group: {
        cityId: key,
        cityName,
        provinceName: province ? province.shortName : '',
        count: list.length,
        checkedCount: spotsVM.filter(item => item.checked).length,
        spots: spotsVM,
        route: buildRoute(key, cityName, routeCandidates, HALF_DAY_MAX_STOPS),
      },
      minData: Math.min.apply(null, list.map(entry => entry.dataIndex)),
      maxFav: Math.max.apply(null, list.map(entry => entry.favIndex)),
    })
  }
  built.sort((a, b) => (order === 'city' ? a.minData - b.minData : b.maxFav - a.maxFav))
  return built.map(item => item.group)
}

/**
 * 由指定城市内的收藏计算半日路线（F6），可供页面单独使用或测试。
 * 候选为该城市收藏中按收藏时间从早到晚的前 maxStops 个；首站为最早收藏，之后每次选离当前站最近的未访问地点。
 * @param spots 全部地点
 * @param favoriteIds 收藏地点 id 数组（按收藏时间从早到晚）
 * @param cityId 城市 id（或旧数据回退 key）
 * @param maxStops 最多站数，默认 3
 * @returns 半日路线；该城市有效收藏不足 2 个、maxStops 小于 2 或参数不合法时返回 null
 */
export function buildHalfDayRoute(
  spots: Spot[],
  favoriteIds: string[],
  cityId: string,
  maxStops: number = HALF_DAY_MAX_STOPS
): HalfDayRoute | null {
  if (!cityId || typeof cityId !== 'string') {
    return null
  }
  const sourceSpots = Array.isArray(spots) ? spots : []
  const sourceFavorites = Array.isArray(favoriteIds) ? favoriteIds : []
  const spotById: Record<string, Spot> = {}
  for (const spot of sourceSpots) {
    if (spot && typeof spot.id === 'string' && !spotById[spot.id]) {
      spotById[spot.id] = spot
    }
  }
  const seen: Record<string, boolean> = {}
  const candidates: Spot[] = []
  for (const id of sourceFavorites) {
    if (typeof id !== 'string' || seen[id] || !spotById[id]) {
      continue
    }
    const spot = spotById[id]
    const key = spot.cityId || `city:${spot.city}`
    if (key !== cityId) {
      continue
    }
    seen[id] = true
    candidates.push(spot)
  }
  if (candidates.length < 2) {
    return null
  }
  const first = candidates[0]
  const city = first.cityId ? getCityById(first.cityId) : undefined
  return buildRoute(cityId, city ? city.name : first.city, candidates, maxStops)
}

/**
 * 汇总想去清单（F6）：总收藏数、城市数与已打卡数；不修改入参。
 * @param groups buildWishlistGroups 的结果
 * @returns 页头统计使用的汇总
 */
export function summarizeWishlist(groups: WishlistGroup[]): WishlistSummary {
  const summary: WishlistSummary = { totalCount: 0, cityCount: 0, checkedCount: 0 }
  if (!Array.isArray(groups)) {
    return summary
  }
  for (const group of groups) {
    if (!group) {
      continue
    }
    summary.cityCount += 1
    summary.totalCount += group.count
    summary.checkedCount += group.checkedCount
  }
  return summary
}
