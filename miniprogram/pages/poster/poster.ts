import { spots } from '../../data/spots'
import { Checkins, Spot, WalkStats } from '../../types/citywalk'
import { toDateKey } from '../../utils/date'
import { getProvinces } from '../../utils/regions'
import { getWalkStats } from '../../utils/stats'
import { loadCheckins, loadFavorites } from '../../utils/store'

/** 画布尚未加载时的空统计，字段与 WalkStats 保持一致 */
const EMPTY_STATS: WalkStats = {
  visitedSpotCount: 0,
  totalSpotCount: 0,
  visitedCityCount: 0,
  totalCityCount: 0,
  visitedProvinceCount: 0,
  totalProvinceCount: 0,
  currentStreak: 0,
  favoriteCount: 0,
  totalCheckinCount: 0,
  totalSpotPercent: 0,
}

/** 海报上的一枚印章：地点短名、城市短名、印章大字与倾斜角度 */
interface PosterStamp {
  name: string
  city: string
  char: string
  angle: number
}

/**
 * 取最近打卡的 6 个地点作为海报印章（按最近一次打卡时间倒序）。
 * @param checkins 本地打卡记录
 * @returns 最多 6 枚印章的视图数组；没有打卡时返回空数组
 */
function buildPosterStamps(checkins: Checkins): PosterStamp[] {
  const items: { spot: Spot; ts: number }[] = []
  for (const spot of spots) {
    const records = checkins[spot.id] || []
    if (records.length === 0) {
      continue
    }
    let latest = 0
    for (const record of records) {
      if (record.ts > latest) {
        latest = record.ts
      }
    }
    items.push({ spot, ts: latest })
  }
  items.sort((a, b) => b.ts - a.ts)
  const angles: number[] = [-6, 4, -3, 5, -4, 3]
  return items.slice(0, 6).map((item, index) => ({
    name: item.spot.name,
    city: item.spot.city,
    char: item.spot.name.slice(0, 1),
    angle: angles[index % angles.length],
  }))
}

/**
 * 把文字截断到 maxWidth 内（超长时末尾加省略号），避免画布文字溢出版面。
 * @param ctx Canvas 2D 上下文
 * @param text 原始文字
 * @param maxWidth 允许的最大宽度（设计坐标）
 * @returns 截断后的文字
 */
function fitText(ctx: any, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text
  }
  let result = text
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1)
  }
  return `${result}…`
}

/**
 * 在 Canvas 2D 上下文中构建圆角矩形路径（不直接绘制）。
 * @param ctx Canvas 2D 上下文
 * @param x 左上角 x
 * @param y 左上角 y
 * @param width 宽
 * @param height 高
 * @param radius 圆角半径（超过一半宽高时自动收窄）
 */
function roundRectPath(ctx: any, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.arc(x + width - r, y + r, r, -Math.PI / 2, 0)
  ctx.lineTo(x + width, y + height - r)
  ctx.arc(x + width - r, y + height - r, r, 0, Math.PI / 2)
  ctx.lineTo(x + r, y + height)
  ctx.arc(x + r, y + height - r, r, Math.PI / 2, Math.PI)
  ctx.lineTo(x, y + r)
  ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5)
  ctx.closePath()
}

/**
 * 绘制海报背景：纸感底色、右上装饰圆环、纸白卡片与内侧虚线边框。
 * @param ctx Canvas 2D 上下文
 * @param W 设计宽度（固定 750）
 * @param H 设计高度（按画布实际宽高比换算）
 */
