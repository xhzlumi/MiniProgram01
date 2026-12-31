/**
 * 城市漫步 · 种子数据生成脚本
 * ------------------------------------------------------------
 * 数据来源：miniprogram/data/regions.ts、miniprogram/data/spots.ts
 * 输出文件：server/sql/citywalk_seed.sql
 *
 * 运行方式（仓库根目录，任意目录均可执行；脚本按自身位置定位仓库）：
 *   - 环境里已有可被 require('typescript') 解析的 TypeScript（4.1+ 均可）：
 *       node server/scripts/gen-citywalk-sql.js
 *   - 本机没有安装时，可临时复用已有 TypeScript：
 *       set NODE_PATH=<已有 node_modules 目录>
 *       node server/scripts/gen-citywalk-sql.js
 *   - 也可以先执行（不修改 package.json）：
 *       npm install --no-save --package-lock=false typescript@4.1.2
 *       node server/scripts/gen-citywalk-sql.js
 *
 * 说明：
 *   - 种子 SQL 是“可重复导入”的：会清空 cw_province / cw_city / cw_spot 后重新写入，
 *     不会删除 cw_user / cw_favorite / cw_checkin / cw_user_state 中的用户数据；
 *   - 所有 id、文案、坐标、tips 均原样来自前端数据，不人工改写；
 *   - 生成前会校验数量、唯一性与引用关系，校验失败会中止并报错。
 */
'use strict'

const fs = require('fs')
const path = require('path')
const ts = require('typescript')

/** 仓库根目录（server/scripts 的上两级） */
const repoRoot = path.resolve(__dirname, '..', '..')
/** 小程序源码目录 */
const miniRoot = path.join(repoRoot, 'miniprogram')
/** 数据文件路径 */
const regionsFile = path.join(miniRoot, 'data', 'regions.ts')
const spotsFile = path.join(miniRoot, 'data', 'spots.ts')
/** 生成结果路径 */
const outputFile = path.join(repoRoot, 'server', 'sql', 'citywalk_seed.sql')

/**
 * 预期数量（变更数据时同步修改；生成前用于校验，避免悄悄漏数据）。
 */
const EXPECTED = {
  provinces: 34,
  cities: 348,
  spots: 186,
  spotCities: 60,
  spotProvinces: 31,
  hotSpots: 177,
  featuredSpots: 3,
}

/**
 * Node 的 .ts 加载钩子：把单个 TypeScript 文件转成 CommonJS 后执行。
 * 这里只用于读取纯数据文件，不参与小程序打包。
 * @param {NodeJS.Module} module Node 模块对象
 * @param {string} filename 被加载的 .ts 文件绝对路径
 * @returns {void}
 */
function compileTypeScript(module, filename) {
  const source = fs.readFileSync(filename, 'utf8')
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2019,
      esModuleInterop: true,
    },
    fileName: filename,
  }).outputText
  module._compile(output, filename)
}
require.extensions['.ts'] = compileTypeScript

/**
 * 把任意值转成可安全写入 SQL 的字面量。
 * - null / undefined -> NULL；
 * - 数字 / 布尔 -> 原样数字（true=1、false=0）；
 * - 字符串 -> 单引号包裹，反斜杠与单引号转义，换行等控制字符转义；
 * - 其他对象会先 JSON.stringify。
 * @param {*} value 待写入的值
 * @returns {string} SQL 字面量文本
 */
function sqlLiteral(value) {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`无法写入非有限数字：${value}`)
    return String(value)
  }
  if (typeof value === 'boolean') return value ? '1' : '0'
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return (
    "'" +
    text
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "''")
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n')
      .replace(/\u0000/g, '\\0') +
    "'"
  )
}

/**
 * 把布尔/可选布尔转成 MySQL 的 1/0。
 * @param {*} value 例如 spot.hot / spot.featured / province.hot
 * @returns {number} 1 或 0
 */
function flag(value) {
  return value ? 1 : 0
}

/**
 * 校验前端地区与地点数据满足入库约束，有问题直接抛错。
 * 校验内容：省/市 id 唯一、城市归属正确、地点 id 唯一、地点 cityId/provinceId 有效、
 * spot.city 与 cw_city.name 一致、tips 为字符串数组。
 * @param {Array<Object>} provinces 前端 Province 数组
 * @param {Array<Object>} spots 前端 Spot 数组
 * @returns {void}
 */
