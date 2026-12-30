import { Spot } from '../types/citywalk'
import { MapViewport } from '../types/map'

/** 实测：当前成都/杭州约 7～8km 的坐标跨度在 scale 11 下可以完整显示 */
const BASE_SPAN_KM = 8

/**
 * 根据一个城市内所有地点的坐标，计算地图初始中心与缩放级别。
 * 纯函数，不依赖 wx.*，后续接入更多城市时无需再写死 scale。
 */
export function computeCityViewport(citySpots: Spot[]): MapViewport {
  if (citySpots.length === 0) {
    return { latitude: 0, longitude: 0, scale: 11 }
  }
  if (citySpots.length === 1) {
    return {
      latitude: citySpots[0].latitude,
      longitude: citySpots[0].longitude,
      scale: 15,
    }
  }

  let minLat = citySpots[0].latitude
  let maxLat = minLat
  let minLng = citySpots[0].longitude
  let maxLng = minLng
  for (const spot of citySpots) {
    if (spot.latitude < minLat) minLat = spot.latitude
    if (spot.latitude > maxLat) maxLat = spot.latitude
    if (spot.longitude < minLng) minLng = spot.longitude
    if (spot.longitude > maxLng) maxLng = spot.longitude
  }

  const midLat = (minLat + maxLat) / 2
  const midLng = (minLng + maxLng) / 2
  const latSpanKm = (maxLat - minLat) * 111
  const lngSpanKm = (maxLng - minLng) * 111 * Math.cos((midLat * Math.PI) / 180)
  const spanKm = Math.max(latSpanKm, lngSpanKm, 0.2)

  // 每放大一级（scale + 1），地图视野约缩小一半
  const zoomSteps = Math.log(spanKm / BASE_SPAN_KM) / Math.log(2)
  const scale = Math.max(4, Math.min(16, Math.round(11 - zoomSteps)))

  return {
    latitude: Number(midLat.toFixed(6)),
    longitude: Number(midLng.toFixed(6)),
    scale,
  }
}
