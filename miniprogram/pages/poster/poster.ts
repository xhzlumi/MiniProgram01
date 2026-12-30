// @ts-nocheck
const terms = require('../../data/terms')
const solar = require('../../utils/solar')
const dateUtil = require('../../utils/date')

function wrapLines(ctx, text, maxWidth) {
  const lines = []
  let line = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const test = line + ch
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line)
      line = ch
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

Page({
  data: {
    term: null,
    posterPath: '',
  },

  onLoad(options) {
    const info = solar.getCurrentInfo(new Date())
    const id = options && options.id
    const term = terms.find(t => t.id === id) || info.current
    this.setData({ term })
    wx.setNavigationBarTitle({ title: term.name + ' · 节气海报' })
  },

  onReady() {
    this.drawPoster()
  },

  drawPoster() {
    const term = this.data.term
    if (!term) return
    const query = wx.createSelectorQuery()
    query
      .select('#posterCanvas')
      .fields({ node: true, size: true })
      .exec(res => {
        if (!res || !res[0] || !res[0].node) {
          wx.showToast({ title: '画布初始化失败，请重试', icon: 'none' })
          return
        }
        const canvas = res[0].node
        const ctx = canvas.getContext('2d')
        let dpr = 2
        try {
          dpr = (wx.getWindowInfo ? wx.getWindowInfo().pixelRatio : wx.getSystemInfoSync().pixelRatio) || 2
        } catch (e) {
          dpr = 2
        }
        const w = res[0].width
        const h = res[0].height
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
        ctx.scale(dpr, dpr)
        this.paint(ctx, w, h, term)
        wx.canvasToTempFilePath({
          canvas,
          fileType: 'png',
          success: r => {
            this.setData({ posterPath: r.tempFilePath })
          },
          fail: err => {
            console.log('canvasToTempFilePath fail', err)
          },
        })
      })
  },

  paint(ctx, w, h, term) {
    const accent = term.accent || '#B4432E'
    ctx.clearRect(0, 0, w, h)

    // 宣纸底色
    const bg = ctx.createLinearGradient(0, 0, w, h)
    bg.addColorStop(0, '#FBF5E9')
    bg.addColorStop(0.55, '#F4EDE0')
    bg.addColorStop(1, '#EADCC5')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)

    // 装饰圆晕
    ctx.beginPath()
    ctx.arc(w * 0.78, h * 0.2, w * 0.28, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(180, 67, 46, 0.055)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(w * 0.16, h * 0.82, w * 0.3, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(63, 93, 74, 0.05)'
    ctx.fill()

    // 双线边框
    ctx.strokeStyle = 'rgba(140, 100, 60, 0.45)'
    ctx.lineWidth = 1
    ctx.strokeRect(12, 12, w - 24, h - 24)
    ctx.strokeStyle = 'rgba(140, 100, 60, 0.22)'
    ctx.strokeRect(18, 18, w - 36, h - 36)

    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'

    // 顶部小字 + 节气印章
    ctx.fillStyle = '#8C8473'
    ctx.font = '11px "Songti SC", "SimSun", serif'
    ctx.fillText('二 十 四 节 气', w / 2, 48)

    ctx.fillStyle = accent
    ctx.fillRect(w - 62, 34, 30, 30)
    ctx.fillStyle = '#FBF3E6'
    ctx.font = 'bold 18px "KaiTi", "STKaiti", serif'
    ctx.fillText(term.seal, w - 47, 56)

    // 节气大字
    ctx.fillStyle = '#2C2A25'
    ctx.font = 'bold 56px "KaiTi", "STKaiti", "Kaiti SC", "SimSun", serif'
    ctx.fillText(term.name, w / 2, 114)

    ctx.strokeStyle = accent
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(w / 2 - 22, 128)
    ctx.lineTo(w / 2 + 22, 128)
    ctx.stroke()

    // 日期与题句
    ctx.fillStyle = '#6F685A'
    ctx.font = '13px "Songti SC", "SimSun", serif'
    ctx.fillText(term.month + ' 月 ' + term.day + ' 日 · ' + term.season + ' 季', w / 2, 152)
    ctx.fillStyle = '#3F3A31'
    ctx.font = '16px "KaiTi", "STKaiti", "Kaiti SC", serif'
    ctx.fillText(term.tagline, w / 2, 178)

    ctx.strokeStyle = 'rgba(140, 100, 60, 0.25)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(46, 198)
    ctx.lineTo(w - 46, 198)
    ctx.stroke()

    // 三候
    const labels = ['一候', '二候', '三候']
    for (let i = 0; i < 3; i++) {
      const cx = w / 2 + (i - 1) * (w * 0.27)
      ctx.fillStyle = accent
      ctx.font = '11px "Songti SC", "SimSun", serif'
      ctx.fillText(labels[i], cx, 222)
      ctx.fillStyle = '#3F3A31'
      ctx.font = '14px "KaiTi", "STKaiti", "Kaiti SC", serif'
      ctx.fillText(term.hou[i] || '', cx, 244)
    }

    // 诗词
    const startY = 288
    const lineHeight = 26
    ctx.fillStyle = '#2C2A25'
    ctx.font = '17px "KaiTi", "STKaiti", "Kaiti SC", "SimSun", serif'
    const lines = wrapLines(ctx, term.poem.text, w - 84)
    lines.forEach((line, i) => {
      ctx.fillText(line, w / 2, startY + i * lineHeight)
    })
    const authorY = startY + lines.length * lineHeight + 2
    ctx.fillStyle = '#8C8473'
    ctx.font = '11px "Songti SC", "SimSun", serif'
    ctx.fillText('—— ' + term.poem.author + '《' + term.poem.title + '》', w / 2, authorY)

    // 习俗与落款
    ctx.fillStyle = '#6F685A'
    ctx.font = '12px "Songti SC", "SimSun", serif'
    ctx.fillText(term.customs.join(' · '), w / 2, h - 92)
    ctx.fillStyle = '#9A9080'
    ctx.font = '10px "Songti SC", "SimSun", serif'
    ctx.fillText('我的节气手账 · ' + dateUtil.formatDate(new Date()), w / 2, h - 46)
  },

  onSave() {
    const filePath = this.data.posterPath
    if (!filePath) {
      wx.showToast({ title: '海报还在生成中，请稍候', icon: 'none' })
      return
    }
    wx.saveImageToPhotosAlbum({
      filePath,
      success: () => {
        wx.showToast({ title: '已保存到相册', icon: 'success' })
      },
      fail: err => {
        const msg = (err && err.errMsg) || ''
        if (msg.indexOf('auth deny') > -1 || msg.indexOf('authorize') > -1) {
          wx.showModal({
            title: '需要相册权限',
            content: '请在设置中允许「节气手账」保存图片到相册',
            confirmText: '去设置',
            success: r => {
              if (r.confirm) wx.openSetting()
            },
          })
        } else {
          wx.showToast({ title: '保存失败，可尝试真机预览', icon: 'none' })
        }
      },
    })
  },

  goBack() {
    wx.navigateBack({ delta: 1 })
  },
})