function assertDataIntegrity(provinces, spots) {
  const provinceIds = new Set()
  const cityMap = new Map()
  for (const province of provinces) {
    if (provinceIds.has(province.id)) throw new Error(`省级 id 重复：${province.id}`)
    provinceIds.add(province.id)
    for (const city of province.cities) {
      if (cityMap.has(city.id)) throw new Error(`城市 id 重复：${city.id}`)
      if (city.provinceId !== province.id) {
        throw new Error(`城市 ${city.id} 的 provinceId=${city.provinceId} 与所属省 ${province.id} 不一致`)
      }
      cityMap.set(city.id, city)
    }
  }
  const spotIds = new Set()
  for (const spot of spots) {
    if (spotIds.has(spot.id)) throw new Error(`地点 id 重复：${spot.id}`)
    spotIds.add(spot.id)
    const city = cityMap.get(spot.cityId)
    if (!city) throw new Error(`地点 ${spot.id} 引用了不存在的城市 id：${spot.cityId}`)
    if (!provinceIds.has(spot.provinceId)) {
      throw new Error(`地点 ${spot.id} 引用了不存在的省份 id：${spot.provinceId}`)
    }
    if (city.provinceId !== spot.provinceId) {
      throw new Error(`地点 ${spot.id} 的省份与城市归属不一致`)
    }
    if (city.name !== spot.city) {
      throw new Error(`地点 ${spot.id} 的 city=${spot.city} 与城市 ${city.id} 的 name=${city.name} 不一致`)
    }
    if (!Array.isArray(spot.tips) || spot.tips.some(item => typeof item !== 'string')) {
      throw new Error(`地点 ${spot.id} 的 tips 不是字符串数组`)
    }
  }
}

/**
 * 生成一张表的多条 INSERT 语句（每 chunkSize 行一条，避免单条 SQL 过长）。
 * @param {string} table 表名
 * @param {Array<string>} columns 列名（顺序与 rows 内的值一一对应）
 * @param {Array<Array<*>>} rows 数据行
 * @param {number} [chunkSize=60] 每条 INSERT 的最大行数
 * @returns {string} 可直接执行的 INSERT SQL 文本（多条语句以空行分隔）
 */
function buildInserts(table, columns, rows, chunkSize = 60) {
  const statements = []
  const columnSql = columns.map(column => `\`${column}\``).join(', ')
  for (let start = 0; start < rows.length; start += chunkSize) {
    const chunk = rows.slice(start, start + chunkSize)
    const valuesSql = chunk
      .map(row => '  (' + row.map(sqlLiteral).join(', ') + ')')
      .join(',\n')
    statements.push(`INSERT INTO \`${table}\` (${columnSql}) VALUES\n${valuesSql};`)
  }
  return statements.join('\n\n')
}

/**
 * 统计并打印生成结果；任何一项与 EXPECTED 不一致都会抛错。
 * @param {Object} stats 统计对象
 * @returns {void}
 */
function assertExpected(stats) {
  for (const key of Object.keys(EXPECTED)) {
    if (stats[key] !== EXPECTED[key]) {
      throw new Error(`数量校验失败：${key} 期望 ${EXPECTED[key]}，实际 ${stats[key]}（数据变更后请同步更新脚本 EXPECTED 与说明）`)
    }
  }
}

/**
 * 主流程：加载数据 -> 校验 -> 生成 SQL 文件 -> 打印摘要。
 * @returns {void}
 */
