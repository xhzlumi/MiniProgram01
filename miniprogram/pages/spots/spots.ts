import { getSpotDetailUrl } from '../../utils/cover'
import { spots } from '../../data/spots'
import { City, Spot, SpotCardVM, SpotFilter } from '../../types/citywalk'
import { getCityById, getProvinceById, getSpotsByCity } from '../../utils/regions'
import { buildSpotCards, filterSpots, getVisitedSpotIds } from '../../utils/stats'
import { loadCheckins, loadFavorites, loadLastRegion, saveLastRegion, toggleFavorite } from '../../utils/store'

/** 打卡状态筛选 chip：全部 / 未打卡 / 已打卡 */
interface FilterOption {
  key: SpotFilter
  label: string
  count: number
}

/** 类型筛选 chip；key 为空字符串表示“全部类型” */
interface CategoryOption {
  key: string
  label: string
}

/** 当前列表的省/市范围（R10 + R13）；null 表示全国 */
interface ListScope {
  provinceId: string
  /** 省级简称，如“浙江” */
  provinceName: string
  cityId: string
  /** 城市短名，如“杭州” */
  cityName: string
}

/** 把 City 转成列表的省/市范围；所属省级数据缺失时返回 null */
function toListScope(city: City): ListScope | null {
  const province = getProvinceById(city.provinceId)
  if (!province) {
    return null
  }
  return {
    provinceId: province.id,
    provinceName: province.shortName,
    cityId: city.id,
    cityName: city.name,
  }
}

/** 把上次记住的省/市转成列表范围；数据不存在或省/市不匹配时返回 null */
function resolveLastScope(): ListScope | null {
  const last = loadLastRegion()
  if (!last) {
    return null
  }
  const city = getCityById(last.cityId)
  if (!city || city.provinceId !== last.provinceId) {
    return null
  }
  return toListScope(city)
}

/** 取某个范围内的地点；scope 为 null 时返回全部 spots */
function getScopedSpots(scope: ListScope | null): Spot[] {
  return scope ? getSpotsByCity(scope.cityId) : spots
}

/** 从地点列表中按首次出现顺序提取分类，生成类型筛选 chips（首项为“全部类型”） */
function getCategoryOptions(base: Spot[]): CategoryOption[] {
  const categories: string[] = []
  for (const spot of base) {
    if (categories.indexOf(spot.category) === -1) {
      categories.push(spot.category)
    }
  }
  const options: CategoryOption[] = [{ key: '', label: '全部类型' }]
  for (const category of categories) {
    options.push({ key: category, label: category })
  }
  return options
}

/** 比较两个列表范围是否相同（null 表示全国） */
function isSameScope(a: ListScope | null, b: ListScope | null): boolean {
  if (!a || !b) {
    return a === b
  }
  return a.cityId === b.cityId
}

