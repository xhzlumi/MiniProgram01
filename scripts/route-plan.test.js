/**
 * 路线规划纯函数测试：utils/route.ts
 * 运行：node scripts/route-plan.test.js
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

const mapModule = loadTsModule('miniprogram/utils/map.ts')
const routeModule = loadTsModule('miniprogram/utils/route.ts', (id) => {
  if (id === './map') return mapModule
  return {}
})
const {
  haversineKm,
  buildRoutePlan,
  estimateWalkMinutes,
  formatRouteDistance,
  formatRouteDuration,
} = routeModule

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

function assertClose(actual, expected, tolerance, label) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: 期望约 ${expected}，实际 ${actual}`)
  }
}

function makeSpot(id, latitude, longitude) {
  return {
    id,
    name: id,
    city: '测试城市',
    district: '测试区',
    category: '街巷',
    address: '',
    latitude,
    longitude,
    cover: '',
    summary: '',
    description: '',
    tips: [],
  }
}

test('Haversine：同一点距离为 0，已知两点距离在合理范围', () => {
  const a = makeSpot('a', 30.65774, 104.05987)
  const b = makeSpot('b', 30.65774, 104.05987)
  assertEqual(haversineKm(a, b), 0, '同一点距离')
  const c = makeSpot('c', 30.65774, 104.06987)
  const d = haversineKm(a, c)
  assert(d > 0.9 && d < 1.0, `成都经度差 0.01° 约 0.96km，实际 ${d}`)
})

test('空停靠点：只返回起点', () => {
  const start = makeSpot('start', 30.65774, 104.05987)
  const plan = buildRoutePlan(start, [])
  assertEqual(plan.orderedSpots.length, 1, 'orderedSpots 长度')
  assertEqual(plan.orderedSpots[0].id, 'start', '首站是起点')
  assertEqual(plan.legs.length, 0, 'legs 长度')
  assertEqual(plan.totalKm, 0, 'totalKm')
  assertEqual(plan.estimatedMinutes, 0, 'estimatedMinutes')
})

test('线性分布：路线按由近到远访问', () => {
  const start = makeSpot('start', 30.0, 0)
  const c = makeSpot('c', 30.0, 0.03)
  const a = makeSpot('a', 30.0, 0.01)
  const b = makeSpot('b', 30.0, 0.02)
  const plan = buildRoutePlan(start, [c, a, b])
  const ids = plan.orderedSpots.map(spot => spot.id)
  assertEqual(ids.join(','), 'start,a,b,c', '访问顺序')
  assertEqual(plan.legs.length, 3, 'legs 数量')
  assertClose(plan.totalKm, haversineKm(start, c), 1e-6, '总距离应为从起点到终点的直线距离')
})

test('去重与排除：起点重复、停靠点重复都会被去掉', () => {
  const start = makeSpot('start', 30.0, 0)
  const a = makeSpot('a', 30.0, 0.01)
  const b = makeSpot('b', 30.0, 0.02)
  const plan = buildRoutePlan(start, [a, start, a, b, b])
  const ids = plan.orderedSpots.map(spot => spot.id)
  assertEqual(ids.length, 3, '去重后的站点数')
  assertEqual(ids[0], 'start', '起点在第一个')
  assert(ids.indexOf('a') > 0 && ids.indexOf('b') > 0, '两站都存在')
})

test('非法坐标：起点非法返回空计划，停靠点非法被忽略', () => {
  const start = makeSpot('start', 30.0, 0)
  const invalidStart = makeSpot('bad', NaN, 0)
  const invalidStop = makeSpot('badstop', 30.0, 999)
  const a = makeSpot('a', 30.0, 0.01)
  assertEqual(buildRoutePlan(invalidStart, [a]).orderedSpots.length, 0, '非法起点返回空计划')
  const plan = buildRoutePlan(start, [invalidStop, a])
  assertEqual(plan.orderedSpots.length, 2, '非法停靠点被忽略')
  assertEqual(plan.orderedSpots[1].id, 'a', '合法停靠点保留')
})

test('时间与格式化：估算与显示', () => {
  assertEqual(estimateWalkMinutes(0), 0, '0km 时间')
  assertEqual(estimateWalkMinutes(5), 87, '5km 估算时间（含 1.3 绕行系数）')
  assertEqual(formatRouteDistance(0.5), '500 m', '小于 1km 显示 m')
  assertEqual(formatRouteDistance(2.34), '2.3 km', '大于 1km 显示 km')
  assertEqual(formatRouteDuration(0), '0 分钟', '0 分钟')
  assertEqual(formatRouteDuration(45), '约 45 分钟', '小于 60 分钟')
  assertEqual(formatRouteDuration(60), '约 1 小时', '整小时')
  assertEqual(formatRouteDuration(87), '约 1 小时 27 分钟', '小时+分钟')
})

console.log(`\n结果：${passed} 通过，${failed} 失败`)
process.exit(failed > 0 ? 1 : 0)
