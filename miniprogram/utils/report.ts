import {
  Checkins,
  ReportCityShare,
  ReportHeatCell,
  ReportHeatDay,
  ReportMonthHeat,
  ReportPeriod,
  ReportYearMonth,
  Spot,
  WalkReport,
} from '../types/citywalk'
import { mondayFirstWeekday, pad2, toDateKey } from './date'
import { getCityById, getProvinceById } from './regions'

/** 城市分布聚合用的内部桶 */
interface CityBucket {
  cityId: string
  cityName: string
  provinceName: string
  /** 该城市在 spots 中首次出现的顺序，用于并列时的稳定排序 */
  order: number
  count: number
  spotIds: Record<string, boolean>
}

/**
 * 把单日打卡次数转成热力等级（F7）：0 次为 0；1–4 次对应 1–4；超过 4 次也记 4。
 * @param count 当天打卡次数
 * @returns 0–4 的热力等级
 */
function heatLevel(count: number): number {
  if (!count || count <= 0) {
    return 0
  }
  return Math.min(4, count)
}

/**
 * 某年某月的天数（本地日期语义，自动处理闰年）。
 * @param year 年份（如 2026）
 * @param month 月份（1–12）
 * @returns 当月天数（28–31）
 */
function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

/**
 * 生成热力图的一天（F7）。
 * @param dateKey YYYY-MM-DD
 * @param day 当月第几天
 * @param count 当天打卡次数
 * @param todayKey 今天（用于标记 isToday）
 * @returns 热力图日期项
 */
function buildHeatDay(dateKey: string, day: number, count: number, todayKey: string): ReportHeatDay {
  return {
    date: dateKey,
    day,
    count,
    level: heatLevel(count),
    isToday: dateKey === todayKey,
  }
}

/**
 * 生成某月的月历热力图（F7）：周一开头，1 号前补空白格，之后是当月每一天。
 * @param year 年份
 * @param month 月份（1–12）
 * @param dayCounts 日期 -> 当天打卡次数
 * @param todayKey 今天（YYYY-MM-DD）
 * @returns 月度热力图
 */
function buildMonthHeat(year: number, month: number, dayCounts: Record<string, number>, todayKey: string): ReportMonthHeat {
  const offset = mondayFirstWeekday(new Date(year, month - 1, 1))
  const cells: ReportHeatCell[] = []
  for (let i = 0; i < offset; i += 1) {
    cells.push({ key: `blank-${i}`, blank: true, day: 0, count: 0, level: 0, isToday: false })
  }
  const lastDay = daysInMonth(year, month)
  for (let day = 1; day <= lastDay; day += 1) {
    const dateKey = `${year}-${pad2(month)}-${pad2(day)}`
    const count = dayCounts[dateKey] || 0
    const item = buildHeatDay(dateKey, day, count, todayKey)
    cells.push({ key: item.date, blank: false, day: item.day, count: item.count, level: item.level, isToday: item.isToday })
  }
  return { label: `${year}.${pad2(month)}`, offset, cells }
}

/**
 * 生成某年的年度热力图（F7）：12 个月份行，每行包含当月 1 日至最后一日（2 月按闰年取 28/29 天）。
 * @param year 年份
 * @param dayCounts 日期 -> 当天打卡次数
 * @param todayKey 今天（YYYY-MM-DD）
 * @returns 12 个月份行
 */
function buildYearMonths(year: number, dayCounts: Record<string, number>, todayKey: string): ReportYearMonth[] {
  const months: ReportYearMonth[] = []
  for (let month = 1; month <= 12; month += 1) {
    const lastDay = daysInMonth(year, month)
    const days: ReportHeatDay[] = []
    let count = 0
    for (let day = 1; day <= lastDay; day += 1) {
      const dateKey = `${year}-${pad2(month)}-${pad2(day)}`
      const dayCount = dayCounts[dateKey] || 0
      count += dayCount
      days.push(buildHeatDay(dateKey, day, dayCount, todayKey))
    }
    months.push({ month, label: `${month}月`, days, count })
  }
  return months
}

/**
 * 生成漫步报告（F7）：按“本月/今年”汇总打卡次数、地点数、城市数、省份数、活跃天数与单日最多，
 * 并生成月历热力图或年度热力图、城市分布。所有数据由本地打卡记录实时推导，不写存储、不修改入参。
 * - 只统计存在于 spots 的地点；打卡记录中不存在的 spotId 被忽略；
 * - 区间按本地日期的 date 字段前缀判断（月：YYYY-MM；年：YYYY-）；
 * - 城市/省份名称取自地区数据，缺失时回退为地点自身城市短名或空字符串；
 * - 城市分布按打卡次数降序、地点数降序、在 spots 中首次出现顺序升序排列；
 *   percent 为占区间总打卡次数的四舍五入百分比，barPercent 以首位城市为 100、非首位最少 8。
 * @param checkins 打卡记录
 * @param spots 全部地点
 * @param period 报告周期：month 本月（默认）/ year 今年
 * @param now 当前时间，默认 new Date()（测试可传入固定日期）
 * @returns 报告视图模型；区间内没有打卡时 hasCheckins 为 false
 */
