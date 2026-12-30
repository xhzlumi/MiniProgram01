import { getSpotDetailUrl } from '../../utils/cover'
import { spots } from '../../data/spots'
import { WishlistGroup, WishlistSort, WishlistSummary } from '../../types/citywalk'
import { loadCheckins, loadFavorites, toggleFavorite } from '../../utils/store'
import { buildWishlistGroups, summarizeWishlist } from '../../utils/wishlist'

Page({
  data: {
    /** 当前排序：recent 最近收藏 / city 按城市目录顺序（F6） */
    sort: 'recent' as WishlistSort,
    /** 按城市分组后的想去清单；每组包含收藏地点与半日路线（不足 2 个收藏时为 null） */
    groups: [] as WishlistGroup[],
    /** 有效收藏总数 */
    totalCount: 0,
    /** 收藏覆盖的城市数 */
    cityCount: 0,
    /** 收藏中已打卡的数量 */
    checkedCount: 0,
  },

  /** 页面加载时读取本地收藏并生成分组、排序与半日路线 */
  onLoad() {
    this.refresh()
  },

  /** 每次显示（如从详情页返回）时以本地存储刷新想去清单 */
  onShow() {
    this.refresh()
  },

  /**
   * 以本地存储为准重建想去清单（F6）：读取打卡与收藏，按当前排序分组并计算半日路线。
   * 只读本地数据，不写入任何存储。
   */
  refresh() {
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const groups = buildWishlistGroups(spots, favorites, this.data.sort, checkins)
    const summary: WishlistSummary = summarizeWishlist(groups)
    this.setData({
      groups,
      totalCount: summary.totalCount,
      cityCount: summary.cityCount,
      checkedCount: summary.checkedCount,
    })
  },

  /**
   * 切换排序方式（F6）：只接受 recent / city，其余值或与当前相同时忽略；切换后立即重新分组。
   * @param e 小程序点击事件，dataset.sort 为目标排序方式
   */
  onSortTap(e: WechatMiniprogram.TouchEvent) {
    const raw = e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.sort : ''
    let sort: WishlistSort = this.data.sort
    if (raw === 'city') {
      sort = 'city'
    } else if (raw === 'recent') {
      sort = 'recent'
    }
    if (sort === this.data.sort) {
      return
    }
    this.setData({ sort })
    this.refresh()
  },

  /**
   * 点击清单中的地点：进入该地点详情页；缺少 id 时忽略。
   * @param e 小程序点击事件，dataset.id 为地点 id
   */
  onSpotTap(e: WechatMiniprogram.TouchEvent) {
    const raw = e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.id : ''
    const id = typeof raw === 'string' ? raw : ''
    if (!id) {
      return
    }
    wx.navigateTo({ url: getSpotDetailUrl(id) })
  },

  /**
   * 点击心形把地点移出想去清单（F6）：先确认该地点确实在收藏中，再取消收藏并刷新分组/路线。
   * 存储写入失败时提示且保持页面原状态；缺少 id 时忽略。
   * @param e 小程序点击事件（catchtap），dataset.id 为地点 id
   */
  onRemoveFavorite(e: WechatMiniprogram.TouchEvent) {
    const raw = e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.id : ''
    const id = typeof raw === 'string' ? raw : ''
    if (!id) {
      return
    }
    if (loadFavorites().indexOf(id) < 0) {
      this.refresh()
      return
    }
    const next = toggleFavorite(id)
    if (next === null) {
      wx.showToast({ title: '操作失败，请再试一次', icon: 'none' })
      return
    }
    if (next === false) {
      wx.showToast({ title: '已从想去清单移除', icon: 'none', duration: 1200 })
    }
    this.refresh()
  },

  /** 空状态点击“去选地点”：进入地点列表页 */
  onGoSpots() {
    wx.navigateTo({ url: '/pages/spots/spots' })
  },
})
