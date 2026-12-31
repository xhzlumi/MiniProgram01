/**
 * 路线执行辅助纯函数测试：utils/route-session.ts
 * 运行：node scripts/route-session.test.js
 *
 * 覆盖 P0：今日打卡判断、路线进度（累计 / 今日 / 百分比 / 全部完成 / 空路线）。
 */
const fs = require('fs')
const path = require('path')

function loadTypeScript() {
  const candidates = [
    process.env.TYPESCRIPT_PATH,
    path.join(__dirname, '..', 'node_modules', 'typescript', 'lib', 'typescript.js'),
    'D:/WeChatTool/微信web开发者工具/resources/vsextensions/node_modules/typescript/lib/typescript.js',
    'C:/Program Files (x86)/Tencent/微信web开发者工具/resources/vsextensions/node_modules/typescript/lib/typescript.js',
  ].filter(Boolean)
  for (const candidate of candidates) {
    try {
      return require(candidate)
    } catch (error) {
      // try next
    }
  }
  throw new Error('找不到 TypeScript 编译器，请设置环境变量 TYPESCRIPT_PATH')
}

const ts = loadTypeScript()
const root = path.resolve(__dirname, '..')

function loadTsModule(relativePath, customRequire) {
  const sourcePath = path.join(root, relativePath)
  const source = fs.readFileSync(sourcePath, 'utf8')
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  const moduleShim = { exports: {} }
  new Function('module', 'exports', 'require', js)(moduleShim, moduleShim.exports, customRequire || (() => ({})))
  return moduleShim.exports
}

const session = loadTsModule('miniprogram/utils/route-session.ts')
const { getRouteProgress, hasCheckinOnDate } = session

let passed = 0
let failed = 0

function test(name, run) {
  try {
    run()
    passed += 1
    console.log(`PASS  ${name}`)
  } catch (error) {
    failed += 1
    console.error(`FAIL  ${name}\n      ${error.message}`)
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) throw new Error(`${label}: 期望 ${expected}，实际 ${actual}`)
}

const TODAY = '2026-12-31'
const YESTERDAY = '2026-12-30'
const FIXTURE = {
  spot_001: [{ date: TODAY, ts: 1 }],
  spot_002: [{ date: YESTERDAY, ts: 2 }],
  spot_003: [{ date: TODAY, ts: 3 }, { date: YESTERDAY, ts: 4 }],
}

test('hasCheckinOnDate：按自然日精确匹配，空记录 / 其它日期不算', () => {
  assertEqual(hasCheckinOnDate(FIXTURE, 'spot_001', TODAY), true, '今天有记录')
  assertEqual(hasCheckinOnDate(FIXTURE, 'spot_001', YESTERDAY), false, '昨天没有记录')
  assertEqual(hasCheckinOnDate(FIXTURE, 'spot_002', TODAY), false, '仅昨天有记录')
  assertEqual(hasCheckinOnDate(FIXTURE, 'spot_002', YESTERDAY), true, '昨天有记录')
  assertEqual(hasCheckinOnDate(FIXTURE, 'spot_999', TODAY), false, '不存在的地点')
  assertEqual(hasCheckinOnDate({ spot_004: [] }, 'spot_004', TODAY), false, '空数组不算打卡')
})

test('getRouteProgress：累计 / 今日分别统计；昨天打过的今天不算完成', () => {
  const progress = getRouteProgress(['spot_001', 'spot_002', 'spot_003', 'spot_004'], FIXTURE, TODAY)
  assertEqual(progress.total, 4, '总站数')
  assertEqual(progress.checked, 3, '累计已打卡 3 站')
  assertEqual(progress.checkedToday, 2, '今日已打卡 2 站（spot_001、spot_003）')
  assertEqual(progress.todayPercent, 50, '今日进度 2/4 = 50%')
  assertEqual(progress.allCheckedToday, false, '未全部完成')
})

test('getRouteProgress：全部站点今日已打卡 → 100% 且 allCheckedToday=true', () => {
  const allToday = {
    spot_001: [{ date: TODAY, ts: 1 }],
    spot_002: [{ date: TODAY, ts: 2 }],
    spot_003: [{ date: TODAY, ts: 3 }],
  }
  const progress = getRouteProgress(['spot_001', 'spot_002', 'spot_003'], allToday, TODAY)
  assertEqual(progress.checked, 3, '累计 3 站')
  assertEqual(progress.checkedToday, 3, '今日 3 站')
  assertEqual(progress.todayPercent, 100, '进度 100%')
  assertEqual(progress.allCheckedToday, true, '全部完成')
})

