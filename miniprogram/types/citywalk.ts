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
  /** 所属省级行政区 id（对应 Province.id）；R4 迁移旧数据时补齐，阶段一先保持可选以兼容旧 12 个地点 */
  provinceId?: string
  /** 所属城市 id（对应 City.id）；R4 迁移旧数据时补齐，阶段一先保持可选以兼容旧 12 个地点 */
  cityId?: string
  /** 是否热门地点（供热门筛选与推荐使用） */
  hot?: boolean
}

/**
 * 打卡手账心情（成员 B · F5）：保存在打卡记录的 mood 字段中；
 * 只允许下列固定取值，旧记录没有该字段时按“未记录心情”处理。
 */
export type CheckinMood = '平静' | '开心' | '期待' | '怀念' | '满足'

/** 一次打卡：本地自然日 + 毫秒时间戳；F5 起可选附带手账备注与心情（旧数据兼容） */
export interface CheckinRecord {
  /** 本地时区 YYYY-MM-DD */
  date: string
  /** 13 位毫秒时间戳 */
  ts: number
  /** 手账备注（可选，最多 80 字；旧记录没有该字段） */
  note?: string
  /** 手账心情（可选，取值见 CheckinMood；旧记录没有该字段） */
  mood?: CheckinMood
}

/** 地点 id -> 打卡记录数组（同一地点不同日期多条） */
export type Checkins = Record<string, CheckinRecord[]>

/** 收藏只保存地点 id */
export type Favorites = string[]

/** 地点列表筛选状态 */
export type SpotFilter = 'all' | 'unvisited' | 'visited'

/**
 * 地点筛选条件（成员 B · R7）：所有字段可选，未传或为空表示不限制该项。
 * 由 utils/stats.ts 的 filterSpots 消费，供地区页、搜索与列表筛选复用。
 */
export interface SpotQuery {
  /** 省级行政区 id（对应 Spot.provinceId） */
  provinceId?: string
  /** 城市 id（对应 Spot.cityId） */
  cityId?: string
  /** 地点分类（对应 Spot.category，精确匹配） */
  category?: string
  /** 关键字：匹配名称、城市、区县、分类、简介与地址（忽略大小写） */
  keyword?: string
  /** 为 true 时只保留 hot 为 true 的地点 */
  onlyHot?: boolean
}

/** 上次选择的省/市（成员 B · R13，仅保存在本机） */
export interface LastRegion {
  /** 省级行政区 id，对应 Province.id */
  provinceId: string
  /** 城市 id，对应 City.id */
  cityId: string
}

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
  /** 至少打卡过一个地点的省级行政区数（按 Spot.provinceId 去重） */
  visitedProvinceCount: number
  /** 统计范围内的省级行政区总数（调用方可传全国 34；未传时按 spots 中出现过的省份去重） */
  totalProvinceCount: number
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
  /** 手账备注（没有记录时为空字符串，便于 WXML 直接判断） */
  note: string
  /** 手账心情（没有记录时为空字符串） */
  mood: string
}

/* -------------------- 想去清单与半日路线（成员 B · F6） -------------------- */

/**
 * 想去清单排序方式：
 * - recent：最近收藏的城市与地点在前（默认，体现“新加进来的”优先）；
 * - city：按城市与地点在 spots 数据中的出现顺序稳定排列。
 */
export type WishlistSort = 'recent' | 'city'

/** 想去清单中的单个收藏地点视图模型 */
export interface WishlistSpotVM {
  id: string
  name: string
  city: string
  district: string
  category: string
  cover: string
  summary: string
  /** 收藏序号：1 表示最近收藏，数字越大收藏越早（与当前排序方式无关） */
  favOrder: number
  /** 是否已经打过卡 */
  checked: boolean
}

