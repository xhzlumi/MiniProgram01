/**
 * 护照集章册纯函数测试：utils/passport.ts（2026-12-31）
 * 运行：node scripts/passport-album.test.js
 *
 * 覆盖：完整集章册结构、按省份顺序、大区/省份/状态筛选、关键词规则（整城命中 / 仅命中部分印章）、
 *       组合筛选、空结果、省份汇总字段与筛选 chips。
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

// 加载真实的 data/spots.ts 与 data/regions.ts，保证测试数字与实际 186 个地点一致
const spotsData = loadTsModule('miniprogram/data/spots.ts')
const regionsData = loadTsModule('miniprogram/data/regions.ts')
const regionsUtil = loadTsModule('miniprogram/utils/regions.ts', id => {
  if (id === '../data/regions') return regionsData
  if (id === '../data/spots') return spotsData
  return {}
})
const statsUtil = loadTsModule('miniprogram/utils/stats.ts', id => {
  if (id === '../data/spots') return spotsData
  return {}
})
const passportUtil = loadTsModule('miniprogram/utils/passport.ts', id => {
  if (id === '../data/spots') return spotsData
  if (id === './regions') return regionsUtil
  if (id === './stats') return statsUtil
  return {}
})
const { buildAlbum, filterAlbum, getRegionFilterOptions, getProvinceFilterOptions } = passportUtil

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

function assertDeepEqual(actual, expected, label) {
  const a = JSON.stringify(actual)
  const b = JSON.stringify(expected)
  if (a !== b) throw new Error(`${label}: 期望 ${b}，实际 ${a}`)
}

/** 测试用打卡记录：河坊街（杭州）、宽窄巷子 + 人民公园（成都） */
const checkinsFixture = {
  spot_010: [{ date: '2026-12-31', ts: 1 }],
  spot_001: [{ date: '2026-12-31', ts: 2 }],
  spot_002: [{ date: '2026-12-30', ts: 3 }],
}

const emptyAlbum = buildAlbum({})
const visitedAlbum = buildAlbum(checkinsFixture)

test('完整集章册：31 省 / 60 城 / 186 格 / 7 大区，顺序与旧版城市顺序一致', () => {
  assertEqual(emptyAlbum.provinces.length, 31, '有地点省份数')
  assertEqual(emptyAlbum.cities.length, 60, '城市数')
  assertEqual(emptyAlbum.totalCityCount, 60, 'totalCityCount')
  assertEqual(emptyAlbum.totalSpotCount, 186, '总格数')
  assertEqual(emptyAlbum.totalVisitedCount, 0, '无打卡时已点亮格数')
  assertEqual(emptyAlbum.regions.length, 7, '大区数')
  assertEqual(emptyAlbum.cities[0].cityName, '成都', '第一个城市应为成都')
  assertEqual(emptyAlbum.cities[1].cityName, '杭州', '第二个城市应为杭州')
  assertEqual(emptyAlbum.cities[0].spots.length, 6, '成都 6 格')
  assert(emptyAlbum.cities.every(city => city.spots.length > 0 && city.totalCount === city.spots.length), '每个城市都应有印章格')
  assert(emptyAlbum.cities.every(city => city.isSpotMatch === false && city.matchCount === 0), '未筛选时不应标记 spot 匹配')
})

test('大区汇总数字：华东 7 省 18 城 57 格等', () => {
  const byRegion = {}
  for (const region of emptyAlbum.regions) byRegion[region.region] = region
  assertEqual(byRegion['华东'].provinceCount, 7, '华东省数')
  assertEqual(byRegion['华东'].cityCount, 18, '华东城数')
  assertEqual(byRegion['华东'].totalCount, 57, '华东南格数')
  assertEqual(byRegion['华北'].totalCount, 30, '华北格数')
  assertEqual(byRegion['华南'].totalCount, 21, '华南格数')
  assertEqual(byRegion['西南'].totalCount, 27, '西南格数')
  assertEqual(byRegion['西北'].totalCount, 21, '西北格数')
  assertEqual(byRegion['华中'].totalCount, 18, '华中格数')
  assertEqual(byRegion['东北'].totalCount, 12, '东北格数')
})

