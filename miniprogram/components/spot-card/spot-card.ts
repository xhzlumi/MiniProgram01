import { SpotCardVM } from '../../types/citywalk'

/**
 * 地点卡片组件（成员 B 维护）：
 * - spot / checked / favorite / delay 为展示数据；
 * - toggle 为 true 时在封面右上角显示可点击的收藏开关（F1，列表页启用）；
 *   点击只触发 favorite 事件，不触发卡片 select；
 * - toggle 为 false 时保持旧行为：只有已收藏才显示实心心形标记。
 */
Component({
  properties: {
    spot: {
      type: Object,
      value: {},
    },
    checked: {
      type: Boolean,
      value: false,
    },
    favorite: {
      type: Boolean,
      value: false,
    },
    delay: {
      type: Number,
      value: 0,
    },
    /** 是否显示可点击的收藏开关（F1：列表页启用；其他页面默认 false 保持旧展示） */
    toggle: {
      type: Boolean,
      value: false,
    },
  },
  methods: {
    /** 点击卡片空白处：触发 select 事件，把地点 id 交给宿主页面跳转详情 */
    onCardTap() {
      const spot = this.data.spot as SpotCardVM
      if (!spot || !spot.id) {
        return
      }
      this.triggerEvent('select', { id: spot.id })
    },
    /** 点击收藏开关（F1）：只触发 favorite 事件给宿主页面（模板用 catchtap 阻止冒泡到卡片） */
    onFavoriteTap() {
      const spot = this.data.spot as SpotCardVM
      if (!spot || !spot.id) {
        return
      }
      this.triggerEvent('favorite', { id: spot.id })
    },
  },
})
