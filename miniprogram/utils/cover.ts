import { provinces } from '../data/regions'
import { spots } from '../data/spots'
import { Spot } from '../types/citywalk'

/**
 * 实拍封面与详情页分包映射（2026-12-30）。
 *
 * 背景：186 张实拍封面转为 WebP 后，主包（首页/列表缩略图 320×213）与详情页大图（600×400）
 * 合计仍会超过微信「主包 ≤ 2MB」的限制，因此：
 * - 主包 assets/covers 只放 320×213 缩略图；
 * - 详情页按 7 个大区拆到 7 个分包（pkg-xinan / pkg-huadong / …），每个分包自带 600×400 高清图；
 * - 从主包页面点进详情时，用 getSpotDetailUrl() 跳到对应区域分包的详情页。
 *
 * 约束：单个主包/分包均 ≤ 2MB，所有分包合计 ≤ 20MB（官方文档 2026-06 为 30MB）。
 * 新增地点时必须同时补齐：主包缩略图、对应区域分包高清图、data/spots.ts 的 provinceId。
 */
export const REGION_COVER_PACKAGES: Record<string, string> = {
  西南: 'pkg-xinan',
  华东: 'pkg-huadong',
  华北: 'pkg-huabei',
  西北: 'pkg-xibei',
  华南: 'pkg-huanan',
  华中: 'pkg-huazhong',
  东北: 'pkg-dongbei',
}

/** 兜底分包：省份数据异常时保证详情页仍可打开（显示地点本身的信息） */
const FALLBACK_PACKAGE = 'pkg-xinan'

/**
 * 根据省级行政区 id 找到该省所属大区对应的分包根目录。
 * @param provinceId 省级行政区 id（如 sichuan、shanghai）
 * @returns 分包根目录名（如 pkg-xinan）；未知省份回退到兜底分包
 */
export function getCoverPackageByProvince(provinceId: string | undefined): string {
  const province = provinceId ? provinces.find(item => item.id === provinceId) : undefined
  const pkg = province ? REGION_COVER_PACKAGES[province.region] : ''
  return pkg || FALLBACK_PACKAGE
}

/**
 * 生成地点详情页跳转地址：按地点所在省份路由到对应区域分包的详情页。
 * 主包页面里的所有「查看详情」都应使用本函数，不要硬编码 /pages/detail/detail。
 * @param spotId 地点 id（如 spot_104）
 * @returns 可直接传给 wx.navigateTo 的 url
 */
export function getSpotDetailUrl(spotId: string): string {
  const spot = spots.find(item => item.id === spotId)
  const pkg = spot ? getCoverPackageByProvince(spot.provinceId) : FALLBACK_PACKAGE
  return `/${pkg}/pages/detail/detail?id=${encodeURIComponent(spotId)}`
}

/**
 * 详情页使用的高清封面路径（位于该地点所属区域分包内，600×400 WebP）。
 * 主包页面不要使用该路径，否则会跨包引用失败；主包请继续使用 Spot.cover。
 * @param spot 地点数据
 * @returns 分包内高清封面的绝对路径
 */
export function getLargeCoverPath(spot: Spot): string {
  return `/${getCoverPackageByProvince(spot.provinceId)}/covers/${spot.id}.webp`
}
