import { CheckinRecord, Checkins } from '../types/citywalk'
import { toDateKey } from './date'

/** 本地存储 key：带版本号，后续数据结构升级时可平滑迁移 */
export const FAVORITES_KEY = 'citywalk:favorites:v1'
export const CHECKINS_KEY = 'citywalk:checkins:v1'

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/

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

/** 读取打卡：校验每个字段，失败回退为 {}；加载时同时保证同一地点同一天只保留一条 */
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
        records.push({ date, ts })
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

export function saveFavorites(ids: string[]): boolean {
  try {
    wx.setStorageSync(FAVORITES_KEY, ids)
    return true
  } catch (error) {
    return false
  }
}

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

/** 仅清除本小程序的两个城市漫步 key，不影响其他数据 */
export function clearAllWalkData(): boolean {
  try {
    wx.removeStorageSync(FAVORITES_KEY)
    wx.removeStorageSync(CHECKINS_KEY)
    return true
  } catch (error) {
    return false
  }
}
