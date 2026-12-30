/**
 * 地图纯函数测试：utils/map.ts（computeCityViewport / hasValidCoordinate）
 * 运行：node scripts/map-viewport.test.js
 * 依赖：TypeScript 编译器（优先项目 node_modules，其次微信开发者工具内置版本）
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
      // 继续尝试下一个路径
    }
  }
  throw new Error('找不到 TypeScript 编译器，请设置环境变量 TYPESCRIPT_PATH 指向 typescript.js')
}

const ts = loadTypeScript()
const root = path.resolve(__dirname, '..')
const sourcePath = path.join(root, 'miniprogram', 'utils', 'map.ts')
const source = fs.readFileSync(sourcePath, 'utf8')
const transpiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText

const moduleShim = { exports: {} }
// map.ts 只导入类型，编译后通常被移除；这里给一个空 require 兜底
new Function('module', 'exports', 'require', transpiled)(moduleShim, moduleShim.exports, () => ({}))
const { computeCityViewport, hasValidCoordinate } = moduleShim.exports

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
  if (actual !== expected) {
    throw new Error(`${label}: 期望 ${expected}，实际 ${actual}`)
  }
}

function makeSpot(latitude, longitude) {
  return {
    id: 'test',
    name: '测试地点',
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

test('坐标校验：正常/缺失/越界', () => {
  assertEqual(hasValidCoordinate(makeSpot(30.65, 104.06)), true, '正常坐标')
  assertEqual(hasValidCoordinate(makeSpot(NaN, 104.06)), false, 'NaN 纬度')
  assertEqual(hasValidCoordinate(makeSpot(30.65, Infinity)), false, 'Infinity 经度')
  assertEqual(hasValidCoordinate(makeSpot(91, 104.06)), false, '纬度越界')
  assertEqual(hasValidCoordinate(makeSpot(30.65, -181)), false, '经度越界')
  assertEqual(hasValidCoordinate({ latitude: '30.65', longitude: 104.06 }), false, '字符串坐标')
})

test('空列表 / 全部非法坐标 -> 默认视野', () => {
  const empty = computeCityViewport([])
  assertEqual(empty.latitude, 0, '空列表 latitude')
  assertEqual(empty.longitude, 0, '空列表 longitude')
  assertEqual(empty.scale, 11, '空列表 scale')
  const invalidOnly = computeCityViewport([makeSpot(NaN, 104.06), makeSpot(30.65, 999)])
  assertEqual(invalidOnly.latitude, 0, '非法坐标 latitude')
  assertEqual(invalidOnly.longitude, 0, '非法坐标 longitude')
  assertEqual(invalidOnly.scale, 11, '非法坐标 scale')
})

test('单点城市：定位到该点并使用较近视野', () => {
  const viewport = computeCityViewport([makeSpot(30.65774, 104.05987)])
  assertEqual(viewport.latitude, 30.65774, '单点 latitude')
  assertEqual(viewport.longitude, 104.05987, '单点 longitude')
  assertEqual(viewport.scale, 15, '单点 scale')
})

test('单点 + 非法坐标：仍按单点处理', () => {
  const viewport = computeCityViewport([makeSpot(NaN, 104.06), makeSpot(30.65774, 104.05987)])
  assertEqual(viewport.scale, 15, '混合单点 scale')
  assertEqual(viewport.latitude, 30.65774, '混合单点 latitude')
})

test('常规多点：取包围盒中心并按跨度计算 scale', () => {
  // 约 1.11km 南北跨度 -> 缩放级别 14
  const viewport = computeCityViewport([makeSpot(30.65, 104.06), makeSpot(30.66, 104.06)])
  assertEqual(viewport.latitude, 30.655, '两点 latitude')
  assertEqual(viewport.longitude, 104.06, '两点 longitude')
  assertEqual(viewport.scale, 14, '两点 scale')
})

test('成都 6 个地点的坐标跨度 -> scale 11', () => {
  const chengduLike = [
    makeSpot(30.6315, 104.053),
    makeSpot(30.67101, 104.12409),
  ]
  const viewport = computeCityViewport(chengduLike)
  assertEqual(viewport.scale, 11, '成都跨度 scale')
  assert(Math.abs(viewport.latitude - 30.651255) < 0.000001, `成都中心纬度偏差过大：${viewport.latitude}`)
  assert(Math.abs(viewport.longitude - 104.088545) < 0.000001, `成都中心经度偏差过大：${viewport.longitude}`)
})

test('跨城/极端大跨度：scale 被限制在最小值 4', () => {
  const crossCity = [
    makeSpot(30.6315, 104.053),
    makeSpot(30.67101, 104.12409),
    makeSpot(30.2417, 120.1362),
    makeSpot(30.3108, 120.1698),
  ]
  const viewport = computeCityViewport(crossCity)
  assertEqual(viewport.scale, 4, '跨城 scale')
})

test('极小跨度：scale 被限制在最大值 16', () => {
  const tiny = computeCityViewport([makeSpot(30.65, 104.06), makeSpot(30.6501, 104.06)])
  assertEqual(tiny.scale, 16, '极小跨度 scale')
})

console.log(`\n结果：${passed} 通过，${failed} 失败`)
process.exit(failed > 0 ? 1 : 0)