function main() {
  const { provinces } = require(regionsFile)
  const { spots } = require(spotsFile)

  const cities = provinces.flatMap(province => province.cities)
  const stats = {
    provinces: provinces.length,
    cities: cities.length,
    spots: spots.length,
    spotCities: new Set(spots.map(spot => spot.cityId)).size,
    spotProvinces: new Set(spots.map(spot => spot.provinceId)).size,
    hotSpots: spots.filter(spot => spot.hot === true).length,
    featuredSpots: spots.filter(spot => spot.featured === true).length,
  }
  assertDataIntegrity(provinces, spots)
  assertExpected(stats)

  const provinceRows = provinces.map(province => [
    province.id,
    province.name,
    province.shortName,
    province.type,
    province.region,
    flag(province.hot),
    province.order ?? 0,
  ])
  const cityRows = cities.map(city => [
    city.id,
    city.provinceId,
    city.name,
    city.fullName,
    city.kind,
    flag(city.hot),
    city.order ?? 0,
  ])
  const spotRows = spots.map(spot => [
    spot.id,
    spot.name,
    spot.city,
    spot.cityId,
    spot.provinceId,
    spot.district,
    spot.category,
    spot.address,
    spot.latitude,
    spot.longitude,
    spot.cover,
    spot.summary,
    spot.description,
    JSON.stringify(spot.tips),
    flag(spot.featured),
    flag(spot.hot),
    spot.order ?? 0,
  ])

  const categoryCounts = spots.reduce((map, spot) => {
    map[spot.category] = (map[spot.category] || 0) + 1
    return map
  }, {})

  const parts = []
  parts.push('-- ============================================================')
  parts.push('-- 城市漫步 · 种子数据（由脚本自动生成，请勿手工修改）')
  parts.push('-- 来源：miniprogram/data/regions.ts、miniprogram/data/spots.ts')
  parts.push('-- 生成命令：node server/scripts/gen-citywalk-sql.js')
  parts.push(`-- 数量：${stats.provinces} 个省级行政区 / ${stats.cities} 个城市项 / ${stats.spots} 个地点`)
  parts.push(`--       ${stats.spotCities} 个有地点的城市 / ${stats.spotProvinces} 个有地点的省份 / ${stats.hotSpots} 个热门 / ${stats.featuredSpots} 个 featured`)
  parts.push(`-- 分类：${Object.entries(categoryCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh')).map(([name, count]) => `${name} ${count}`).join('、')}`)
  parts.push('-- 用法：在 Navicat 中选中 city_walk，先运行 citywalk_schema.sql，再运行本文件。')
  parts.push('-- 注意：本文件会先清空 cw_spot / cw_city / cw_province 再重新写入；')
  parts.push('--       不会删除 cw_user / cw_favorite / cw_checkin / cw_user_state 中的用户数据。')
  parts.push('-- ============================================================')
  parts.push('')
  parts.push('SET NAMES utf8mb4;')
  parts.push('USE `city_walk`;')
  parts.push('')
  parts.push('START TRANSACTION;')
  parts.push('')
  parts.push('-- 清空内容表（先子表后父表），然后按省 -> 市 -> 地点写入')
  parts.push('DELETE FROM `cw_spot`;')
  parts.push('DELETE FROM `cw_city`;')
  parts.push('DELETE FROM `cw_province`;')
  parts.push('')
  parts.push(`-- 1) 省级行政区 ${stats.provinces} 条`)
  parts.push(buildInserts('cw_province', ['id', 'name', 'short_name', 'type', 'region', 'hot', 'order_no'], provinceRows, 34))
  parts.push('')
  parts.push(`-- 2) 城市/地级行政区 ${stats.cities} 条（含无地点的城市）`)
  parts.push(buildInserts('cw_city', ['id', 'province_id', 'name', 'full_name', 'kind', 'hot', 'order_no'], cityRows, 60))
  parts.push('')
  parts.push(`-- 3) 地点 ${stats.spots} 条（60 个有地点的城市）`)
  parts.push(buildInserts('cw_spot', ['id', 'name', 'city', 'city_id', 'province_id', 'district', 'category', 'address', 'latitude', 'longitude', 'cover', 'summary', 'description', 'tips', 'featured', 'hot', 'order_no'], spotRows, 30))
  parts.push('')
  parts.push('COMMIT;')
  parts.push('')

  fs.mkdirSync(path.dirname(outputFile), { recursive: true })
  fs.writeFileSync(outputFile, parts.join('\n'), 'utf8')

  console.log('OK: citywalk_seed.sql 已生成')
  console.log(`   省级 ${stats.provinces} / 城市项 ${stats.cities} / 地点 ${stats.spots} / 有地点城市 ${stats.spotCities} / 有地点省份 ${stats.spotProvinces}`)
  console.log(`   热门 ${stats.hotSpots} / featured ${stats.featuredSpots}`)
  console.log('   分类：' + Object.entries(categoryCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh')).map(([name, count]) => `${name} ${count}`).join('、'))
  console.log('   输出：' + outputFile)
}

main()
