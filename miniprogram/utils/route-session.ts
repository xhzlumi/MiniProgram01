import { Checkins } from '../types/citywalk'

/**
 * 路线执行辅助（纯函数，2026-12-31）。
 *
 * P0：路线页内逐站打卡所需的「今日已打卡 / 路线进度」计算；
 * P1：路线保存/恢复（见文件后半部分）。
 *
 * 约定：
 * - 打卡数据仍只读写 `citywalk:checkins:v1`（checkins），不新增打卡字段；
 * - 路线保存使用独立 key（`citywalk:route:v1`），只保存「城市 / 起点 / 勾选地点」，
 *   不改动打卡与收藏数据，也不影响已有的 `lastRegion`。
 */

/** 路线打卡进度（按当前路线顺序中的站点计算） */
export interface RouteProgress {
  /** 路线站点总数（含起点） */
  total: number
  /** 累计已打卡过的站点数（至少有一条打卡记录） */
  checked: number
  /** 今日已打卡的站点数（今天有打卡记录） */
  checkedToday: number
  /** 今日打卡进度 0–100（四舍五入） */
  todayPercent: number
  /** 路线所有站点今日是否都已打卡（空路线为 false） */
  allCheckedToday: boolean
}

/**
 * 判断某地点在指定自然日是否有打卡记录。
 * @param checkins 本地打卡记录
 * @param spotId 地点 id
 * @param dateKey 本地自然日（YYYY-MM-DD）
 * @returns 当天有记录返回 true
 */
export function hasCheckinOnDate(checkins: Checkins, spotId: string, dateKey: string): boolean {
  const records = checkins[spotId] || []
  for (const record of records) {
    if (record.date === dateKey) {
      return true
    }
  }
  return false
}

/**
 * 计算当前路线的打卡进度：累计已打卡站点数、今日已打卡站点数与今日百分比。
 * 只读 checkins，不修改任何数据；空路线返回全 0 / allCheckedToday=false。
 * @param spotIds 路线站点 id（按访问顺序，含起点）
 * @param checkins 本地打卡记录
 * @param todayKey 今天本地日期（YYYY-MM-DD，由 toDateKey(new Date()) 得到）
 * @returns 路线进度视图模型
 */
export function getRouteProgress(spotIds: string[], checkins: Checkins, todayKey: string): RouteProgress {
  let checked = 0
  let checkedToday = 0
  for (const spotId of spotIds) {
    const records = checkins[spotId] || []
    if (records.length > 0) {
      checked += 1
    }
    if (hasCheckinOnDate(checkins, spotId, todayKey)) {
      checkedToday += 1
    }
  }
  const total = spotIds.length
  return {
    total,
    checked,
    checkedToday,
    todayPercent: total > 0 ? Math.round((checkedToday / total) * 100) : 0,
    allCheckedToday: total > 0 && checkedToday === total,
  }
}

/* ------------------------------------------------------------------ *
 * P1：路线保存与恢复（独立 key：citywalk:route:v1）
 * ------------------------------------------------------------------ */

/** 路线保存的本地存储 key（与 checkins / favorites / lastRegion 独立） */
export const SAVED_ROUTE_KEY = 'citywalk:route:v1'

/** 一条路线最多勾选的打卡地点数（与路线页 MAX_STOPS 保持一致） */
export const SAVED_ROUTE_MAX_STOPS = 10

/** 本地保存的当前路线 */
export interface SavedRoute {
  /** 路线所属城市 id（对应 City.id） */
  cityId: string
  /** 起点地点 id */
  startId: string
  /** 勾选的打卡地点 id（不含起点，已去重，最多 10 个） */
  selectedIds: string[]
  /** 最后保存时间（毫秒时间戳）；旧数据缺失时为 0 */
  updatedAt: number
}

