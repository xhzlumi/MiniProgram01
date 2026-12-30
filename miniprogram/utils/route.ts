import { Spot } from '../types/citywalk'
import { RouteLeg, RoutePlan } from '../types/route'
import { hasValidCoordinate } from './map'

const EARTH_RADIUS_KM = 6371
const WALK_SPEED_KMH = 4.5
/** 直线距离到实际步行距离的粗略绕行系数 */
const DETOUR_FACTOR = 1.3
/** 精确动态规划的最大停靠点数（不含起点） */
const MAX_EXACT_STOPS = 12

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

/** 两点之间的球面直线距离（km） */
export function haversineKm(a: Spot, b: Spot): number {
  const dLat = toRadians(b.latitude - a.latitude)
  const dLng = toRadians(b.longitude - a.longitude)
  const lat1 = toRadians(a.latitude)
  const lat2 = toRadians(b.latitude)
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** 根据总直线距离估算步行时间（分钟） */
export function estimateWalkMinutes(totalKm: number): number {
  if (totalKm <= 0) {
    return 0
  }
  return Math.max(1, Math.ceil((totalKm * DETOUR_FACTOR / WALK_SPEED_KMH) * 60))
}

export function formatRouteDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`
  }
  return `${km.toFixed(1)} km`
}

export function formatRouteDuration(minutes: number): string {
  if (minutes <= 0) {
    return '0 分钟'
  }
  if (minutes < 60) {
    return `约 ${minutes} 分钟`
  }
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest > 0 ? `约 ${hours} 小时 ${rest} 分钟` : `约 ${hours} 小时`
}

function distanceMatrix(points: Spot[]): number[][] {
  const matrix: number[][] = []
  for (let i = 0; i < points.length; i += 1) {
    const row: number[] = []
    for (let j = 0; j < points.length; j += 1) {
      row.push(haversineKm(points[i], points[j]))
    }
    matrix.push(row)
  }
  return matrix
}

/** 精确 DP（Held-Karp）：固定起点、访问所有停靠点一次、不要求回到起点的最短开放路径 */
function exactOrder(stopCount: number, dist: number[][]): number[] {
  const size = 1 << stopCount
  const dp: number[][] = []
  const parent: number[][] = []
  for (let mask = 0; mask < size; mask += 1) {
    const row: number[] = []
    const parentRow: number[] = []
    for (let i = 0; i < stopCount; i += 1) {
      row.push(Infinity)
      parentRow.push(-1)
    }
    dp.push(row)
    parent.push(parentRow)
  }
  for (let i = 0; i < stopCount; i += 1) {
    dp[1 << i][i] = dist[0][i + 1]
  }
  for (let mask = 1; mask < size; mask += 1) {
    for (let last = 0; last < stopCount; last += 1) {
      if ((mask & (1 << last)) === 0) continue
      const base = dp[mask][last]
      if (!Number.isFinite(base)) continue
      for (let next = 0; next < stopCount; next += 1) {
        if (mask & (1 << next)) continue
        const nextMask = mask | (1 << next)
        const cost = base + dist[last + 1][next + 1]
        if (cost < dp[nextMask][next]) {
          dp[nextMask][next] = cost
          parent[nextMask][next] = last
        }
      }
    }
  }
  const full = size - 1
  let last = 0
  let best = Infinity
  for (let i = 0; i < stopCount; i += 1) {
    if (dp[full][i] < best) {
      best = dp[full][i]
      last = i
    }
  }
  const order: number[] = []
  let mask = full
  let cur = last
  while (cur !== -1) {
    order.push(cur)
    const prev = parent[mask][cur]
    mask ^= 1 << cur
    cur = prev
  }
  order.reverse()
  return order
}

/** 点数很多时的近似算法：最近邻 + 2-opt */
function nearestNeighborTwoOpt(stopCount: number, dist: number[][]): number[] {
  const remaining: number[] = []
  for (let i = 0; i < stopCount; i += 1) remaining.push(i)
  const order: number[] = []
  let current = 0 // 起点在 dist 中的索引
  while (remaining.length > 0) {
    let bestPos = 0
    let bestDist = Infinity
    for (let i = 0; i < remaining.length; i += 1) {
      const candidate = dist[current][remaining[i] + 1]
      if (candidate < bestDist) {
        bestDist = candidate
        bestPos = i
      }
    }
    const next = remaining.splice(bestPos, 1)[0]
    order.push(next)
    current = next + 1
  }
  let nodes = [0].concat(order.map(index => index + 1))
  let improved = true
  while (improved) {
    improved = false
    for (let i = 1; i < nodes.length - 1; i += 1) {
      for (let k = i + 1; k < nodes.length; k += 1) {
        const prev = nodes[i - 1]
        const first = nodes[i]
        const last = nodes[k]
        let delta: number
        if (k === nodes.length - 1) {
          delta = dist[prev][last] - dist[prev][first]
        } else {
          const after = nodes[k + 1]
          delta = dist[prev][last] + dist[first][after] - dist[prev][first] - dist[last][after]
        }
        if (delta < -1e-9) {
          const reversed = nodes.slice(i, k + 1).reverse()
          nodes = nodes.slice(0, i).concat(reversed, nodes.slice(k + 1))
          improved = true
        }
      }
    }
  }
  return nodes.slice(1).map(node => node - 1)
}

/**
 * 规划路线：固定起点 start，访问 rawStops 中的地点一次，不要求回到起点。
 * 规则：忽略坐标非法的地点；自动去重；自动排除与起点 id 相同的停靠点。
 */
export function buildRoutePlan(start: Spot, rawStops: Spot[]): RoutePlan {
  if (!hasValidCoordinate(start)) {
    return { orderedSpots: [], legs: [], totalKm: 0, estimatedMinutes: 0 }
  }
  const seen: Record<string, boolean> = {}
  seen[start.id] = true
  const stops: Spot[] = []
  for (const spot of rawStops) {
    if (!hasValidCoordinate(spot) || seen[spot.id]) continue
    seen[spot.id] = true
    stops.push(spot)
  }
  const points = [start].concat(stops)
  const dist = distanceMatrix(points)
  let orderIndices: number[]
  if (stops.length <= 1) {
    orderIndices = stops.length === 1 ? [0] : []
  } else if (stops.length <= MAX_EXACT_STOPS) {
    orderIndices = exactOrder(stops.length, dist)
  } else {
    orderIndices = nearestNeighborTwoOpt(stops.length, dist)
  }
  const orderedSpots = [start].concat(orderIndices.map(index => stops[index]))
  const legs: RouteLeg[] = []
  let totalKm = 0
  for (let i = 0; i < orderedSpots.length - 1; i += 1) {
    const from = orderedSpots[i]
    const to = orderedSpots[i + 1]
    const distanceKm = haversineKm(from, to)
    legs.push({ fromSpotId: from.id, toSpotId: to.id, distanceKm })
    totalKm += distanceKm
  }
  return {
    orderedSpots,
    legs,
    totalKm,
    estimatedMinutes: estimateWalkMinutes(totalKm),
  }
}
