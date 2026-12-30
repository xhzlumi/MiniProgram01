import {
  CalendarCell,
  CheckinItemVM,
  CheckinRecord,
  Checkins,
  MonthCalendar,
  Spot,
  SpotCardVM,
  SpotFilter,
  SpotQuery,
  WalkStats,
} from '../types/citywalk'
import {
  formatClock,
  formatDateTime,
  formatMonthTitle,
  mondayFirstWeekday,
  pad2,
  shiftDateKey,
  toDateKey,
} from './date'

/** 按数据中首次出现的顺序去重城市 */
export function getCityList(spots: Spot[]): string[] {
  const cities: string[] = []
  for (const spot of spots) {
    if (cities.indexOf(spot.city) === -1) {
      cities.push(spot.city)
    }
  }
  return cities
}

/** 判断某地点是否有至少一条有效打卡记录 */
export function hasVisited(checkins: Checkins, spotId: string): boolean {
  return (checkins[spotId] || []).length > 0
}

/** 至少有一条有效打卡记录的地点 id 集合（只包含 spots 中仍存在的地点） */
export function getVisitedSpotIds(checkins: Checkins, spots: Spot[]): Set<string> {
  const ids = new Set<string>()
  for (const spot of spots) {
    if (hasVisited(checkins, spot.id)) {
      ids.add(spot.id)
    }
  }
  return ids
}

/** 所有有效打卡的本地日期集合（用于日历高亮与连续天数） */
export function getCheckinDateSet(checkins: Checkins, spots: Spot[]): Set<string> {
  const dates = new Set<string>()
  for (const spot of spots) {
    for (const record of checkins[spot.id] || []) {
      dates.add(record.date)
    }
  }
  return dates
}

/**
 * 当前连续天数：
 * 今天有打卡 -> 从今天往前数；今天没打但昨天打了 -> 从昨天往前数；否则 0。
 */
export function getCurrentStreak(dateSet: Set<string>, todayKey: string): number {
  const todayHas = dateSet.has(todayKey)
  const yesterdayHas = dateSet.has(shiftDateKey(todayKey, -1))
  let cursor = todayHas ? todayKey : (yesterdayHas ? shiftDateKey(todayKey, -1) : '')
  if (!cursor) {
    return 0
  }
  let count = 0
  while (cursor && dateSet.has(cursor)) {
    count += 1
    cursor = shiftDateKey(cursor, -1)
  }
  return count
}

/**
 * 计算首页 / 我的页统计：已打卡地点、走过城市、连续天数、收藏数、总打卡次数与点亮百分比。
 * @param checkins 本地打卡记录
 * @param favoriteIds 本地收藏 id 数组（无效 id 会被忽略）
 * @param spots 统计范围内的地点（全国数据时传全部 spots）
 * @param today 计算连续天数用的“今天”，默认当前时间
 * @param provinceTotal 统计范围内的省级行政区总数（如全国 34）；不传或 <= 0 时按 spots 中出现过的省份去重
 * @returns 可直接 setData 的统计对象；spots 为空时各项为 0
 */
export function getWalkStats(
  checkins: Checkins,
  favoriteIds: string[],
  spots: Spot[],
  today: Date = new Date(),
  provinceTotal: number = 0,
): WalkStats {
  const validIds = new Set<string>(spots.map(spot => spot.id))
  const visitedIds = getVisitedSpotIds(checkins, spots)
  const visitedCities = new Set<string>()
  const allCities = new Set<string>()
  const visitedProvinces = new Set<string>()
  const allProvinces = new Set<string>()
  for (const spot of spots) {
    allCities.add(spot.city)
    if (spot.provinceId) {
      allProvinces.add(spot.provinceId)
    }
    if (visitedIds.has(spot.id)) {
      visitedCities.add(spot.city)
      if (spot.provinceId) {
        visitedProvinces.add(spot.provinceId)
      }
    }
  }
  const favoriteSet = new Set<string>()
  for (const id of favoriteIds) {
    if (validIds.has(id)) {
      favoriteSet.add(id)
    }
  }
  let totalCheckinCount = 0
  for (const spot of spots) {
    totalCheckinCount += (checkins[spot.id] || []).length
  }
  const totalSpotCount = spots.length
  const visitedSpotCount = visitedIds.size
  const dateSet = getCheckinDateSet(checkins, spots)
  return {
    visitedSpotCount,
    totalSpotCount,
    visitedCityCount: visitedCities.size,
    totalCityCount: allCities.size,
    visitedProvinceCount: visitedProvinces.size,
    totalProvinceCount: provinceTotal > 0 ? provinceTotal : allProvinces.size,
    currentStreak: getCurrentStreak(dateSet, toDateKey(today)),
    favoriteCount: favoriteSet.size,
    totalCheckinCount,
    totalSpotPercent: totalSpotCount === 0 ? 0 : Math.round((visitedSpotCount / totalSpotCount) * 100),
  }
}

