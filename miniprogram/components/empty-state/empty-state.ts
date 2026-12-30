Component({
  properties: {
    /** 印章圈里的大字（如 想 / 报 / 印 / 空），建议 1 个字 */
    mark: { type: String, value: '' },
    /** 主标题 */
    title: { type: String, value: '' },
    /** 说明文字 */
    sub: { type: String, value: '' },
    /** 主按钮文案；为空时不显示主按钮 */
    buttonText: { type: String, value: '' },
    /** 次按钮文案；为空时不显示（与主按钮并排，用于“查看全国 + 切换城市”这类双动作空状态） */
    secondaryText: { type: String, value: '' },
  },

  methods: {
    /**
     * 点击主按钮（E4）：向父页面抛出 action 事件，由页面决定跳转列表、清除筛选等动作。
     */
    onPrimaryTap() {
      this.triggerEvent('action')
    },

    /**
     * 点击次按钮（E4）：向父页面抛出 secondary 事件（如空城市时的“切换城市”）。
     */
    onSecondaryTap() {
      this.triggerEvent('secondary')
    },
  },
})
