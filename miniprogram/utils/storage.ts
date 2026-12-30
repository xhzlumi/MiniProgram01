// @ts-nocheck
const dateUtil = require('./date')

const PREFIX = 'solar_v1_'

function read(key, fallback) {
  try {
    const v = wx.getStorageSync(PREFIX + key)
    return v === '' || v === undefined || v === null ? fallback : v
  } catch (e) {
    return fallback
  }
}

function write(key, value) {
  try {
    wx.setStorageSync(PREFIX + key, value)
    return true
  } catch (e) {
    return false
  }
}

/* ---------- 收藏：key 形如 term:dongzhi / poem:dongzhi ---------- */
function getFavorites() {
  const list = read('favorites', [])
  return Array.isArray(list) ? list : []
}

function isFavorite(key) {
  return getFavorites().indexOf(key) > -1
}

// 返回切换后是否为“已收藏”
function toggleFavorite(key) {
  const list = getFavorites()
  const i = list.indexOf(key)
  if (i > -1) {
    list.splice(i, 1)
  } else {
    list.push(key)
  }
  write('favorites', list)
  return i === -1
}

/* ---------- 签到 ---------- */
function getSignins() {
  const list = read('signins', [])
  return Array.isArray(list) ? list : []
}

// 返回 true 表示本次新增成功；当天已签到返回 false
function addSignin() {
  const date = dateUtil.today()
  const list = getSignins()
  if (list.indexOf(date) > -1) return false
  list.unshift(date)
  write('signins', list)
  return true
}

function getSigninStats() {
  const signins = getSignins()
  const dateSet = {}
  signins.forEach(d => {
    dateSet[d] = true
  })
  const today = dateUtil.today()
  let streak = 0
  const cursor = new Date()
  if (!dateSet[today]) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (dateSet[dateUtil.formatDate(cursor)]) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return {
    total: Object.keys(dateSet).length,
    streak,
    signedToday: !!dateSet[today],
    dateSet,
  }
}

module.exports = {
  getFavorites,
  isFavorite,
  toggleFavorite,
  getSignins,
  addSignin,
  getSigninStats,
}