/** 按筛选条件生成卡片视图模型，保留 spots 的顺序 */
export function buildSpotCards(
  spots: Spot[],
  checkins: Checkins,
  favoriteIds: string[],
  filter: SpotFilter,
): SpotCardVM[] {
  const visited = getVisitedSpotIds(checkins, spots)
  const favoriteSet = new Set<string>(favoriteIds)
  const cards: SpotCardVM[] = []
  for (const spot of spots) {
    const checked = visited.has(spot.id)
    if (filter === 'visited' && !checked) {
      continue
    }
    if (filter === 'unvisited' && checked) {
      continue
    }
    cards.push({
      id: spot.id,
      name: spot.name,
      city: spot.city,
      district: spot.district,
      category: spot.category,
      cover: spot.cover,
      summary: spot.summary,
      checked,
      favorite: favoriteSet.has(spot.id),
      delay: cards.length * 45,
    })
  }
  return cards
}

/**
 * 按条件筛选地点（成员 B · R7），供地区页、搜索与列表筛选复用。
 * 各条件之间是“并且”关系；未传或为空的字段不生效；不修改入参。
 * @param spots 待筛选地点（传子集时只在该子集内筛选）
 * @param query 筛选条件：provinceId / cityId / category / keyword / onlyHot
 * @returns 满足条件的新数组，保持入参顺序；没有结果时返回空数组
 */
export function filterSpots(spots: Spot[], query: SpotQuery = {}): Spot[] {
  const provinceId = (query.provinceId || '').trim()
  const cityId = (query.cityId || '').trim()
  const category = (query.category || '').trim()
  const keyword = (query.keyword || '').trim().toLowerCase()
  const onlyHot = query.onlyHot === true
  return spots.filter(spot => {
    if (provinceId && spot.provinceId !== provinceId) {
      return false
    }
    if (cityId && spot.cityId !== cityId) {
      return false
    }
    if (category && spot.category !== category) {
      return false
    }
    if (onlyHot && spot.hot !== true) {
      return false
    }
    if (keyword) {
      const haystack = `${spot.name} ${spot.city} ${spot.district} ${spot.category} ${spot.summary} ${spot.address}`.toLowerCase()
      if (haystack.indexOf(keyword) === -1) {
        return false
      }
    }
    return true
  })
}

/** 首页推荐的可选策略（不传 options 时保持 v1 原有排序） */
export interface RecommendOptions {
  /**
   * 是否让推荐尽量来自不同城市：
   * 先按推荐顺序每城取 1 个，不足 limit 时再按原顺序补足；默认 false。
   */
  diversifyCity?: boolean
}

/**
 * 首页推荐：featured 且未打卡 -> 其他未打卡 -> 已打卡补足。
 * @param spots 候选地点（全国数据时传入全部 spots）
 * @param checkins 本地打卡记录
 * @param limit 最多返回数量，默认 3
 * @param options 可选策略；diversifyCity 为 true 时优先覆盖不同城市（首页用于适配全国数据）
 * @returns 推荐地点数组，长度不超过 limit；limit <= 0 或 spots 为空时返回空数组
 */