Page({
  /** 用户是否主动选了“看全国”：为 true 时本页停留期间不再用上次地区覆盖范围 */
  forceAll: false,
  /** 入口参数 ?cityId= 的待解析值（只在首次 onShow 消费一次） */
  pendingCityId: '',

  data: {
    activeFilter: 'all' as SpotFilter,
    filters: [] as FilterOption[],
    visibleSpots: [] as SpotCardVM[],
    /** 当前范围内的地点总数（不受关键字/分类/状态筛选影响） */
    totalCount: spots.length,
    /** 当前范围内已打卡地点数 */
    visitedCount: 0,
    scope: null as ListScope | null,
    searchKeyword: '',
    categoryOptions: [{ key: '', label: '全部类型' }] as CategoryOption[],
    activeCategory: '',
    onlyHot: false,
    /** 当前范围是否至少有一个地点（用于区分“城市无地点”和“筛选无结果”两种空状态） */
    hasBaseSpots: true,
  },

  /**
   * 读取入口参数：支持 `?cityId=` 指定城市（来自区域页/首页链接）。
   * 真正的范围解析放在 onShow，保证从详情页返回时能保留“看全国”状态。
   * @param options 页面入口参数
   */
  onLoad(options: { cityId?: string }) {
    this.forceAll = false
    this.pendingCityId = options && options.cityId ? String(options.cityId) : ''
  },

  /**
   * 每次显示列表时解析省/市范围并重算筛选：
   * 入口参数 ?cityId= 优先，其次读取上次记住的城市（R13）；用户选了“看全国”时保持全国。
   * 范围发生变化时重置搜索/类型/热门/打卡筛选。
   */
  onShow() {
    if (!this.forceAll) {
      const nextScope = this.resolveScope()
      if (!isSameScope(nextScope, this.data.scope)) {
        this.setData({
          scope: nextScope,
          activeFilter: 'all',
          searchKeyword: '',
          activeCategory: '',
          onlyHot: false,
        })
      }
    }
    this.refreshView(this.data.activeFilter)
  },

  /**
   * 解析本次要显示的列表范围：
   * 1) 待处理的 ?cityId= 参数有效时使用它，并写入上次地区（R13）；
   * 2) 否则读取上次选择的省/市（R13）；
   * 3) 都没有时返回 null（全国）。
   * @returns 城市范围或 null（全国）
   */
  resolveScope(): ListScope | null {
    const pending = this.pendingCityId
    this.pendingCityId = ''
    if (pending) {
      const city = getCityById(pending)
      const scope = city ? toListScope(city) : null
      if (scope) {
        saveLastRegion({ provinceId: scope.provinceId, cityId: scope.cityId })
        return scope
      }
    }
    return resolveLastScope()
  },

  /**
   * 以本地存储为准重算范围统计、状态筛选数量、类型选项与可见卡片。
   * 过滤顺序：范围 -> 关键字/类型/热门（filterSpots） -> 打卡状态（buildSpotCards）。
   * @param filter 打卡状态筛选（all / unvisited / visited），同时写回 data.activeFilter
   */
  refreshView(filter: SpotFilter) {
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const base = getScopedSpots(this.data.scope)
    const candidates = filterSpots(base, {
      keyword: this.data.searchKeyword,
      category: this.data.activeCategory,
      onlyHot: this.data.onlyHot,
    })
    const candidateVisited = getVisitedSpotIds(checkins, candidates).size
    const filters: FilterOption[] = [
      { key: 'all', label: '全部', count: candidates.length },
      { key: 'unvisited', label: '未打卡', count: candidates.length - candidateVisited },
      { key: 'visited', label: '已打卡', count: candidateVisited },
    ]
    const visibleSpots = buildSpotCards(candidates, checkins, favorites, filter)
    this.setData({
      activeFilter: filter,
      filters,
      visibleSpots,
      totalCount: base.length,
      visitedCount: getVisitedSpotIds(checkins, base).size,
      categoryOptions: getCategoryOptions(base),
      hasBaseSpots: base.length > 0,
    })
  },

  /**
   * 点击打卡状态 chip（全部 / 未打卡 / 已打卡），切换筛选并重算。
   * @param e 事件对象；currentTarget.dataset.key 为 SpotFilter
   */
  onFilterTap(e: { currentTarget?: { dataset?: { key?: string } } }) {
    const raw = e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.key : ''
    if (raw === 'all' || raw === 'unvisited' || raw === 'visited') {
      this.refreshView(raw)
    }
  },

  /**
   * 搜索框输入：同步关键字并立即重算（数据量小，无需防抖）。
   * @param e 输入事件；detail.value 为当前输入内容
   */
  onSearchInput(e: { detail?: { value?: string } }) {
    const value = e.detail && typeof e.detail.value === 'string' ? e.detail.value : ''
    this.setData({ searchKeyword: value })
    this.refreshView(this.data.activeFilter)
  },

  /** 清空搜索关键字并重算（保留类型/热门/状态筛选） */
  onClearSearch() {
    if (!this.data.searchKeyword) {
      return
    }
    this.setData({ searchKeyword: '' })
    this.refreshView(this.data.activeFilter)
  },

  /**
   * 点击类型 chip：切换分类（key 为空表示全部类型）并重算。
   * @param e 事件对象；currentTarget.dataset.category 为分类名或空字符串
   */
  onCategoryTap(e: { currentTarget?: { dataset?: { category?: string } } }) {
    const category = e.currentTarget && e.currentTarget.dataset ? String(e.currentTarget.dataset.category || '') : ''
    if (category === this.data.activeCategory) {
      return
    }
    this.setData({ activeCategory: category })
    this.refreshView(this.data.activeFilter)
  },

  /** 切换“只看热门”开关并重算 */
  onToggleHot() {
    this.setData({ onlyHot: !this.data.onlyHot })
    this.refreshView(this.data.activeFilter)
  },

  /** 清除搜索、类型、热门与打卡状态筛选，保留当前省/市范围 */
  onResetFilters() {
    this.setData({
      activeFilter: 'all',
      searchKeyword: '',
      activeCategory: '',
      onlyHot: false,
    })
    this.refreshView('all')
  },

  /** 查看全国：清除范围与所有筛选，本次停留期间保持全国范围 */
  onViewAllSpots() {
    this.forceAll = true
    this.setData({
      scope: null,
      activeFilter: 'all',
      searchKeyword: '',
      activeCategory: '',
      onlyHot: false,
    })
    this.refreshView('all')
  },

  /** 打开区域选择页换城市；返回列表时按最新记住的省/市更新范围 */
  onOpenRegions() {
    this.forceAll = false
    const scope = this.data.scope
    wx.navigateTo({ url: scope ? `/pages/regions/regions?cityId=${scope.cityId}` : '/pages/regions/regions' })
  },

  /**
   * 列表卡片直接收藏 / 取消收藏（F1）：写入本地成功后提示，并按当前筛选刷新卡片状态。
   * @param e 事件对象；detail.id 为地点 id（来自 spot-card 的 favorite 事件）
   */
  onToggleFavorite(e: { detail?: { id?: string } }) {
    const id = e.detail && e.detail.id
    if (!id || !spots.some(spot => spot.id === id)) {
      return
    }
    const next = toggleFavorite(id)
    if (next === null) {
      wx.showToast({ title: '操作失败，请再试一次', icon: 'none' })
      return
    }
    wx.showToast({ title: next ? '已加入收藏' : '已取消收藏', icon: 'none', duration: 1200 })
    this.refreshView(this.data.activeFilter)
  },

  /**
   * 点击地点卡片：进入详情页。
   * @param e 事件对象；detail.id 为地点 id（来自 spot-card 组件）
   */
  onSelectSpot(e: { detail?: { id?: string } }) {
    const id = e.detail && e.detail.id
    if (id) {
      wx.navigateTo({ url: getSpotDetailUrl(id) })
    }
  },
})