function drawPosterBackground(ctx: any, W: number, H: number): void {
  ctx.fillStyle = '#F6F1E7'
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.strokeStyle = '#EFE7D9'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(W - 30, 30, 190, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  roundRectPath(ctx, 26, 26, W - 52, H - 52, 32)
  ctx.fillStyle = '#FFFDF8'
  ctx.fill()
  ctx.strokeStyle = '#E7DFD0'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.save()
  ctx.strokeStyle = '#DDD2BE'
  ctx.lineWidth = 1.5
  if (typeof ctx.setLineDash === 'function') {
    ctx.setLineDash([8, 8])
  }
  roundRectPath(ctx, 42, 42, W - 84, H - 84, 24)
  ctx.stroke()
  ctx.restore()
  if (typeof ctx.setLineDash === 'function') {
    ctx.setLineDash([])
  }
}

/**
 * 绘制海报页头：英文 eyebrow、衬线标题、副标题与右上角“漫”字印章。
 * @param ctx Canvas 2D 上下文
 * @param W 设计宽度
 */
function drawPosterHeader(ctx: any, W: number): void {
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#9C896C'
  ctx.font = '20px Georgia, "Times New Roman", serif'
  ctx.fillText('CITYWALK PASSPORT', 70, 106)
  ctx.fillStyle = '#223B34'
  ctx.font = 'bold 56px "Songti SC", "STSong", "SimSun", serif'
  ctx.fillText('我的漫步护照', 68, 174)
  ctx.fillStyle = '#52645E'
  ctx.font = '22px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText('把走过的街巷，盖成一本小护照。', 70, 214)
  // 右上角砖红印章
  const cx = W - 118
  const cy = 132
  ctx.save()
  ctx.strokeStyle = '#C8603F'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(cx, cy, 58, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = 'rgba(200, 96, 63, 0.55)'
  ctx.lineWidth = 2
  if (typeof ctx.setLineDash === 'function') {
    ctx.setLineDash([6, 6])
  }
  ctx.beginPath()
  ctx.arc(cx, cy, 46, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  if (typeof ctx.setLineDash === 'function') {
    ctx.setLineDash([])
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#C8603F'
  ctx.font = 'bold 42px "Songti SC", "STSong", "SimSun", serif'
  ctx.fillText('漫', cx, cy + 2)
  ctx.font = '12px Georgia, "Times New Roman", serif'
  ctx.fillStyle = '#B16B50'
  ctx.fillText('CITYWALK', cx, cy - 34)
  ctx.fillText('PASSPORT', cx, cy + 36)
}

/**
 * 绘制深绿统计栏：已点亮地点、走过城市、走过省份三列与底部连续打卡/收藏信息。
 * @param ctx Canvas 2D 上下文
 * @param W 设计宽度
 * @param stats 当前统计
 */
function drawPosterStats(ctx: any, W: number, stats: WalkStats): void {
  const x = 60
  const y = 250
  const width = W - 120
  const height = 214
  ctx.save()
  roundRectPath(ctx, x, y, width, height, 28)
  ctx.fillStyle = '#223B34'
  ctx.fill()
  ctx.restore()
  const colWidth = width / 3
  ctx.save()
  ctx.strokeStyle = 'rgba(255, 253, 248, 0.14)'
  ctx.lineWidth = 2
  for (let i = 1; i < 3; i += 1) {
    ctx.beginPath()
    ctx.moveTo(x + colWidth * i, y + 42)
    ctx.lineTo(x + colWidth * i, y + 126)
    ctx.stroke()
  }
  ctx.restore()
  const centers = [x + colWidth * 0.5, x + colWidth * 1.5, x + colWidth * 2.5]
  const values = [
    `${stats.visitedSpotCount}/${stats.totalSpotCount}`,
    `${stats.visitedCityCount}/${stats.totalCityCount}`,
    `${stats.visitedProvinceCount}/${stats.totalProvinceCount}`,
  ]
  const labels = ['已点亮地点', '走过城市', '走过省份']
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = '#FFFDF8'
    ctx.font = 'bold 46px Georgia, "Times New Roman", serif'
    ctx.fillText(values[i], centers[i], y + 94)
    ctx.fillStyle = 'rgba(255, 253, 248, 0.62)'
    ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(labels[i], centers[i], y + 130)
  }
  ctx.fillStyle = 'rgba(255, 253, 248, 0.56)'
  ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText(`连续打卡 ${stats.currentStreak} 天 · 累计 ${stats.totalCheckinCount} 次 · 收藏 ${stats.favoriteCount} 个`, W / 2, y + 178)
}

/**
 * 绘制“最近盖下的印章”网格（最多 6 枚，3 列 2 行）：旋转双环印章 + 地点名 + 城市。
 * @param ctx Canvas 2D 上下文
 * @param W 设计宽度
 * @param H 设计高度
 * @param stamps 印章数组
 * @param totalVisited 已打卡地点总数（超过 6 时显示说明）
 */
function drawPosterStamps(ctx: any, W: number, H: number, stamps: PosterStamp[], totalVisited: number): void {
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#9C896C'
  ctx.font = '17px Georgia, "Times New Roman", serif'
  ctx.fillText('MY STAMPS', 70, 524)
  ctx.fillStyle = '#223B34'
  ctx.font = 'bold 34px "Songti SC", "STSong", "SimSun", serif'
  ctx.fillText('最近盖下的印章', 70, 560)
  const centers = [W / 2 - 205, W / 2, W / 2 + 205]
  const rowCenters = [650, 825]
  for (let i = 0; i < stamps.length; i += 1) {
    const stamp = stamps[i]
    const cx = centers[i % 3]
    const cy = rowCenters[Math.floor(i / 3)]
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate((stamp.angle * Math.PI) / 180)
    ctx.strokeStyle = '#C8603F'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0, 0, 47, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 2
    if (typeof ctx.setLineDash === 'function') {
      ctx.setLineDash([5, 5])
    }
    ctx.beginPath()
    ctx.arc(0, 0, 37, 0, Math.PI * 2)
    ctx.stroke()
    if (typeof ctx.setLineDash === 'function') {
      ctx.setLineDash([])
    }
    ctx.fillStyle = '#C8603F'
    ctx.font = 'bold 34px "Songti SC", "STSong", "SimSun", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(stamp.char, 0, 2)
    ctx.restore()
    ctx.fillStyle = '#223B34'
    ctx.font = '20px "Songti SC", "STSong", "SimSun", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(fitText(ctx, stamp.name, 190), cx, cy + 74)
    ctx.fillStyle = '#8D8A7C'
    ctx.font = '16px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.fillText(stamp.city, cx, cy + 98)
  }
  ctx.textAlign = 'center'
  ctx.fillStyle = '#9A9281'
  ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif'
  if (totalVisited > stamps.length) {
    ctx.fillText(`长图展示最近 ${stamps.length} 枚印章，共点亮 ${totalVisited} 个地点`, W / 2, 966)
  }
  ctx.font = '20px "Songti SC", "STSong", "SimSun", serif'
  ctx.fillText('每一枚印章，都是一次出发。', W / 2, Math.min(1010, H - 168))
}

/**
 * 绘制海报页脚：分隔线、品牌名、本地日期与手账短句。
 * @param ctx Canvas 2D 上下文
 * @param W 设计宽度
 * @param H 设计高度
 */
function drawPosterFooter(ctx: any, W: number, H: number): void {
  ctx.save()
  ctx.strokeStyle = '#DDD2BE'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(70, H - 136)
  ctx.lineTo(W - 70, H - 136)
  ctx.stroke()
  ctx.restore()
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#223B34'
  ctx.font = 'bold 18px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText('城市漫步 · 打卡地图', 70, H - 98)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#9A9281'
  ctx.font = '18px Georgia, "Times New Roman", serif'
  ctx.fillText(toDateKey(new Date()).replace(/-/g, '.'), W - 70, H - 98)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#8D8A7C'
  ctx.font = '20px "Songti SC", "STSong", "SimSun", serif'
  ctx.fillText('把走过的街巷，盖成一本小护照。', W / 2, H - 58)
}

Page({
  /** Canvas 2D 节点是否已就绪（onReady 之后为 true） */
  canvasReady: false,
  /** 最近一次查询到的 Canvas 节点，导出临时图片时复用 */
  canvasNode: null as any,

  data: {
    stats: EMPTY_STATS as WalkStats,
    stamps: [] as PosterStamp[],
    hasStamps: false,
    extraStampCount: 0,
    saving: false,
  },

  /** 首次加载：读取本地足迹并生成海报数据（画布尚未就绪，不在这里绘制） */
  onLoad() {
    this.refreshPosterData()
  },

  /** 每次显示：返回本页或从列表打卡回来时刷新数据并重绘（首次 onReady 前跳过，避免重复） */
  onShow() {
    if (this.canvasReady) {
      this.refreshPosterData()
    }
  },

  /** 画布就绪：标记就绪，并在已有足迹时绘制第一版海报 */
  onReady() {
    this.canvasReady = true
    if (this.data.hasStamps) {
      this.drawPoster()
    }
  },

  /**
   * 汇总当前足迹：统计、最近 6 枚印章、空状态标记与额外印章数。
   * 数据更新后，如果画布已就绪且存在打卡，则重新绘制海报。
   */
  refreshPosterData() {
    const checkins = loadCheckins()
    const favorites = loadFavorites()
    const stats = getWalkStats(checkins, favorites, spots, new Date(), getProvinces().length)
    const stamps = buildPosterStamps(checkins)
    const hasStamps = stats.visitedSpotCount > 0
    this.setData(
      {
        stats,
        stamps,
        hasStamps,
        extraStampCount: Math.max(0, stats.visitedSpotCount - stamps.length),
      },
      () => {
        if (hasStamps && this.canvasReady) {
          this.drawPoster()
        }
      },
    )
  },

  /**
   * 查询 #posterCanvas 节点并在 Canvas 2D 上绘制整张长图：
   * 按设备像素比设置分辨率，以 750 为设计宽度等比缩放后依次绘制背景、页头、统计、印章与页脚。
   */
  drawPoster() {
    if (!this.data.hasStamps) {
      return
    }
    wx.createSelectorQuery()
      .in(this)
      .select('#posterCanvas')
      .fields({ node: true, size: true })
      .exec((res: Array<{ node?: any; width?: number; height?: number }>) => {
        const target = res && res[0]
        if (!target || !target.node || !target.width || !target.height) {
          return
        }
        const canvas = target.node as any
        const ctx = canvas.getContext('2d') as any
        if (!ctx) {
          return
        }
        // 基础库 3.x 推荐 getWindowInfo；旧基础库没有时回退到 getSystemInfoSync
        const wxAny = wx as any
        const windowInfo = typeof wxAny.getWindowInfo === 'function' ? wxAny.getWindowInfo() : wx.getSystemInfoSync()
        const dpr = windowInfo && windowInfo.pixelRatio ? windowInfo.pixelRatio : 2
        canvas.width = Math.round(target.width * dpr)
        canvas.height = Math.round(target.height * dpr)
        const scaleX = target.width / 750
        const designHeight = target.height / scaleX
        ctx.scale(dpr * scaleX, dpr * scaleX)
        drawPosterBackground(ctx, 750, designHeight)
        drawPosterHeader(ctx, 750)
        drawPosterStats(ctx, 750, this.data.stats)
        drawPosterStamps(ctx, 750, designHeight, this.data.stamps, this.data.stats.visitedSpotCount)
        drawPosterFooter(ctx, 750, designHeight)
        this.canvasNode = canvas
      })
  },

  /**
   * 点击“保存到相册”：把画布导出为临时图片，再保存到系统相册。
   * 无足迹或正在保存时忽略；画布尚未生成时提示稍候；成功/失败都有明确提示并恢复按钮状态。
   */
  onSavePoster() {
    if (!this.data.hasStamps || this.data.saving) {
      return
    }
    if (!this.canvasNode) {
      wx.showToast({ title: '长图还在生成，请稍候', icon: 'none' })
      return
    }
    this.setData({ saving: true })
    const wxAny = wx as any
    wxAny.canvasToTempFilePath({
      canvas: this.canvasNode,
      fileType: 'png',
      quality: 1,
      success: (res: { tempFilePath?: string }) => {
        if (!res || !res.tempFilePath) {
          this.setData({ saving: false })
          wx.showToast({ title: '保存失败，请再试一次', icon: 'none' })
          return
        }
        wx.saveImageToPhotosAlbum({
          filePath: res.tempFilePath,
          success: () => {
            this.setData({ saving: false })
            wx.showToast({ title: '已保存到相册', icon: 'none' })
          },
          fail: (error: { errMsg?: string }) => {
            this.handleSaveError(error)
          },
        })
      },
      fail: () => {
        this.setData({ saving: false })
        wx.showToast({ title: '长图生成失败，请再试一次', icon: 'none' })
      },
    })
  },

  /**
   * 保存到相册失败时的统一处理：恢复按钮状态；权限被拒绝时引导用户去设置，其他错误仅提示重试。
   * @param error 失败回调的错误对象（errMsg 描述原因）
   */
  handleSaveError(error: { errMsg?: string }) {
    this.setData({ saving: false })
    const message = error && error.errMsg ? error.errMsg : ''
    const denied = message.indexOf('auth') !== -1 || message.indexOf('permission') !== -1
      || message.indexOf('deny') !== -1 || message.indexOf('authorize') !== -1
    if (!denied) {
      wx.showToast({ title: '保存失败，请再试一次', icon: 'none' })
      return
    }
    wx.showModal({
      title: '需要相册权限',
      content: '请在设置中允许“保存到相册”，再回来保存长图。',
      confirmText: '去设置',
      confirmColor: '#223B34',
      success: res => {
        if (res.confirm) {
          wx.openSetting({})
        }
      },
    })
  },

  /**
   * 分享给好友：标题带上已点亮地点数与走过城市数，点击卡片回到首页。
   * @returns 微信分享配置对象
   */
  onShareAppMessage() {
    const stats = this.data.stats
    return {
      title: `我的城市漫步护照：点亮 ${stats.visitedSpotCount} 个地点，走过 ${stats.visitedCityCount} 座城市`,
      path: '/pages/index/index',
    }
  },

  /** 空状态按钮：进入地点列表挑一个地点打卡 */
  onGoSpots() {
    wx.navigateTo({ url: '/pages/spots/spots' })
  },
})
