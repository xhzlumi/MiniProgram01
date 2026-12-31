import { CheckinMood, CheckinRecord, Checkins, LastRegion } from '../types/citywalk'
import { toDateKey } from './date'
import { SAVED_ROUTE_KEY } from './route-session'

/** 本地存储 key：带版本号，后续数据结构升级时可平滑迁移 */
export const FAVORITES_KEY = 'citywalk:favorites:v1'
export const CHECKINS_KEY = 'citywalk:checkins:v1'
/** 上次选择的省/市（R13，偏好数据，不属于打卡足迹） */
export const LAST_REGION_KEY = 'citywalk:lastRegion:v1'

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

/** 打卡手账可选心情（F5）：顺序即详情页心情胶囊的展示顺序 */
export const CHECKIN_MOOD_OPTIONS: CheckinMood[] = ['平静', '开心', '期待', '怀念', '满足']

/** 打卡手账备注的最大长度（F5）：界面 maxlength 与本文件保存/加载时的截断共用同一常量 */
export const CHECKIN_NOTE_MAX_LENGTH = 80

/** 打卡手账的编辑入参（F5）：note 为空表示不保留备注，mood 为空字符串表示不设置心情 */
export interface CheckinMemoInput {
  /** 手账备注，保存前会去除首尾空白并截断到 80 字 */
  note: string
  /** 手账心情；空字符串表示清除心情 */
  mood: CheckinMood | ''
}

/**
 * 判断任意值是否为合法的打卡心情（F5）。
 * @param value 待校验的值（可能来自本地存储）
 * @returns 是 CHECKIN_MOOD_OPTIONS 中的取值时返回 true
 */
export function isCheckinMood(value: unknown): value is CheckinMood {
  return typeof value === 'string' && CHECKIN_MOOD_OPTIONS.indexOf(value as CheckinMood) >= 0
}

/** 读取收藏：异常/脏数据回退为 []，去重，只保留非空字符串 */
export function loadFavorites(): string[] {
  try {
    const raw = wx.getStorageSync(FAVORITES_KEY) as unknown
    if (!Array.isArray(raw)) {
      return []
    }
    const result: string[] = []
    for (const item of raw) {
      if (typeof item === 'string' && item.length > 0 && result.indexOf(item) === -1) {
        result.push(item)
      }
    }
    return result
  } catch (error) {
    return []
  }
}

/**
 * 读取打卡：校验每个字段，失败回退为 {}；加载时同时保证同一地点同一天只保留一条。
 * F5 兼容：旧记录没有 note / mood 时照常读取；新的 note 只保留去空白后非空且截断到 80 字的内容，
 * mood 只保留 CHECKIN_MOOD_OPTIONS 中的合法取值，脏数据字段被忽略而不影响整条打卡记录。
 */
export function loadCheckins(): Checkins {
  try {
    const raw = wx.getStorageSync(CHECKINS_KEY) as unknown
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return {}
    }
    const source = raw as Record<string, unknown>
    const result: Checkins = {}
    for (const spotId of Object.keys(source)) {
      const list = source[spotId]
      if (!Array.isArray(list)) {
        continue
      }
      const records: CheckinRecord[] = []
      for (const item of list) {
        if (!item || typeof item !== 'object') {
          continue
        }
        const record = item as Record<string, unknown>
        const date = record.date
        const ts = record.ts
        if (typeof date !== 'string' || !DATE_KEY_RE.test(date)) {
          continue
        }
        if (typeof ts !== 'number' || !Number.isFinite(ts)) {
          continue
        }
        if (records.some(existing => existing.date === date)) {
          continue
        }
        const next: CheckinRecord = { date, ts }
        if (typeof record.note === 'string') {
          const note = record.note.trim().slice(0, CHECKIN_NOTE_MAX_LENGTH)
          if (note) {
            next.note = note
          }
        }
        if (isCheckinMood(record.mood)) {
          next.mood = record.mood
        }
        records.push(next)
      }
      if (records.length > 0) {
        result[spotId] = records
      }
    }
    return result
  } catch (error) {
    return {}
  }
}

/**
 * 保存收藏地点 id 列表到本地。
 * @param ids 收藏地点 id 数组
 * @returns true 表示写入成功；写入异常时返回 false（调用方据此提示失败）
 */
export function saveFavorites(ids: string[]): boolean {
  try {
    wx.setStorageSync(FAVORITES_KEY, ids)
    return true
  } catch (error) {
    return false
  }
}

/**
 * 保存全部打卡记录到本地。
 * @param data 地点 id -> 打卡记录数组
 * @returns true 表示写入成功；写入异常时返回 false
 */
export function saveCheckins(data: Checkins): boolean {
  try {
    wx.setStorageSync(CHECKINS_KEY, data)
    return true
  } catch (error) {
    return false
  }
}

/**
 * 收藏/取消收藏。
 * 返回新的收藏状态（true = 已收藏，false = 已取消）；写入失败返回 null。
 */
