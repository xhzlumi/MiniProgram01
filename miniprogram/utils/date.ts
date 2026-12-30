/** 本地日期/时间工具：不依赖第三方库，避免 UTC 造成的跨日误差 */

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`
}

/** 本地时区 YYYY-MM-DD（不要用 toISOString 的 UTC 日期） */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/** 把 YYYY-MM-DD 解析成本地零点；非法日期返回 null */
export function parseDateKey(dateKey: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return null
  }
  const parts = dateKey.split('-')
  const year = Number(parts[0])
  const month = Number(parts[1])
  const day = Number(parts[2])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return date
}

/** 在本地日期语义下平移 n 天（跨月、跨年、闰年交给 Date 处理） */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const date = parseDateKey(dateKey)
  if (!date) {
    return dateKey
  }
  date.setDate(date.getDate() + deltaDays)
  return toDateKey(date)
}

/** 周一 = 0 … 周日 = 6 */
export function mondayFirstWeekday(date: Date): number {
  return (date.getDay() + 6) % 7
}

/** 毫秒时间戳 -> HH:mm（本地时间） */
export function formatClock(ts: number): string {
  const date = new Date(ts)
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

/** 毫秒时间戳 -> MM-DD HH:mm（本地时间） */
export function formatDateTime(ts: number): string {
  const date = new Date(ts)
  return `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

/** 月历标题，如 2026.12 */
export function formatMonthTitle(year: number, month: number): string {
  return `${year}.${pad2(month)}`
}

/** 日期展示，如 12月30日 */
export function formatDayLabel(dateKey: string): string {
  const date = parseDateKey(dateKey)
  if (!date) {
    return dateKey
  }
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

/** 印章上的日期，如 2026.12.30 */
export function formatStampDate(date: Date): string {
  return `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())}`
}