test('省份视图顺序：大区 → 省份顺序 → 城市顺序', () => {
  const names = emptyAlbum.provinces.map(province => province.provinceName)
  assertDeepEqual(
    names,
    [
      '北京', '天津', '河北', '山西', '内蒙古',
      '辽宁', '吉林', '黑龙江',
      '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东',
      '河南', '湖北', '湖南',
      '广东', '广西', '海南',
      '重庆', '四川', '贵州', '云南', '西藏',
      '陕西', '甘肃', '青海', '宁夏', '新疆',
    ],
    '省份顺序',
  )
  const zhejiang = emptyAlbum.provinces.find(p => p.provinceId === 'zhejiang')
  assertDeepEqual(zhejiang.cities.map(c => c.cityName), ['杭州', '绍兴'], '浙江城市顺序')
  assertEqual(zhejiang.totalCount, 9, '浙江总格数')
  const sichuan = emptyAlbum.provinces.find(p => p.provinceId === 'sichuan')
  assertDeepEqual(sichuan.cities.map(c => c.cityName), ['成都', '乐山'], '四川城市顺序')
  assertEqual(sichuan.totalCount, 9, '四川总格数')
})

test('省份筛选：浙江 / 四川 / 江苏 / 山东 / 北京', () => {
  const zhejiang = filterAlbum(emptyAlbum, { provinceId: 'zhejiang' })
  assertEqual(zhejiang.matchedCityCount, 2, '浙江城市数')
  assertEqual(zhejiang.matchedSpotCount, 9, '浙江格数')
  assertDeepEqual(zhejiang.cities.map(c => c.cityName), ['杭州', '绍兴'], '浙江城市')

  const sichuan = filterAlbum(emptyAlbum, { provinceId: 'sichuan' })
  assertEqual(sichuan.matchedCityCount, 2, '四川城市数')
  assertEqual(sichuan.matchedSpotCount, 9, '四川格数')

  const jiangsu = filterAlbum(emptyAlbum, { provinceId: 'jiangsu' })
  assertEqual(jiangsu.matchedCityCount, 4, '江苏城市数')
  assertEqual(jiangsu.matchedSpotCount, 12, '江苏格数')

  const shandong = filterAlbum(emptyAlbum, { provinceId: 'shandong' })
  assertEqual(shandong.matchedCityCount, 4, '山东城市数')
  assertEqual(shandong.matchedSpotCount, 12, '山东格数')

  const beijing = filterAlbum(emptyAlbum, { provinceId: 'beijing' })
  assertEqual(beijing.matchedCityCount, 1, '北京城市数')
  assertEqual(beijing.matchedSpotCount, 3, '北京格数')
  assertEqual(beijing.provinces.length, 1, '省份视图 1 个省')
})

test('大区筛选：华东 18 城 57 格；省份不属于所选大区时无结果（AND）', () => {
  const huadong = filterAlbum(emptyAlbum, { region: '华东' })
  assertEqual(huadong.matchedCityCount, 18, '华东城市数')
  assertEqual(huadong.matchedSpotCount, 57, '华东格数')
  assertEqual(huadong.provinces.length, 7, '华东省份数')

  const both = filterAlbum(emptyAlbum, { region: '华东', provinceId: 'zhejiang' })
  assertEqual(both.matchedCityCount, 2, '华东 + 浙江城市数')
  assertEqual(both.matchedSpotCount, 9, '华东 + 浙江格数')

  const mismatch = filterAlbum(emptyAlbum, { region: '华北', provinceId: 'zhejiang' })
  assertEqual(mismatch.matchedCityCount, 0, '大区与省份不匹配时应无结果')
  assertEqual(mismatch.provinces.length, 0, '大区与省份不匹配时省份视图为空')
})