/** 半日路线的一站 */
export interface HalfDayStopVM {
  /** 第几站（从 1 开始） */
  order: number
  spotId: string
  name: string
  category: string
  /** 距上一站的直线距离（公里，保留 1 位小数，最小 0.1；首站为 0） */
  distanceFromPrevKm: number
  /** 距离文案：首站“起点”，其余“距上一站约 X km” */
  distanceText: string
}

/** 由同一座城市的收藏就近串联出的半日路线（不落库，每次由收藏实时推导） */
export interface HalfDayRoute {
  cityId: string
  cityName: string
  /** 站数（2–3 站） */
  stopCount: number
  stops: HalfDayStopVM[]
  /** 各段直线距离之和（公里，保留 1 位小数） */
  totalDistanceKm: number
  /** 规划口径说明（如“按直线距离就近串联，最多 3 站，仅供半日规划参考”） */
  hint: string
}

/** 按城市分组后的想去清单 */
export interface WishlistGroup {
  /** 城市 id；没有 cityId 的旧数据回退为 `city:${城市短名}` */
  cityId: string
  cityName: string
  /** 省级行政区简称；查不到时为空字符串 */
  provinceName: string
  count: number
  checkedCount: number
  spots: WishlistSpotVM[]
  /** 同城收藏 ≥2 时给出半日路线，否则为 null */
  route: HalfDayRoute | null
}

/** 想去清单汇总（用于页头统计） */
export interface WishlistSummary {
  totalCount: number
  cityCount: number
  checkedCount: number
}

/* -------------------- 漫步报告与热力图（成员 B · F7） -------------------- */

/** 报告周期：month = 本月；year = 今年 */
export type ReportPeriod = 'month' | 'year'

/** 热力图的一天（月历格与年度行共用） */
export interface ReportHeatDay {
  /** YYYY-MM-DD */
  date: string
  /** 当月第几天（1–31） */
  day: number
  /** 当天打卡次数（只统计区间内有效地点的记录） */
  count: number
  /** 热力等级：0 无打卡；1–4 为当天打卡次数（≥4 记 4） */
  level: number
  /** 是否为今天（本地日期） */
  isToday: boolean
}

/** 月历热力图的一个格子（含每月 1 号前的空白占位） */
export interface ReportHeatCell {
  /** 单元格唯一 key：日期或 blank-序号 */
  key: string
  /** 是否为月初空白占位（不渲染日期） */
  blank: boolean
  day: number
  count: number
  level: number
  isToday: boolean
}

/** 月度热力图（周一开头，按周排列） */
export interface ReportMonthHeat {
  /** 如 2026.12 */
  label: string
  /** 1 号前的空白格数（0–6） */
  offset: number
  /** 空白占位 + 当月每一天 */
  cells: ReportHeatCell[]
}

/** 年度热力图的一个月份行（1 日至当月最后一日） */
export interface ReportYearMonth {
  month: number
  /** 如 12月 */
  label: string
  days: ReportHeatDay[]
  /** 该月区间内打卡次数 */
  count: number
}

/** 城市分布的一项 */
export interface ReportCityShare {
  cityId: string
  cityName: string
  provinceName: string
  /** 区间内去过的不同地点数 */
  spotCount: number
  /** 区间内打卡次数 */
  checkinCount: number
  /** 占区间总打卡次数的百分比（0–100 整数） */
  percent: number
  /** 条形宽度百分比：以打卡次数最多的城市为 100，其余城市最少 8 */
  barPercent: number
}

