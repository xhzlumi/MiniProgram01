/** 地图专用类型（由成员 A 维护） */

/** 一个城市在地图上的初始视野：中心点与缩放级别 */
export interface MapViewport {
  latitude: number
  longitude: number
  /** 微信 map 组件的 scale（3–20） */
  scale: number
}
