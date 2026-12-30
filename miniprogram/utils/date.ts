// @ts-nocheck
function pad(n) {
  return n < 10 ? '0' + n : '' + n
}

function formatDate(d) {
  const date = d || new Date()
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}

function today() {
  return formatDate(new Date())
}

function parseDate(str) {
  const p = str.split('-').map(Number)
  return new Date(p[0], p[1] - 1, p[2])
}

function diffDays(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000)
}

function buildMonth(year, month) {
  const first = new Date(year, month - 1, 1)
  const daysInMonth = new Date(year, month, 0).getDate()
  const firstWeekday = first.getDay()
  const cells = []
  for (let i = 0; i < firstWeekday; i++) {
    cells.push({ empty: true, key: 'e' + i, day: '', date: '', isToday: false })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const date = year + '-' + pad(month) + '-' + pad(d)
    cells.push({ empty: false, key: date, day: d, date, isToday: date === today() })
  }
  return { title: year + ' 年 ' + month + ' 月', year, month, cells }
}

function addMonths(year, month, delta) {
  const d = new Date(year, month - 1 + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

module.exports = { formatDate, today, parseDate, diffDays, buildMonth, addMonths }