test('点亮状态筛选：按城市卡是否有至少 1 枚印章（城市级）', () => {
  assertEqual(visitedAlbum.totalVisitedCount, 3, '已点亮格数')
  const visited = filterAlbum(visitedAlbum, { status: 'visited' })
  assertDeepEqual(visited.cities.map(c => c.cityName), ['成都', '杭州'], '已点亮城市')
  assertEqual(visited.matchedCityCount, 2, '已点亮城市数')
  assertEqual(visited.matchedSpotCount, 12, '已点亮筛选仍显示整城 12 格')
  assertEqual(visited.matchedVisitedCount, 3, '已点亮筛选展示的已点亮格数')
  assertEqual(visited.provinces.length, 2, '已点亮省份数')
  // 省份卡仍保留全量进度与城市数，并标注实际展示的城市数
  const zhejiang = visited.provinces.find(p => p.provinceId === 'zhejiang')
  assertEqual(zhejiang.visitedCount, 1, '浙江全省已点亮')
  assertEqual(zhejiang.totalCount, 9, '浙江全省总格数')
  assertEqual(zhejiang.cityCount, 2, '浙江全量城市数')
  assertEqual(zhejiang.visibleCityCount, 1, '浙江筛选后展示城市数')
  assertEqual(zhejiang.cityCountText, '1/2 城', '浙江城市数文案')

  const unvisited = filterAlbum(visitedAlbum, { status: 'unvisited' })
  assertEqual(unvisited.matchedCityCount, 58, '未点亮城市数')
  assertEqual(unvisited.matchedSpotCount, 174, '未点亮展示格数')
  assertEqual(unvisited.matchedVisitedCount, 0, '未点亮展示的已点亮格数为 0')
  // 浙江、四川各有 1 座未点亮城市，因此 31 个省份仍都有未点亮城市
  assertEqual(unvisited.provinces.length, 31, '未点亮省份数')
  const zhejiangUnvisited = unvisited.provinces.find(p => p.provinceId === 'zhejiang')
  assertEqual(zhejiangUnvisited.cityCountText, '1/2 城', '浙江未点亮视图展示 1/2 城')
  assertEqual(zhejiangUnvisited.visitedCount, 1, '省份卡仍显示全量已点亮 1/9')
  assert(unvisited.cities.every(city => city.visitedCount === 0), '未点亮筛选中的城市应全部无印章')
})

test('关键词：搜“断桥”只显示杭州卡内的断桥残雪 1 格', () => {
  const result = filterAlbum(emptyAlbum, { keyword: '断桥' })
  assertEqual(result.matchedCityCount, 1, '城市数')
  assertEqual(result.cities[0].cityName, '杭州', '命中城市')
  assertEqual(result.cities[0].isSpotMatch, true, '应为地点级匹配')
  assertEqual(result.cities[0].matchCount, 1, '匹配 1 格')
  assertDeepEqual(result.cities[0].spots.map(s => s.name), ['断桥残雪'], '命中印章')
  assertEqual(result.cities[0].totalCount, 6, '城市卡仍显示全量 6 格进度')
  assertEqual(result.matchedSpotCount, 1, '当前展示 1 格')
})

test('关键词：搜“杭州”→整城 6 格；搜“浙江”→2 城 9 格；搜“华东”→18 城 57 格', () => {
  const city = filterAlbum(emptyAlbum, { keyword: '杭州' })
  assertEqual(city.matchedCityCount, 1, '杭州城市数')
  assertEqual(city.matchedSpotCount, 6, '杭州整城 6 格')
  assertEqual(city.cities[0].isSpotMatch, false, '城市名命中应整城显示')
  assertEqual(city.provinces.length, 1, '省份视图命中 1 省')
  assertEqual(city.provinces[0].provinceId, 'zhejiang', '命中浙江省')
  assertEqual(city.provinces[0].visibleCityCount, 1, '省份视图展示 1 城')
  assertEqual(city.provinces[0].cityCountText, '1/2 城', '省份视图城市数文案')
  assertEqual(city.provinces[0].cityCount, 2, '省份全量城市数')

  const province = filterAlbum(emptyAlbum, { keyword: '浙江' })
  assertEqual(province.matchedCityCount, 2, '浙江城市数')
  assertEqual(province.matchedSpotCount, 9, '浙江格数')
  assert(province.cities.every(c => c.cityName === '杭州' || c.cityName === '绍兴'), '应只命中浙江城市')

  const region = filterAlbum(emptyAlbum, { keyword: '华东' })
  assertEqual(region.matchedCityCount, 18, '华东城市数')
  assertEqual(region.matchedSpotCount, 57, '华东格数')
  assertEqual(region.provinces.length, 7, '华东省份数')
})

