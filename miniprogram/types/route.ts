import { Spot } from './citywalk'

/** 路线中一段：上一站 -> 这一站 */
export interface RouteLeg {
  fromSpotId: string
  toSpotId: string
  /** 两点的球面直线距离（km） */
  distanceKm: number
}

/** 一次路线规划的结果 */
export interface RoutePlan {
  /** 按访问顺序排列，第一个是起点 */
  orderedSpots: Spot[]
  /** 相邻两站之间的直线距离，长度 = orderedSpots.length - 1 */
  legs: RouteLeg[]
  totalKm: number
  /** 估算步行分钟数（含绕行系数） */
  estimatedMinutes: number
}
