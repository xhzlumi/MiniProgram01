import {
  CalendarCell,
  CheckinItemVM,
  CheckinRecord,
  Checkins,
  MonthCalendar,
  Spot,
  SpotCardVM,
  SpotFilter,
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

export function getWalkStats(
  checkins: Checkins,
  favoriteIds: string[],
  spots: Spot[],
  today: Date = new Date(),
): WalkStats {
  const validIds = new Set<string>(spots.map(spot => spot.id))
  const visitedIds = getVisitedSpotIds(checkins, spots)
  const visitedCities = new Set<string>()
  const allCities = new Set<string>()
  for (const spot of spots) {
    allCities.add(spot.city)
    if (visitedIds.has(spot.id)) {
      visitedCities.add(spot.city)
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

/** 首页推荐：featured 且未打卡 -> 其他未打卡 -> 已打卡补足 */
export function pickRecommended(spots: Spot[], checkins: Checkins, limit: number = 3): Spot[] {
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
  return featuredUnvisited.concat(otherUnvisited, checked).slice(0, limit)
}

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
  }
}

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