test('关键词：全称命中（浙江省 / 杭州市 / 广西壮族自治区）', () => {
  assertEqual(filterAlbum(emptyAlbum, { keyword: '浙江省' }).matchedSpotCount, 9, '浙江省全称命中 9 格')
  assertEqual(filterAlbum(emptyAlbum, { keyword: '杭州市' }).matchedSpotCount, 6, '杭州市全称命中 6 格')
  const guangxi = filterAlbum(emptyAlbum, { keyword: '广西壮族自治区' })
  assertEqual(guangxi.matchedCityCount, 2, '广西城市数')
  assertEqual(guangxi.matchedSpotCount, 6, '广西格数')
})

test('关键词：搜“西湖”命中杭州断桥残雪（摘要）与扬州瘦西湖（名称）', () => {
  const result = filterAlbum(emptyAlbum, { keyword: '西湖' })
  assertDeepEqual(result.cities.map(c => c.cityName), ['杭州', '扬州'], '命中城市')
  assertEqual(result.matchedSpotCount, 2, '命中 2 格')
  assertDeepEqual(result.cities[0].spots.map(s => s.name), ['断桥残雪'], '杭州命中断桥残雪')
  assertDeepEqual(result.cities[1].spots.map(s => s.name), ['瘦西湖'], '扬州命中瘦西湖')
  assert(result.cities.every(c => c.isSpotMatch === true && c.matchCount === 1), '两城均为地点级匹配')
  assertDeepEqual(result.provinces.map(p => p.provinceName), ['江苏', '浙江'], '省份视图按大区→省份顺序')
  const zhejiang = result.provinces.find(p => p.provinceId === 'zhejiang')
  assertEqual(zhejiang.cityCountText, '1/2 城', '摘要命中时浙江展示 1/2 城')
})

test('关键词：分类检索（公园 / 博物馆），命中项必须与关键词相关', () => {
  for (const keyword of ['公园', '博物馆', '古镇']) {
    const result = filterAlbum(emptyAlbum, { keyword })
    assert(result.matchedCityCount > 0, `${keyword} 应有结果`)
    for (const city of result.cities) {
      assert(city.isSpotMatch, `${keyword} 应为地点级匹配`)
      assertEqual(city.matchCount, city.spots.length, `${keyword} matchCount 与展示格数一致`)
      for (const stamp of city.spots) {
        const haystack = `${stamp.name}|${stamp.category}|${stamp.summary}`
        assert(haystack.indexOf(keyword) >= 0, `${keyword}: 命中印章 ${stamp.name} 应包含关键词`)
      }
    }
  }
})

test('空结果与空白关键词：搜“不存在”无结果；前后空格等价', () => {
  const none = filterAlbum(emptyAlbum, { keyword: '不存在的地方' })
  assertEqual(none.matchedCityCount, 0, '无结果城市数')
  assertEqual(none.matchedSpotCount, 0, '无结果格数')
  assertEqual(none.provinces.length, 0, '无结果省份数')

  const blank = filterAlbum(emptyAlbum, { keyword: '   ' })
  assertEqual(blank.matchedCityCount, 60, '纯空格视为无关键词')
  assertEqual(blank.matchedSpotCount, 186, '纯空格展示全部')

  const trimmed = filterAlbum(emptyAlbum, { keyword: ' 西湖 ' })
  assertEqual(trimmed.matchedCityCount, 2, '前后空格不影响结果')
})

