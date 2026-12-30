/** 城市漫步 · 打卡地图 —— 公共类型 */

export interface Spot {
  id: string
  name: string
  city: string
  district: string
  category: string
  address: string
  latitude: number
  longitude: number
  cover: string
  summary: string
  description: string
  tips: string[]
  featured?: boolean
  order?: number
}

/** 一次打卡：本地自然日 + 毫秒时间戳 */
export interface CheckinRecord {
  /** 本地时区 YYYY-MM-DD */
  date: string
  /** 13 位毫秒时间戳 */
  ts: number
}

/** 地点 id -> 打卡记录数组（同一地点不同日期多条） */
export type Checkins = Record<string, CheckinRecord[]>

/** 收藏只保存地点 id */
export type Favorites = string[]

/** 地点列表筛选状态 */
export type SpotFilter = 'all' | 'unvisited' | 'visited'

/** 地点卡片视图模型（可直接 setData） */
export interface SpotCardVM {
  id: string
  name: string
  city: string
  district: string
  category: string
  cover: string
  summary: string
  checked: boolean
  favorite: boolean
  /** 入场动画延迟（毫秒） */
  delay: number
}

/** 首页 / 我的页使用的统计口径 */
export interface WalkStats {
  visitedSpotCount: number
  totalSpotCount: number
  visitedCityCount: number
  totalCityCount: number
  currentStreak: number
  favoriteCount: number
  totalCheckinCount: number
  /** 0–100 整数，用于进度条 */
  totalSpotPercent: number
}

/** 月历单元格（只包含当前月日期） */
export interface CalendarCell {
  dateKey: string
  day: number
  checked: boolean
  isToday: boolean
  isSelected: boolean
}

/** buildMonthCalendar 的返回值 */
export interface MonthCalendar {
  /** 当前月 1 号前要留空的格数（周一开头，0–6） */
  offset: number
  title: string
  cells: CalendarCell[]
}

/** 最近打卡 / 日历明细 / 地点到访历史的展示模型 */
export interface CheckinItemVM {
  spotId: string
  spotName: string
  city: string
  category: string
  /** YYYY-MM-DD */
  date: string
  timeText: string
  dateTimeText: string
  dayText: string
  monthText: string
  ts: number
}

/** 地图坐标点 */
export interface MapPoint {
  latitude: number
  longitude: number
}

/** 地图 marker 上的气泡（原生 callout） */
export interface WalkMarkerCallout {
  content: string
  color?: string
  fontSize?: number
  borderRadius?: number
  bgColor?: string
  padding?: number
  display?: 'ALWAYS' | 'BYCLICK'
  textAlign?: 'left' | 'center' | 'right'
  anchorX?: number
  anchorY?: number
}

/** 原生 map 组件的 Marker 对象 */
export interface WalkMarker {
  id: number
  latitude: number
  longitude: number
  iconPath: string
  width: number
  height: number
  zIndex?: number
  callout?: WalkMarkerCallout
}
