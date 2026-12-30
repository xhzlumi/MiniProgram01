import { spots } from '../../data/spots'
import { ReportPeriod, WalkReport } from '../../types/citywalk'
import { buildWalkReport } from '../../utils/report'
import { loadCheckins } from '../../utils/store'
import { DayWatcher, startDayWatcher } from '../../utils/day'

Page({
  /** 跨午夜监听句柄（E1）；页面隐藏/卸载时停止 */
  dayWatcher: null as DayWatcher | null,

  data: {
    /** 当前报告周期：month 本月 / year 今年（F7） */
    period: 'month' as ReportPeriod,
    /** 当前周期的漫步报告；onLoad 首次刷新后一直非空 */
    report: null as WalkReport | null,
    /** 月历热力图星期表头（周一开头，F7） */
    weekLabels: ['一', '二', '三', '四', '五', '六', '日'],
  },

  /** 页面加载时按当前周期（本月）生成漫步报告 */
  onLoad() {
    this.refresh()
  },

  /** 每次显示（如从详情或列表返回）时以本地存储重新生成报告 */
  onShow() {
    this.refresh()
    this.watchDay()
  },

  /** 页面隐藏时停止跨午夜监听（E1） */
  onHide() {
    this.stopDayWatch()
  },

  /** 页面卸载时停止跨午夜监听（E1） */
  onUnload() {
    this.stopDayWatch()
  },

  /** 启动跨午夜监听（E1）：报告页停留跨过零点时刷新“今天”标记；跨月/跨年时自动切换区间 */
  watchDay() {
    this.stopDayWatch()
    this.dayWatcher = startDayWatcher(() => {
      this.refresh()
    })
  },

  /** 停止跨午夜监听（E1）；重复调用安全 */
  stopDayWatch() {
    if (this.dayWatcher) {
      this.dayWatcher.stop()
      this.dayWatcher = null
    }
  },

  /**
   * 以本地存储为准生成当前周期的漫步报告（F7）：读取打卡记录，调用纯函数 buildWalkReport，
   * 结果写入 data.report（含统计、热力图与城市分布）。只读本地数据，不写入任何存储。
   */
  refresh() {
    const report = buildWalkReport(loadCheckins(), spots, this.data.period, new Date())
    this.setData({ report })
  },

  /**
   * 切换报告周期（F7）：只接受 month / year，其余值或与当前相同时忽略；切换后立即重新生成报告。
   * @param e 小程序点击事件，dataset.period 为目标周期
   */
  onPeriodTap(e: WechatMiniprogram.TouchEvent) {
    const raw = e && e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.period : ''
    let period: ReportPeriod = this.data.period
    if (raw === 'year') {
      period = 'year'
    } else if (raw === 'month') {
      period = 'month'
    }
    if (period === this.data.period) {
      return
    }
    this.setData({ period })
    this.refresh()
  },

  /** 空状态点击“去选地点”：进入地点列表页 */
  onGoSpots() {
    wx.navigateTo({ url: '/pages/spots/spots' })
  },
})
