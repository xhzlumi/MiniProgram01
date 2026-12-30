Component({
  properties: {
    /** 上方小号英文标题（eyebrow），如 RECENT WALKS / HEATMAP */
    eyebrow: { type: String, value: '' },
    /** 中文衬线标题 */
    title: { type: String, value: '' },
    /** 右侧补充文案（计数、区间等）；为空时不显示 */
    extra: { type: String, value: '' },
    /** 是否带独立区块的上下外边距（默认 true；卡片内部传 false） */
    spaced: { type: Boolean, value: true },
    /** 是否使用卡片内小号规格（标题 32rpx、extra 21rpx、顶部对齐；默认 false 为 40rpx 独立区块规格） */
    small: { type: Boolean, value: false },
  },
})