/**
 * 基础解析并规范化已保存路线（不依赖城市数据）：
 * - 非对象、缺少 cityId/startId/selectedIds 时返回 null；
 * - selectedIds 只保留非空字符串，去重、排除起点，最多 10 个；
 * - 没有任何有效勾选地点时返回 null（空路线不保存/不恢复）；
 * - updatedAt 不是有限数字时置为 0。
 * @param raw 从本地存储读到的原始值
 * @returns 规范化后的路线；不合法返回 null
 */
export function parseSavedRoute(raw: unknown): SavedRoute | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null
  }
  const source = raw as Record<string, unknown>
  const cityId = typeof source.cityId === 'string' ? source.cityId : ''
  const startId = typeof source.startId === 'string' ? source.startId : ''
  if (!cityId || !startId || !Array.isArray(source.selectedIds)) {
    return null
  }
  const selectedIds: string[] = []
  for (const item of source.selectedIds) {
    if (typeof item !== 'string' || !item || item === startId || selectedIds.indexOf(item) >= 0) {
      continue
    }
    selectedIds.push(item)
    if (selectedIds.length >= SAVED_ROUTE_MAX_STOPS) {
      break
    }
  }
  if (selectedIds.length === 0) {
    return null
  }
  const updatedAt = typeof source.updatedAt === 'number' && Number.isFinite(source.updatedAt) ? source.updatedAt : 0
  return { cityId, startId, selectedIds, updatedAt }
}

/**
 * 生成一条可保存的路线（由页面当前起点与勾选生成）：
 * 只保留非空、去重、排除起点的地点，最多 10 个；勾选为空或缺少城市/起点时返回 null。
 * @param cityId 城市 id
 * @param startId 起点地点 id
 * @param selectedIds 勾选地点 id（可含起点/重复项，会被清理）
 * @param updatedAt 保存时间（毫秒时间戳）
 * @returns 可保存的路线；无有效勾选返回 null
 */
export function buildSavedRoute(cityId: string, startId: string, selectedIds: string[], updatedAt: number): SavedRoute | null {
  if (!cityId || !startId) {
    return null
  }
  const cleaned: string[] = []
  for (const item of selectedIds) {
    if (typeof item !== 'string' || !item || item === startId || cleaned.indexOf(item) >= 0) {
      continue
    }
    cleaned.push(item)
    if (cleaned.length >= SAVED_ROUTE_MAX_STOPS) {
      break
    }
  }
  if (cleaned.length === 0) {
    return null
  }
  return {
    cityId,
    startId,
    selectedIds: cleaned,
    updatedAt: typeof updatedAt === 'number' && Number.isFinite(updatedAt) ? updatedAt : 0,
  }
}

/**
 * 结合真实城市地点校验已保存路线：
 * - 城市 id 必须一致；
 * - 起点与所有勾选地点都必须属于该城市当前可用（有坐标）的地点；
 * - 不在可用地点里的勾选会被过滤，起点不合法或过滤后无勾选返回 null。
 * @param raw 原始保存值（可来自本地存储）
 * @param cityId 当前要恢复的城市 id
 * @param allowedSpotIds 该城市可用地点 id 列表（路线页 getValidCitySpots 的结果）
 * @returns 可安全用于路线页的保存路线；不合法返回 null
 */
export function sanitizeSavedRoute(raw: unknown, cityId: string, allowedSpotIds: string[]): SavedRoute | null {
  const parsed = parseSavedRoute(raw)
  if (!parsed || parsed.cityId !== cityId) {
    return null
  }
  const allowed: Record<string, boolean> = {}
  for (const id of allowedSpotIds) {
    allowed[id] = true
  }
  if (!allowed[parsed.startId]) {
    return null
  }
  const selectedIds = parsed.selectedIds.filter(id => !!allowed[id] && id !== parsed.startId)
  if (selectedIds.length === 0) {
    return null
  }
  return { cityId: parsed.cityId, startId: parsed.startId, selectedIds, updatedAt: parsed.updatedAt }
}