export function toggleFavorite(spotId: string): boolean | null {
  const favorites = loadFavorites()
  const index = favorites.indexOf(spotId)
  const next = index >= 0
    ? favorites.filter(id => id !== spotId)
    : favorites.concat(spotId)
  if (!saveFavorites(next)) {
    return null
  }
  return index < 0
}

export type CheckinResult = 'ok' | 'duplicate' | 'error'

/**
 * 在指定地点打卡：同一地点同一自然日最多一条；成功返回 'ok'；
 * 同日已打卡返回 'duplicate'；存储写入失败返回 'error' 且不新增。
 */
export function addCheckin(spotId: string, now: Date = new Date()): CheckinResult {
  try {
    const checkins = loadCheckins()
    const dateKey = toDateKey(now)
    const existing = checkins[spotId] || []
    if (existing.some(record => record.date === dateKey)) {
      return 'duplicate'
    }
    const next: Checkins = { ...checkins }
    next[spotId] = existing.concat({ date: dateKey, ts: now.getTime() })
    return saveCheckins(next) ? 'ok' : 'error'
  } catch (error) {
    return 'error'
  }
}

/**
 * 保存某地点某一天打卡记录的手账备注与心情（F5）。
 * 只更新 dateKey 对应的那条记录，其余日期与其余字段（date、ts）保持不变；
 * note 去除首尾空白并截断到 80 字，空字符串表示清除备注；mood 为空字符串表示清除心情。
 * @param spotId 地点 id
 * @param dateKey 打卡记录的自然日（本地 YYYY-MM-DD，通常为今天）
 * @param memo 完整的手账内容（note 与 mood 都会被写入，用于覆盖/清除旧值）
 * @returns true 表示写入成功；地点/日期不存在、心情不合法、入参不合法或写入异常时返回 false 且不改动存储
 */
export function saveCheckinMemo(spotId: string, dateKey: string, memo: CheckinMemoInput): boolean {
  try {
    if (!spotId || typeof spotId !== 'string' || !DATE_KEY_RE.test(dateKey) || !memo) {
      return false
    }
    if (typeof memo.note !== 'string') {
      return false
    }
    if (memo.mood !== '' && !isCheckinMood(memo.mood)) {
      return false
    }
    const checkins = loadCheckins()
    const list = checkins[spotId]
    if (!list || list.length === 0) {
      return false
    }
    let found = false
    const note = memo.note.trim().slice(0, CHECKIN_NOTE_MAX_LENGTH)
    const nextList = list.map(record => {
      if (record.date !== dateKey) {
        return record
      }
      found = true
      const next: CheckinRecord = { date: record.date, ts: record.ts }
      if (note) {
        next.note = note
      }
      if (memo.mood) {
        next.mood = memo.mood
      }
      return next
    })
    if (!found) {
      return false
    }
    const next: Checkins = { ...checkins, [spotId]: nextList }
    return saveCheckins(next)
  } catch (error) {
    return false
  }
}

/**
 * 读取上次选择的省/市（R13）。只校验数据形状，不判断省市是否仍存在于地区数据（由调用方校验）。
 * @returns 合法的 { provinceId, cityId }；未保存或数据损坏时返回 null
 */
export function loadLastRegion(): LastRegion | null {
  try {
    const raw = wx.getStorageSync(LAST_REGION_KEY) as unknown
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return null
    }
    const source = raw as Record<string, unknown>
    const provinceId = source.provinceId
    const cityId = source.cityId
    if (typeof provinceId !== 'string' || !provinceId || typeof cityId !== 'string' || !cityId) {
      return null
    }
    return { provinceId, cityId }
  } catch (error) {
    return null
  }
}

/**
 * 保存上次选择的省/市（R13）。
 * @param region 省级行政区 id 与城市 id
 * @returns true 表示写入成功；入参不合法或写入异常时返回 false（不影响页面继续使用）
 */
export function saveLastRegion(region: LastRegion): boolean {
  try {
    if (!region || typeof region.provinceId !== 'string' || !region.provinceId || typeof region.cityId !== 'string' || !region.cityId) {
      return false
    }
    wx.setStorageSync(LAST_REGION_KEY, { provinceId: region.provinceId, cityId: region.cityId })
    return true
  } catch (error) {
    return false
  }
}

/**
 * 清除收藏、打卡两个“足迹”key，以及路线页保存的当前路线（SAVED_ROUTE_KEY，P1）；
 * 上次选择的地区偏好（LAST_REGION_KEY）保留，不影响其他数据。
 * @returns true 表示清除成功；异常时返回 false
 */
export function clearAllWalkData(): boolean {
  try {
    wx.removeStorageSync(FAVORITES_KEY)
    wx.removeStorageSync(CHECKINS_KEY)
    wx.removeStorageSync(SAVED_ROUTE_KEY)
    return true
  } catch (error) {
    return false
  }
}