export function pickRecommended(
  spots: Spot[],
  checkins: Checkins,
  limit: number = 3,
  options: RecommendOptions = {},
): Spot[] {
  if (limit <= 0) {
    return []
  }
  const visited = getVisitedSpotIds(checkins, spots)
  const featuredUnvisited: Spot[] = []
  const otherUnvisited: Spot[] = []
  const checked: Spot[] = []
  for (const spot of spots) {
    if (visited.has(spot.id)) {
      checked.push(spot)
    } else if (spot.featured) {
      featuredUnvisited.push(spot)
    } else {
      otherUnvisited.push(spot)
    }
  }
  const ranked = featuredUnvisited.concat(otherUnvisited, checked)
  if (!options.diversifyCity) {
    return ranked.slice(0, limit)
  }
  // 第一轮：按推荐顺序每城先取 1 个，让首页 3 张卡片尽量覆盖不同城市
  const picked: Spot[] = []
  const pickedIds = new Set<string>()
  const seenCities = new Set<string>()
  for (const spot of ranked) {
    const cityKey = spot.cityId || spot.city
    if (seenCities.has(cityKey)) {
      continue
    }
    seenCities.add(cityKey)
    picked.push(spot)
    pickedIds.add(spot.id)
    if (picked.length >= limit) {
      return picked
    }
  }
  // 第二轮：城市数不足 limit 时，按原顺序补足未选过的地点
  for (const spot of ranked) {
    if (picked.length >= limit) {
      break
    }
    if (pickedIds.has(spot.id)) {
      continue
    }
    picked.push(spot)
  }
  return picked
}

/**
 * 首页推荐 2.0（F2 · “继续漫步”）：
 * 优先级为“上次浏览城市未打卡 → 收藏且未打卡 → 热门未打卡 → 其他未打卡 → 已打卡补足”；
 * 上次城市内按“收藏 > featured > hot > 其他”取 1 个；热门阶段先保证每城 1 个，再按原顺序补足。
 * 不修改入参，同一地点不会重复推荐。
 * @param spots 全部候选地点
 * @param checkins 本地打卡记录
 * @param favoriteIds 本地收藏 id 数组（无效 id 不影响结果）
 * @param limit 最多返回数量，默认 3；<= 0 时返回空数组
 * @param preferredCityId 上次浏览的城市 id；为空时跳过“上次城市优先”
 * @returns 推荐地点数组（长度不超过 limit）；没有候选时返回空数组
 */
export function pickContinueRecommendations(
  spots: Spot[],
  checkins: Checkins,
  favoriteIds: string[],
  limit: number = 3,
  preferredCityId: string = '',
): Spot[] {
  if (limit <= 0) {
    return []
  }
  const visited = getVisitedSpotIds(checkins, spots)
  const favoriteSet = new Set<string>(favoriteIds)
  const preferred = (preferredCityId || '').trim()
  const unvisited = spots.filter(spot => !visited.has(spot.id))
  const checked = spots.filter(spot => visited.has(spot.id))
  const localUnvisited = preferred ? unvisited.filter(spot => spot.cityId === preferred) : []
  const picked: Spot[] = []
  const pickedIds = new Set<string>()
  // 尝试加入一个地点：已选过或超出 limit 时忽略
  const add = (spot: Spot): void => {
    if (picked.length < limit && !pickedIds.has(spot.id)) {
      picked.push(spot)
      pickedIds.add(spot.id)
    }
  }
  // 1. 上次浏览城市：优先收藏 -> featured -> hot -> 其他（保持原顺序）
  const localFavorite = localUnvisited.filter(spot => favoriteSet.has(spot.id))
  const localFeatured = localUnvisited.filter(spot => !favoriteSet.has(spot.id) && spot.featured === true)
  const localHot = localUnvisited.filter(spot => !favoriteSet.has(spot.id) && spot.featured !== true && spot.hot === true)
  const localOther = localUnvisited.filter(spot => !favoriteSet.has(spot.id) && spot.featured !== true && spot.hot !== true)
  if (localFavorite.length > 0) {
    add(localFavorite[0])
  } else if (localFeatured.length > 0) {
    add(localFeatured[0])
  } else if (localHot.length > 0) {
    add(localHot[0])
  } else if (localOther.length > 0) {
    add(localOther[0])
  }
  if (picked.length >= limit) {
    return picked
  }
  // 2. 收藏且未打卡（任意城市，保持原顺序）
  for (const spot of unvisited) {
    if (favoriteSet.has(spot.id)) {
      add(spot)
    }
    if (picked.length >= limit) {
      return picked
    }
  }
  // 3. 热门未打卡：先每城取 1 个（跳过已覆盖城市），再按原顺序补足
  const hotUnvisited = unvisited.filter(spot => spot.hot === true && !pickedIds.has(spot.id))
  const seenCities = new Set<string>()
  for (const spot of picked) {
    seenCities.add(spot.cityId || spot.city)
  }
  for (const spot of hotUnvisited) {
    const cityKey = spot.cityId || spot.city
    if (seenCities.has(cityKey)) {
      continue
    }
    add(spot)
    seenCities.add(cityKey)
    if (picked.length >= limit) {
      return picked
    }
  }
  for (const spot of hotUnvisited) {
    add(spot)
    if (picked.length >= limit) {
      return picked
    }
  }
  // 4. 其他未打卡（保持原顺序补足）
  for (const spot of unvisited) {
    add(spot)
    if (picked.length >= limit) {
      return picked
    }
  }
  // 5. 已打卡补足（保持原顺序）
  for (const spot of checked) {
    add(spot)
    if (picked.length >= limit) {
      return picked
    }
  }
  return picked
}