export function buildWalkReport(
  checkins: Checkins,
  spots: Spot[],
  period: ReportPeriod = 'month',
  now: Date = new Date()
): WalkReport {
  const safeCheckins = checkins && typeof checkins === 'object' ? checkins : {}
  const sourceSpots = Array.isArray(spots) ? spots : []
  const safePeriod: ReportPeriod = period === 'year' ? 'year' : 'month'
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const todayKey = toDateKey(now)
  const prefix = safePeriod === 'year' ? `${year}-` : `${year}-${pad2(month)}`

  const dayCounts: Record<string, number> = {}
  const spotSeen: Record<string, boolean> = {}
  const provinceSeen: Record<string, boolean> = {}
  const cityBuckets: Record<string, CityBucket> = {}
  const cityKeys: string[] = []
  let checkinCount = 0
  let spotCount = 0

  sourceSpots.forEach((spot, index) => {
    if (!spot || typeof spot.id !== 'string') {
      return
    }
    const records = safeCheckins[spot.id]
    if (!Array.isArray(records)) {
      return
    }
    for (const record of records) {
      if (!record || typeof record.date !== 'string' || record.date.indexOf(prefix) !== 0) {
        continue
      }
      checkinCount += 1
      dayCounts[record.date] = (dayCounts[record.date] || 0) + 1
      if (!spotSeen[spot.id]) {
        spotSeen[spot.id] = true
        spotCount += 1
      }
      const city = spot.cityId ? getCityById(spot.cityId) : undefined
      const province = city ? getProvinceById(city.provinceId) : undefined
      const provinceKey = spot.provinceId || (city ? city.provinceId : '') || `city:${spot.city}`
      provinceSeen[provinceKey] = true
      const key = spot.cityId || `city:${spot.city}`
      if (!cityBuckets[key]) {
        cityBuckets[key] = {
          cityId: key,
          cityName: city ? city.name : spot.city,
          provinceName: province ? province.shortName : '',
          order: index,
          count: 0,
          spotIds: {},
        }
        cityKeys.push(key)
      }
      cityBuckets[key].count += 1
      cityBuckets[key].spotIds[spot.id] = true
    }
  })

  const buckets = cityKeys.map(key => cityBuckets[key]).sort((a, b) => {
    if (b.count !== a.count) {
      return b.count - a.count
    }
    const aSpots = Object.keys(a.spotIds).length
    const bSpots = Object.keys(b.spotIds).length
    if (bSpots !== aSpots) {
      return bSpots - aSpots
    }
    return a.order - b.order
  })
  const topCityCount = buckets.length > 0 ? buckets[0].count : 0
  const cities: ReportCityShare[] = buckets.map(bucket => ({
    cityId: bucket.cityId,
    cityName: bucket.cityName,
    provinceName: bucket.provinceName,
    spotCount: Object.keys(bucket.spotIds).length,
    checkinCount: bucket.count,
    percent: checkinCount > 0 ? Math.round((bucket.count / checkinCount) * 100) : 0,
    barPercent: topCityCount > 0 ? Math.max(8, Math.round((bucket.count / topCityCount) * 100)) : 0,
  }))

  const activeDates = Object.keys(dayCounts)
  let maxDailyCount = 0
  for (const dateKey of activeDates) {
    if (dayCounts[dateKey] > maxDailyCount) {
      maxDailyCount = dayCounts[dateKey]
    }
  }

  let title = ''
  let rangeText = ''
  let monthHeat: ReportMonthHeat | null = null
  let yearMonths: ReportYearMonth[] = []
  if (safePeriod === 'month') {
    const lastDay = daysInMonth(year, month)
    title = `${year}年${month}月`
    rangeText = `${month}月1日 – ${month}月${lastDay}日`
    monthHeat = buildMonthHeat(year, month, dayCounts, todayKey)
  } else {
    title = `${year}年`
    rangeText = '1月1日 – 12月31日'
    yearMonths = buildYearMonths(year, dayCounts, todayKey)
  }

  return {
    period: safePeriod,
    title,
    rangeText,
    checkinCount,
    spotCount,
    cityCount: cities.length,
    provinceCount: Object.keys(provinceSeen).length,
    activeDayCount: activeDates.length,
    maxDailyCount,
    monthHeat,
    yearMonths,
    cities,
    hasCheckins: checkinCount > 0,
  }
}