test('getRouteProgress：空路线 / 无打卡 → 全 0，不出现 NaN', () => {
  const empty = getRouteProgress([], {}, TODAY)
  assertEqual(empty.total, 0, '空路线总数')
  assertEqual(empty.checked, 0, '空路线累计')
  assertEqual(empty.checkedToday, 0, '空路线今日')
  assertEqual(empty.todayPercent, 0, '空路线百分比')
  assertEqual(empty.allCheckedToday, false, '空路线不算全部完成')

  const none = getRouteProgress(['spot_001', 'spot_002'], {}, TODAY)
  assertEqual(none.total, 2, '无打卡总站数')
  assertEqual(none.checked, 0, '无打卡累计')
  assertEqual(none.checkedToday, 0, '无打卡今日')
  assertEqual(none.todayPercent, 0, '无打卡百分比')
  assertEqual(none.allCheckedToday, false, '无打卡未完成')
})

test('getRouteProgress：百分比四舍五入（1/3=33、2/3=67），同站多条记录只算一次', () => {
  const onlyOne = { spot_001: [{ date: TODAY, ts: 1 }] }
  const one = getRouteProgress(['spot_001', 'spot_002', 'spot_003'], onlyOne, TODAY)
  assertEqual(one.todayPercent, 33, '1/3 四舍五入为 33')
  const two = { spot_001: [{ date: TODAY, ts: 1 }], spot_003: [{ date: TODAY, ts: 3 }, { date: TODAY, ts: 5 }] }
  const progress = getRouteProgress(['spot_001', 'spot_002', 'spot_003'], two, TODAY)
  assertEqual(progress.checkedToday, 2, '同站多条今日记录只算 1 站')
  assertEqual(progress.todayPercent, 67, '2/3 四舍五入为 67')
})

/* ------------------------- P1：路线保存 / 恢复 ------------------------- */

const { parseSavedRoute, buildSavedRoute, sanitizeSavedRoute, SAVED_ROUTE_KEY } = session

function assertDeepEqual(actual, expected, label) {
  const a = JSON.stringify(actual)
  const b = JSON.stringify(expected)
  if (a !== b) throw new Error(`${label}: 期望 ${b}，实际 ${a}`)
}

test('parseSavedRoute：基础解析与规范化（去重、排除起点、最多 10 个、容错）', () => {
  const valid = parseSavedRoute({
    cityId: 'sichuan-chengdu',
    startId: 'spot_001',
    selectedIds: ['spot_002', 'spot_002', 'spot_001', '', 5, 'spot_003'],
    updatedAt: 99,
  })
  assertDeepEqual(valid, { cityId: 'sichuan-chengdu', startId: 'spot_001', selectedIds: ['spot_002', 'spot_003'], updatedAt: 99 }, '规范化结果')

  assertEqual(parseSavedRoute(null), null, 'null 不合法')
  assertEqual(parseSavedRoute([]), null, '数组不合法')
  assertEqual(parseSavedRoute({}), null, '空对象不合法')
  assertEqual(parseSavedRoute({ cityId: 'a', startId: 's', selectedIds: 'x' }), null, 'selectedIds 非数组不合法')
  assertEqual(parseSavedRoute({ cityId: 'a', startId: 's', selectedIds: [] }), null, '空勾选不合法')
  assertEqual(parseSavedRoute({ cityId: 'a', startId: 's', selectedIds: ['s'] }), null, '只剩起点不合法')
  assertEqual(parseSavedRoute({ cityId: 'a', startId: 's', selectedIds: ['b'], updatedAt: 'oops' }).updatedAt, 0, '非法 updatedAt 置 0')

  const many = Array.from({ length: 15 }, (_, i) => `spot_${i}`)
  const limited = parseSavedRoute({ cityId: 'a', startId: 's', selectedIds: many, updatedAt: 1 })
  assertEqual(limited.selectedIds.length, 10, '最多保留 10 个勾选')
  assertEqual(SAVED_ROUTE_KEY, 'citywalk:route:v1', '保存 key 固定为 citywalk:route:v1')
})