/** 把一条打卡记录转成时间线视图模型（日期、时间、日/月文本；F5 起附带手账备注与心情，旧记录为空字符串） */
function toItem(spot: Spot, record: CheckinRecord): CheckinItemVM {
  const date = new Date(record.ts)
  return {
    spotId: spot.id,
    spotName: spot.name,
    city: spot.city,
    category: spot.category,
    date: record.date,
    timeText: formatClock(record.ts),
    dateTimeText: formatDateTime(record.ts),
    dayText: pad2(date.getDate()),
    monthText: `${pad2(date.getMonth() + 1)}月`,
    ts: record.ts,
    note: record.note || '',
    mood: record.mood || '',
  }
}

/** 汇总所有地点的打卡记录为视图模型（保持 spots 与记录原顺序） */
function collectItems(checkins: Checkins, spots: Spot[]): CheckinItemVM[] {
  const items: CheckinItemVM[] = []
  for (const spot of spots) {
    for (const record of checkins[spot.id] || []) {
      items.push(toItem(spot, record))
    }
  }
  return items
}

/** 某个地点的到访记录（新 -> 旧） */
export function buildSpotHistory(spot: Spot, checkins: Checkins): CheckinItemVM[] {
  const records = (checkins[spot.id] || []).slice().sort((a, b) => b.ts - a.ts)
  return records.map(record => toItem(spot, record))
}

/** 最近 limit 条有效记录（新 -> 旧） */
export function buildRecentRecords(checkins: Checkins, spots: Spot[], limit: number = 5): CheckinItemVM[] {
  return collectItems(checkins, spots)
    .sort((a, b) => b.ts - a.ts)
    .slice(0, limit)
}

/** 某一天的有效打卡明细（时间升序） */
export function buildDayRecords(checkins: Checkins, spots: Spot[], dateKey: string): CheckinItemVM[] {
  return collectItems(checkins, spots)
    .filter(item => item.date === dateKey)
    .sort((a, b) => a.ts - b.ts)
}

/** 生成当前月的日历格与标题；周一开头 */
export function buildMonthCalendar(
  year: number,
  month: number,
  dateSet: Set<string>,
  todayKey: string,
  selectedDate: string,
): MonthCalendar {
  const firstDay = new Date(year, month - 1, 1)
  const offset = mondayFirstWeekday(firstDay)
  const daysInMonth = new Date(year, month, 0).getDate()
  const cells: CalendarCell[] = []
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${year}-${pad2(month)}-${pad2(day)}`
    cells.push({
      dateKey,
      day,
      checked: dateSet.has(dateKey),
      isToday: dateKey === todayKey,
      isSelected: dateKey === selectedDate,
    })
  }
  return { offset, title: formatMonthTitle(year, month), cells }
}
