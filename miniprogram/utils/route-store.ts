import { parseSavedRoute, SavedRoute, SAVED_ROUTE_KEY } from './route-session'

/**
 * 路线保存/恢复的本地存储封装（P1，2026-12-31）。
 * 只读写独立 key `citywalk:route:v1`，不触碰打卡/收藏/lastRegion；
 * 所有函数对异常都安全降级（读取失败返回 null、写入失败返回 false、清除失败不抛错）。
 */

/**
 * 读取本地保存的当前路线（做基础规范化，不校验是否属于某城市）。
 * @returns 规范化后的保存路线；没有或格式不合法返回 null
 */
export function loadSavedRoute(): SavedRoute | null {
  try {
    return parseSavedRoute(wx.getStorageSync(SAVED_ROUTE_KEY) as unknown)
  } catch (error) {
    return null
  }
}

/**
 * 保存当前路线。
 * @param route 已通过 buildSavedRoute / sanitizeSavedRoute 生成的路线
 * @returns true 表示写入成功；存储异常返回 false（不抛错）
 */
export function saveSavedRoute(route: SavedRoute): boolean {
  try {
    wx.setStorageSync(SAVED_ROUTE_KEY, {
      cityId: route.cityId,
      startId: route.startId,
      selectedIds: route.selectedIds.slice(),
      updatedAt: route.updatedAt,
    })
    return true
  } catch (error) {
    return false
  }
}

/**
 * 清除已保存的路线（用于“重新规划”或用户清空勾选）。
 * 清除失败不影响页面使用（下次保存会覆盖）。
 */
export function clearSavedRoute(): void {
  try {
    wx.removeStorageSync(SAVED_ROUTE_KEY)
  } catch (error) {
    // 忽略清除失败：读取时会由 sanitizeSavedRoute 校验，或下次保存覆盖
  }
}