test('buildSavedRoute：生成可保存路线；无有效勾选 / 缺参数返回 null', () => {
  assertDeepEqual(buildSavedRoute('city', 'start', ['a', 'b', 'a', 'start'], 123), { cityId: 'city', startId: 'start', selectedIds: ['a', 'b'], updatedAt: 123 }, '清理重复与起点')
  assertEqual(buildSavedRoute('city', 'start', [], 123), null, '空勾选不保存')
  assertEqual(buildSavedRoute('city', 'start', ['start'], 123), null, '只有起点不保存')
  assertEqual(buildSavedRoute('', 'start', ['a'], 123), null, '缺城市不保存')
  assertEqual(buildSavedRoute('city', '', ['a'], 123), null, '缺起点不保存')
  const many = Array.from({ length: 12 }, (_, i) => `p${i}`)
  assertEqual(buildSavedRoute('city', 'start', many, 1).selectedIds.length, 10, '最多保存 10 个')
})

test('sanitizeSavedRoute：校验城市 / 起点 / 勾选是否仍在当前城市可用地点内', () => {
  const raw = { cityId: 'c', startId: 's', selectedIds: ['a', 'b', 'z', 's'], updatedAt: 7 }
  assertDeepEqual(sanitizeSavedRoute(raw, 'c', ['s', 'a', 'b', 'x']), { cityId: 'c', startId: 's', selectedIds: ['a', 'b'], updatedAt: 7 }, '过滤无效勾选')
  assertEqual(sanitizeSavedRoute(raw, 'other', ['s', 'a', 'b', 'z']), null, '城市不一致')
  assertEqual(sanitizeSavedRoute({ ...raw, startId: 'q' }, 'c', ['s', 'a', 'b']), null, '起点不在可用地点')
  assertEqual(sanitizeSavedRoute({ ...raw, selectedIds: ['z'] }, 'c', ['s', 'a', 'b']), null, '勾选全部无效')
  assertEqual(sanitizeSavedRoute({ ...raw, selectedIds: ['s', 'z'] }, 'c', ['s', 'a', 'b']), null, '勾选只剩起点/无效')
  assertEqual(sanitizeSavedRoute(null, 'c', ['s']), null, 'null 输入')
})

test('route-store：保存 / 读取 / 清除往返；只写独立 key；异常安全降级', () => {
  const storage = {}
  global.wx = {
    getStorageSync(key) {
      return storage[key]
    },
    setStorageSync(key, value) {
      storage[key] = value
    },
    removeStorageSync(key) {
      delete storage[key]
    },
  }
  const routeStore = loadTsModule('miniprogram/utils/route-store.ts', id => {
    if (id === './route-session') return session
    return {}
  })
  const { loadSavedRoute, saveSavedRoute, clearSavedRoute } = routeStore

  Object.keys(storage).forEach(key => delete storage[key])
  const route = { cityId: 'sichuan-chengdu', startId: 'spot_001', selectedIds: ['spot_002', 'spot_003'], updatedAt: 123456 }
  assertEqual(saveSavedRoute(route), true, '保存成功')
  assert(storage['citywalk:route:v1'] !== undefined, '写入独立 key')
  assertEqual(Object.keys(storage).length, 1, '只写一个 key，不触碰其它存储')

  const loaded = loadSavedRoute()
  assertDeepEqual(loaded, route, '读取结果与保存一致')
  loaded.selectedIds.push('spot_004')
  assertEqual(loadSavedRoute().selectedIds.length, 2, '读取返回副本，不影响存储')

  clearSavedRoute()
  assertEqual(loadSavedRoute(), null, '清除后读取为 null')

  storage['citywalk:route:v1'] = { cityId: 'x' }
  assertEqual(loadSavedRoute(), null, '存储内容不合法时返回 null')
  storage['citywalk:route:v1'] = 'garbage'
  assertEqual(loadSavedRoute(), null, '存储非对象时返回 null')

  const realGet = global.wx.getStorageSync
  const realSet = global.wx.setStorageSync
  const realRemove = global.wx.removeStorageSync
  global.wx.getStorageSync = () => {
    throw new Error('read fail')
  }
  assertEqual(loadSavedRoute(), null, '读取异常安全返回 null')
  global.wx.getStorageSync = realGet
  global.wx.setStorageSync = () => {
    throw new Error('write fail')
  }
  assertEqual(saveSavedRoute(route), false, '写入异常返回 false')
  global.wx.setStorageSync = realSet
  global.wx.removeStorageSync = () => {
    throw new Error('remove fail')
  }
  let threw = false
  try {
    clearSavedRoute()
  } catch (error) {
    threw = true
  }
  assertEqual(threw, false, '清除异常不抛错')
  global.wx.removeStorageSync = realRemove
})

console.log(`\n结果：${passed} 通过，${failed} 失败`)
process.exit(failed > 0 ? 1 : 0)