/** 漫步报告视图模型（F7：月度/年度报告，全部由本地打卡记录实时推导） */
export interface WalkReport {
  period: ReportPeriod
  /** 区间标题，如 2026年12月 / 2026年 */
  title: string
  /** 区间说明，如 12月1日 – 12月31日 / 1月1日 – 12月31日 */
  rangeText: string
  /** 区间内打卡次数 */
  checkinCount: number
  /** 区间内去过的不同地点数 */
  spotCount: number
  /** 区间内去过的城市数 */
  cityCount: number
  /** 区间内去过的省级行政区数 */
  provinceCount: number
  /** 区间内有打卡记录的天数 */
  activeDayCount: number
  /** 单日最多打卡次数 */
  maxDailyCount: number
  /** 月度热力图；period=year 时为 null */
  monthHeat: ReportMonthHeat | null
  /** 年度热力图（12 个月份行）；period=month 时为空数组 */
  yearMonths: ReportYearMonth[]
  /** 城市分布（按打卡次数、地点数、数据顺序排序） */
  cities: ReportCityShare[]
  /** 区间内是否有打卡记录（页面据此显示空状态） */
  hasCheckins: boolean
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

/* -------------------- 全国地区数据模型（成员 B · R1–R3） -------------------- */

/**
 * 省级行政区类型：
 * - province：省（如四川省、浙江省）
 * - municipality：直辖市（如北京市、上海市）
 * - autonomousRegion：自治区（如内蒙古自治区、新疆维吾尔自治区）
 * - specialAdministrativeRegion：特别行政区（如香港特别行政区）
 */
export type ProvinceType = 'province' | 'municipality' | 'autonomousRegion' | 'specialAdministrativeRegion'

/**
 * 地级行政区类型：
 * - prefectureCity：地级市
 * - autonomousPrefecture：自治州
 * - prefecture：地区
 * - league：盟
 * - municipality：直辖市（只有一个城市项，用于统一按城市查询）
 * - specialAdministrativeRegion：特别行政区（只有一个城市项，结构预留）
 */
export type CityKind =
  | 'prefectureCity'
  | 'autonomousPrefecture'
  | 'prefecture'
  | 'league'
  | 'municipality'
  | 'specialAdministrativeRegion'

/** 大区分类：用于区域选择页按片区展示；港澳台单独成组 */
export type RegionGroup = '华北' | '东北' | '华东' | '华中' | '华南' | '西南' | '西北' | '港澳台'

/**
 * 城市 / 地级行政区项。
 * 约定：
 * 1. id 全局唯一，便于本地存储与地图联动；省/自治区下的城市采用 `${provinceId}-${拼音}`，
 *    直辖市与特别行政区只有一个城市项，其 id 与所属省级行政区 id 相同；
 * 2. name 为展示用短名，必须与 Spot.city 保持一致（如“成都”“阿坝”“喀什”）；
 * 3. 自治州 / 地区 / 盟的官方全称放在 fullName，name 只放通用简称，页面可按 kind 决定是否追加后缀。
 */
export interface City {
  /** 全局唯一的城市 id */
  id: string
  /** 展示用短名（与 Spot.city 对应） */
  name: string
  /** 官方全称，如 成都市 / 阿坝藏族羌族自治州 / 喀什地区 */
  fullName: string
  /** 所属省级行政区 id */
  provinceId: string
  /** 地级行政区类型 */
  kind: CityKind
  /** 是否热门城市（首页/区域页优先展示用） */
  hot?: boolean
  /** 同省内展示顺序（从 1 开始，越小越靠前） */
  order?: number
}

/**
 * 省级行政区。
 * 层级约定：
 * - 省 / 自治区：cities 为其下全部地级行政区（地级市、自治州、地区、盟）；
 * - 直辖市 / 特别行政区：cities 只含一个城市项（id 与省级 id 相同），页面可跳过“城市级”直接进入地点列表。
 */
export interface Province {
  /** 省级行政区 id（小写拼音，如 sichuan、beijing） */
  id: string
  /** 官方全称，如 四川省 / 内蒙古自治区 / 香港特别行政区 */
  name: string
  /** 展示用简称，如 四川 / 内蒙古 / 香港 */
  shortName: string
  /** 省级行政区类型 */
  type: ProvinceType
  /** 所属大区，供区域页分组 */
  region: RegionGroup
  /** 下级城市 / 地级行政区；直辖市与特别行政区为单个城市项 */
  cities: City[]
  /** 是否热门省份 */
  hot?: boolean
  /** 展示顺序（从 1 开始，越小越靠前） */
  order?: number
}
