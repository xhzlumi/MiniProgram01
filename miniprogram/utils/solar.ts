// @ts-nocheck
const terms = require('../data/terms')
const dateUtil = require('./date')

function pad(n) {
  return n < 10 ? '0' + n : '' + n
}

function dateForYear(term, year) {
  return year + '-' + pad(term.month) + '-' + pad(term.day)
}

// 根据当前日期推算：当前节气、下一个节气、距下一个节气的天数
// 说明：日期按每个节气的固定月/日近似计算，演示足够；真实项目请使用天文历法数据。
function getCurrentInfo(now) {
  const d = now || new Date()
  const year = d.getFullYear()
  const today = dateUtil.formatDate(d)
  const all = []
  ;[year - 1, year, year + 1].forEach(y => {
    terms.forEach(t => {
      all.push({ term: t, date: dateForYear(t, y) })
    })
  })
  all.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

  let current = null
  let next = null
  let prev = null
  for (let i = 0; i < all.length; i++) {
    if (all[i].date <= today) {
      prev = all[i]
    } else if (!next) {
      next = all[i]
    }
  }
  current = prev ? prev.term : all[all.length - 1].term
  next = next || all[all.length - 1]
  return {
    current,
    nextTerm: next.term,
    nextDate: next.date,
    countdown: dateUtil.diffDays(today, next.date),
  }
}

function byId(id) {
  return terms.find(t => t.id === id)
}

module.exports = { getCurrentInfo, byId, dateForYear }