test('组合筛选（AND）：关键词 + 省份 / 状态', () => {
  const zjWest = filterAlbum(emptyAlbum, { keyword: '西湖', provinceId: 'zhejiang' })
  assertEqual(zjWest.matchedCityCount, 1, '浙江 + 西湖')
  assertDeepEqual(zjWest.cities.map(c => c.cityName), ['杭州'], '浙江 + 西湖命中杭州')

  const scWest = filterAlbum(emptyAlbum, { keyword: '西湖', provinceId: 'sichuan' })
  assertEqual(scWest.matchedCityCount, 0, '四川 + 西湖应无结果')

  const visitedWest = filterAlbum(visitedAlbum, { keyword: '西湖', status: 'visited' })
  assertEqual(visitedWest.matchedCityCount, 1, '已点亮 + 西湖')
  assertDeepEqual(visitedWest.cities.map(c => c.cityName), ['杭州'], '已点亮 + 西湖命中杭州')
  assertEqual(visitedWest.matchedVisitedCount, 0, '断桥残雪未打卡，展示的已点亮数为 0')
  assertEqual(visitedWest.cities[0].visitedCount, 1, '城市卡全量进度仍为 1/6')

  const unvisitedWest = filterAlbum(visitedAlbum, { keyword: '西湖', status: 'unvisited' })
  assertDeepEqual(unvisitedWest.cities.map(c => c.cityName), ['扬州'], '未点亮 + 西湖只命中扬州')

  const parkVisited = filterAlbum(visitedAlbum, { keyword: '公园', status: 'visited' })
  assertDeepEqual(parkVisited.cities.map(c => c.cityName), ['成都', '杭州'], '已点亮 + 公园命中成都和杭州')
  assertEqual(parkVisited.matchedVisitedCount, 1, '公园命中里只有人民公园已打卡')
})

test('大区 / 省份 chips：数量提示与联动', () => {
  const regions = getRegionFilterOptions(visitedAlbum)
  assertEqual(regions.length, 8, '大区 chips 数量（全部 + 7 大区）')
  assertEqual(regions[0].key, 'all', '大区首项为 all')
  assertEqual(regions[0].countText, '186 格', '全部大区数量')
  const huadong = regions.find(r => r.key === '华东')
  assertEqual(huadong.countText, '57 格', '华东大区数量')
  assertEqual(huadong.visitedCount, 1, '华东大区已点亮')
  assertEqual(regions.find(r => r.key === '西南').visitedCount, 2, '西南大区已点亮')

  const allProvinces = getProvinceFilterOptions(visitedAlbum, 'all')
  assertEqual(allProvinces.length, 32, '全部省份 chips（全部 + 31 省）')
  assertEqual(allProvinces[0].countText, '31 省', '省份全部 chip 数量')
  assertEqual(allProvinces.find(p => p.key === 'zhejiang').countText, '1/9', '浙江 chip 已点亮/总格数')
  assertEqual(allProvinces.find(p => p.key === 'sichuan').countText, '2/9', '四川 chip 已点亮/总格数')
  assertEqual(allProvinces.find(p => p.key === 'beijing').countText, '0/3', '北京 chip 已点亮/总格数')

  const huadongProvinces = getProvinceFilterOptions(visitedAlbum, '华东')
  assertEqual(huadongProvinces.length, 8, '华东省份 chips（全部 + 7 省）')
  assertEqual(huadongProvinces[0].countText, '7 省', '华东省份全部 chip 数量')
  assertDeepEqual(
    huadongProvinces.slice(1).map(p => p.label),
    ['上海', '江苏', '浙江', '安徽', '福建', '江西', '山东'],
    '华东省份顺序',
  )
  assert(!huadongProvinces.some(p => p.key === 'beijing'), '华东省份 chips 不应包含北京')

  assertDeepEqual(
    getProvinceFilterOptions(visitedAlbum, 'all').map(p => p.key),
    getProvinceFilterOptions(visitedAlbum, '').map(p => p.key),
    'region 为空字符串与 all 等价',
  )
})

