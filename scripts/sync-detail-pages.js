/**
 * 同步详情页到 7 个区域分包（canonical 源：miniprogram/pkg-xinan/pages/detail）。
 *
 * 详情页按大区拆到 7 个分包（每包单包 ≤2MB），页面代码完全相同；
 * 修改详情页时请改 pkg-xinan/pages/detail/ 下的文件，然后运行：
 *   node scripts/sync-detail-pages.js
 * 说明：详情页内 cover 路径由 utils/cover.ts 的 getLargeCoverPath() 按省份计算，因此副本无需改动。
 */
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..', 'miniprogram')
const source = path.join(root, 'pkg-xinan', 'pages', 'detail')
const targets = ['huadong', 'huabei', 'xibei', 'huanan', 'huazhong', 'dongbei']

for (const key of targets) {
  const dest = path.join(root, 'pkg-' + key, 'pages', 'detail')
  fs.mkdirSync(dest, { recursive: true })
  for (const file of fs.readdirSync(source)) {
    const from = path.join(source, file)
    if (fs.statSync(from).isFile()) {
      fs.copyFileSync(from, path.join(dest, file))
    }
  }
  console.log('synced detail page ->', 'pkg-' + key)
}
console.log('done')