test('省份卡字段：全量进度、已点亮城市数、进度百分比不受筛选影响', () => {
  const visited = filterAlbum(visitedAlbum, { provinceId: 'sichuan' })
  const sichuan = visited.provinces[0]
  assertEqual(sichuan.provinceName, '四川', '省名')
  assertEqual(sichuan.region, '西南', '所属大区')
  assertEqual(sichuan.visitedCount, 2, '四川已点亮 2 格')
  assertEqual(sichuan.totalCount, 9, '四川总 9 格')
  assertEqual(sichuan.visitedCityCount, 1, '四川已点亮城市 1 座')
  assertEqual(sichuan.cityCount, 2, '四川全量城市 2 座')
  assertEqual(sichuan.visibleCityCount, 2, '省份筛选展示 2 城')
  assertEqual(sichuan.cityCountText, '2 城', '全量展示时文案为 2 城')
  assertEqual(sichuan.progressPercent, 22, '2/9 四舍五入为 22%')
  assertDeepEqual(sichuan.cities.map(c => c.cityName), ['成都', '乐山'], '四川城市')
  assertEqual(sichuan.cities[0].visitedCount, 2, '成都 2/6')

  const zhejiang = filterAlbum(visitedAlbum, { provinceId: 'zhejiang' }).provinces[0]
  assertEqual(zhejiang.progressPercent, 11, '1/9 四舍五入为 11%')
  const beijing = emptyAlbum.provinces.find(p => p.provinceId === 'beijing')
  assertEqual(beijing.progressPercent, 0, '0/3 进度为 0')
})

test('按省份视图：按大区→省份顺序聚合，省份卡内城市与城市视图一致', () => {
  // 已点亮视图：华东（浙江）在前、西南（四川）在后
  const visited = filterAlbum(visitedAlbum, { status: 'visited' })
  assertDeepEqual(visited.provinces.map(p => p.provinceName), ['浙江', '四川'], '已点亮省份视图顺序')
  assertDeepEqual(visited.provinces[0].cities.map(c => c.cityName), ['杭州'], '浙江卡内城市')
  assertDeepEqual(visited.provinces[1].cities.map(c => c.cityName), ['成都'], '四川卡内城市')
  const provinceViewCityIds = []
  for (const province of visited.provinces) {
    for (const city of province.cities) {
      provinceViewCityIds.push(city.cityId)
    }
  }
  // 两种视图的城市集合一致，但顺序不同：城市视图按地点数据顺序，省份视图按大区→省份顺序
  assertDeepEqual(
    provinceViewCityIds.slice().sort(),
    visited.cities.map(c => c.cityId).slice().sort(),
    '省份视图城市集合与城市视图一致',
  )

  // 华东大区：7 张省卡、18 城、57 格
  const huadong = filterAlbum(emptyAlbum, { region: '华东' })
  assertEqual(huadong.provinces.length, 7, '华东省份卡数')
  assertEqual(huadong.provinces.reduce((sum, p) => sum + p.visibleCityCount, 0), 18, '华东省份卡内城市合计')
  assertEqual(huadong.provinces.reduce((sum, p) => sum + p.totalCount, 0), 57, '华东省份卡格数合计')
  assert(huadong.provinces.every(p => p.visitedCount === 0), '无打卡时华东省份均未点亮')

  // 已点亮省份高亮字段：华东只有浙江 visitedCount > 0
  const visitedHd = filterAlbum(visitedAlbum, { region: '华东' })
  assertDeepEqual(visitedHd.provinces.filter(p => p.visitedCount > 0).map(p => p.provinceName), ['浙江'], '华东已点亮省份')
  assertEqual(visitedHd.provinces.length, 7, '已点亮筛选下华东仍展示 7 张省卡')
  const jiangsu = visitedHd.provinces.find(p => p.provinceId === 'jiangsu')
  assertEqual(jiangsu.visitedCount, 0, '江苏未点亮')
  assertEqual(jiangsu.visibleCityCount, 4, '江苏仍展示 4 城')
  assertEqual(jiangsu.cityCountText, '4 城', '江苏全量展示文案')
})

console.log(`\n结果：${passed} 通过，${failed} 失败`)
process.exit(failed > 0 ? 1 : 0)
