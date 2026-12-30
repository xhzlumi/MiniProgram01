# 城市漫步 · 打卡地图 — 项目文档

> **阶段：v1.0 已实施，并在微信开发者工具模拟器中完成验收（2026-12-30）**  
> 整理日期：2026-12-30  
> 需求来源：老师讲义《Day2_AI辅助编程与小程序开发》+ 老师补充要求「最起码四个页面（含我的，其它）」+ 小组选定的「方案一：城市漫步 · 打卡地图」。

## 0. 当前项目状态

| 项目 | 当前值 |
|---|---|
| 工作目录 | `D:\NewApplication\SoftwareDevelopment\WeChatDevelopmentTool\WeChatMiniProgram\MyMiniProgram01` |
| 源码目录 | `miniprogram/`（TypeScript 模板，`project.config.json` 的 `miniprogramRoot` 为 `miniprogram/`） |
| 本地分支 | 成员 B 交接时：`feature/city_walk-region`（代码交付 `ef0c84d`，相对基线 15 个本地提交；随后的交接文档提交也在同一分支，HEAD 以 `git log` 为准；**未 push**；基线 `feature/city_walk` @ `8f20c4f`）；如何获取/合并见 [08-成员B交接文档（给成员A）](./08-成员B交接文档（给成员A）.md) |
| 说明 | 你说的 `city_walk` 实际分支名是 `feature/city_walk`，后文命令以实际分支名为准 |
| 当前页面 | 已实现 **10 页**：`index`、`spots`、`detail`、`map`（归 A）、`mine`、`regions`、`poster`、`passport`、`wishlist`、`report`；成员 B 负责的 9 页与新增文件见 08；地图 M8/M6 待 A（见 09） |
| 已有文档 | `docs/小程序小组开发文档/`（Git 协作手册，已合入 main） |
| 本次新增 | `docs/city-walk/`：PRD、技术方案、开发调试记录、AI 协作记录、模拟器截图 |
| 当前升级 | 成员 B 的 S1–S6D 与 R5 四批已完成（数据 34 省级 / 348 城市项 / **186 地点 / 60 城**），详见 07/08；成员 A 的地图 M8（城市入口）/ M6（动态视野）为合并阻塞项，详见 08 §2.2 与 09 §1 |

> 事前文档（01/02 的原始分析）保留为设计基线；实施中的调整见 02 末尾的「实施回填」与 [03-开发与调试记录](./03-开发与调试记录.md)。成员 B 的交接代码与文档在 `feature/city_walk-region` 分支（未 push），给 A 的交接见 08、逐项验收见 09；答辩前请按 03 的说明自己复述并手改一处逻辑。**本文档与 01/02/04 的最终同步留待 E6。**

## 1. 文档导航

| 文档 | 内容 | 给谁看 |
|---|---|---|
| [01-产品需求文档（PRD）](./01-产品需求文档（PRD）.md) | 产品定位、5 个页面与导航、功能交互、规则与统计口径、本地数据、视觉风格、验收标准 | 全组、老师、答辩 |
| [02-技术方案与实施计划](./02-技术方案与实施计划.md) | 现状分析、目录设计、类型与存储、页面数据流、地图实现、素材、分阶段实施与测试 | 写代码的人（主要是我/组长） |
| [03-开发与调试记录](./03-开发与调试记录.md) | 报错与现象、原因、修法、复测结果、已验证清单、答辩可讲的代码 | 老师评分「文档与过程 15%」「代码理解 25%」 |
| [04-AI 协作与提示词记录](./04-AI协作与提示词记录.md) | 可复用提示词、生成后调整了什么、弃用了什么、组员答辩清单 | 老师要求归档的「今日提示词模板」 |
| [05-升级优化清单](./05-升级优化清单.md) | 地图交互优化、全国省市浏览、3D 等升级项的任务拆分与当前状态 | 全组、迭代排期 |
| [06-团队分工清单](./06-团队分工清单.md) | A/B 两人升级分工、文件边界、接口约定、分支与集成规则 | 全组、协作者 |
| [07-成员B分阶段实施计划](./07-成员B分阶段实施计划.md) | B 的 S1–S6D 阶段拆分、R1–R14 / F1–F7 / E1–E4 已完成范围与验收、R5 四批数据与 E5–E7 剩余事项 | 全组、老师、答辩 |
| [08-成员B交接文档（给成员A）](./08-成员B交接文档（给成员A）.md) | B 做了什么（全部提交、数据/页面/工具/组件/文档/截图清单）、A 合并时要注意什么（分支、M8/M6、接口/存储/工具、实测踩坑）、剩余 E5/E6/E7 分工与需 A 确认事项 | 成员 A、全组 |
| [09-成员A集成验收清单](./09-成员A集成验收清单.md) | A 侧合并前改造（M8/M6/聚焦协议）与验收标准、合并共享文件检查、合并后自动化与手工回归、E5 真机、E6 文档材料、E7 推送合并、签收表与速查 | 成员 A、成员 B |
| [screenshots](./screenshots/) | 模拟器实景截图：首页、列表、详情/印章、地图、我的足迹等 | 过程材料、答辩 PPT |

> **成员 B 交接（2026-12-30）**：先读 08（B 做了什么 + 给 A 的注意事项），再用 09 逐项验收；交接时模拟器数据为收藏 3（外滩、豫园、武康路）、打卡 1（外滩，含手账“开心 / 江风很舒服”）、上次地区上海、统计 1/186、1/60、1/34。

## 2. 一句话方案

做一个**不登录、不联网、纯本地**的「城市漫步手账」小程序：在 2 座示例城市、12 个漫步地点里，用户可以收藏地点、在详情页打卡，把走过的地点盖成护照印章；「我的足迹」页用统计、月历、最近记录和收藏回顾自己的漫步。

<a id="decisions"></a>

## 3. 已确认方案（D1–D7 全部按默认实施）

以下默认值已由你确认并全部实施（D6 的 P1 也一并做了）。

| # | 决策项 | 推荐默认 | 影响 |
|---|---|---|---|
| D1 | 页面数量与导航 | **5 个页面**：首页、地点列表、地点详情、地图、我的（我的足迹）；tabBar 为 **首页 / 地图 / 我的**，列表与详情是二级页 | 满足老师「≥4 页含我的」，且层级清楚 |
| D2 | 本地存储结构 | 只持久化 2 个 key：`citywalk:favorites:v1`（地点 id 数组）和 `citywalk:checkins:v1`（地点 id → 打卡记录数组）。**不单独存 `checkinCalendar`**，日历、城市数、连续天数、筛选状态全部实时推导 | 避免两份数据不同步；实现更稳 |
| D3 | 打卡规则 | **同一地点同一自然日只记一次**；不同日期可再次打卡；同一天可打多个不同地点。**MVP 为手动打卡，不做 GPS 距离校验** | 不会因模拟器定位/权限影响验收；规则简单可测 |
| D4 | 示例数据 | **2 城市 × 6 地点 = 12 个地点**；默认建议「成都 + 杭州」，可整体替换成你们城市或老师指定清单 | 「城市数」统计才有意义，地图需要按城市切换 |
| D5 | 「我的」页范围 | 统计卡 + 打卡日历 + 最近打卡记录 + 我的收藏，共四块；**收藏入口在地点详情页**，列表只显示收藏状态 | 收藏功能有明确落地页；实现量可控 |
| D6 | 重置数据入口 | P1 可选：我的页底部「清空本机足迹」，弹确认框后清空这两个 key，方便演示与测试 | 不影响验收；建议保留但可后加 |
| D7 | 示例数据的真实地点 | 若用真实地名，只放公开地点信息（名称、地址、坐标、介绍），**不采集任何真实用户数据** | 遵守讲义「不采集真实个人敏感信息」 |

实施结果：5 页 + 3 个 tab、纯本地双 key、手动打卡且同地点同日一次、成都+杭州 12 地点、我的页四块、清空本机足迹入口均已上线到本分支。

## 4. 与老师要求的对照

老师讲义本身写的是「≥2 页面 + ≥1 交互」，但老师后来又补充「**最起码有四个页面（含我的，其它）**」，所以验收以更严格的口径为准：

| 要求 | 本方案如何满足 |
|---|---|
| 最起码四个页面，含「我的」 | 共 5 页：首页、列表、详情、地图、我的（我的足迹） |
| ≥1 项真实可用的交互 | 收藏/取消收藏、打卡、列表筛选、日历选日期、地图点 marker、切换城市等 |
| 本地存储 | `wx.setStorageSync` 持久化收藏与打卡，重启小程序仍在 |
| 可运行、无报错 | 每阶段在开发者工具编译自测；结束时模拟器/真机预览 Console 干净 |
| 需求文档（PRD） | 本文档 01 |
| 修改与调试记录 | [03-开发与调试记录](./03-开发与调试记录.md)，含报错原文、原因、修法、复测 |
| 能讲清关键代码并独立改一处 | 核心逻辑拆成纯函数、关键行写中文注释；记录「改前/改后」用于答辩 |
| 界面美观 | 统一「城市漫步手账/护照」视觉，卡片、印章、日历高亮、打卡动效 |

讲义对应页码（供核对）：p.2 验收标准、p.24–26 PRD/分层任务、p.33–35 本地存储与修改记录、p.37–40 排错与自查、p.42 评分量规、p.44 归档要求。

## 5. 已完成的实施顺序

四个阶段均已完成；TypeScript 4.1.2 检查 22 个源文件 0 个诊断，开发者工具「问题」0 条，模拟器主流程验证通过（详见 03）。

1. **数据与工具层**：`types`、`data/spots.ts`、`utils/date.ts`、`utils/store.ts`、`utils/stats.ts`；
2. **页面骨架与视觉**：app.json（页面/tabBar/窗口）、全局样式、本地图标封面、5 个页面静态布局与跳转；
3. **交互与持久化**：收藏、打卡+反馈动效、筛选、地图选点、日历/统计联动；
4. **验收与留痕**：边界测试、空状态/异常路径、真机预览、截图、调试记录、PR 与演示提纲。

每一阶段先能编译运行，再进入下一步；不一次性推翻整个模板。

## 6. 明确不做（MVP 范围外）

- 登录、微信头像昵称、openid、云开发/服务器/数据库；
- 真实 GPS 定位校验、地图导航/路线规划、附近 POI 搜索；
- 社交分享、评论、排行榜、图片上传、支付；
- 多语言、深色模式、管理后台、跨设备同步。

这些都不影响老师验收；若时间富余，可把「GPS 距离校验」「云同步」列为后续扩展，不在本次承诺范围。

## 7. 验收截图与结果

模拟器实测截图已归档到 [screenshots 文件夹](./screenshots/)：

| 截图 | 内容 |
|---|---|
| [01-home.png](./screenshots/01-home.png) | 首页手账/护照视觉，打卡后 1/12、1/2、1 天、8% |
| [02-list.png](./screenshots/02-list.png) | 地点列表、筛选数量、已打卡徽章与收藏心形 |
| [03-detail-stamp.png](./screenshots/03-detail-stamp.png) | 打卡瞬间的护照印章动效 |
| [04-detail-checked.png](./screenshots/04-detail-checked.png) | 打卡后状态：已打卡标签、今日已打卡按钮 |
| [05-map-chengdu.png](./screenshots/05-map-chengdu.png) / [06-map-hangzhou.png](./screenshots/06-map-hangzhou.png) | 成都/杭州地图、6 个 marker、底部地点卡 |
| [07-mine-overview.png](./screenshots/07-mine-overview.png) / [08-mine-records.png](./screenshots/08-mine-records.png) | 我的足迹统计、日历、当日明细、最近打卡、收藏 |
| [09-mine-empty.png](./screenshots/09-mine-empty.png) | 清空本机足迹后的空状态 |
| [10-home-nation-entry.png](./screenshots/10-home-nation-entry.png) | S3 升级后的首页：“全国漫步”入口卡（34 个省级行政区 / 16 座城市）与热门城市 chips（当前数据 54 个地点） |
| [11-regions-page.png](./screenshots/11-regions-page.png) | “全国漫步”区域选择页：热门城市、大区标签、省份网格（带地点数角标）与城市 chips（默认浙江 / 杭州） |
| [12-home-continue.png](./screenshots/12-home-continue.png) | S5-A 首页推荐 2.0：上次地区为杭州时显示“KEEP WANDERING / 继续漫步 / 上次停在杭州 · 收藏与热门优先” |
| [13-list-filters-favorite.png](./screenshots/13-list-filters-favorite.png) | 地点列表：浙江/杭州范围条、搜索框、状态/热门/类型筛选与卡片右上角可点击的收藏心形开关 |
| [14-mine-features.png](./screenshots/14-mine-features.png) | S5-B 模拟器实测：“我的”页显示 1/96 地点、1/30 城市、1/34 省份与“漫步长图 / 护照集章”两个入口 |
| [15-poster-page.png](./screenshots/15-poster-page.png) | 漫步长图：Canvas 实绘海报（标题、1/96 / 1/30 / 1/34、外滩印章、页脚日期）与保存/分享按钮 |
| [16-poster-share-preview.png](./screenshots/16-poster-share-preview.png) | 点击“分享给好友”后的微信分享预览：标题带“点亮 1 个地点，走过 1 座城市”与海报缩略图 |
| [17-passport-page.png](./screenshots/17-passport-page.png) | 护照集章页：深绿摘要、成就徽章 1/6、集章册标题与成都卡（实测截图；徽章说明文字的缩短小修在其后） |
| [18-home-r5-batch3.png](./screenshots/18-home-r5-batch3.png) | R5 第三批编译后首页实测：已点亮 1/141、走过城市 1/45、全国漫步“去 45 座城市” |
| [19-mine-r5-batch3.png](./screenshots/19-mine-r5-batch3.png) | 第三批后“我的”页实测：1/141 地点、1/45 城市、1/34 省份与“漫步长图 / 护照集章”入口 |
| [20-passport-r5-batch3.png](./screenshots/20-passport-r5-batch3.png) | 第三批后护照集章页实测：1/141 / 1/45 / 1/34、成就 1/6、集章册“点亮 1/141”、成都卡“四川 · 0/6” |
| [21-home-r5-batch4.png](./screenshots/21-home-r5-batch4.png) | R5 第四批编译后首页实测：已点亮 1/186、走过城市 1/60、全国漫步“去 60 座城市”、护照编号 NO. 1–186 |
| [22-mine-r5-batch4.png](./screenshots/22-mine-r5-batch4.png) | 第四批后“我的”页实测：1/186 地点、1/60 城市、1/34 省份与“漫步长图 / 护照集章”入口 |
| [23-passport-r5-batch4.png](./screenshots/23-passport-r5-batch4.png) | 第四批后护照集章页实测：1/186 / 1/60 / 1/34、成就 1/6、集章册“点亮 1/186”、成都卡“四川 · 0/6” |
| [24-detail-journal-edit.png](./screenshots/24-detail-journal-edit.png) | S6-A（F5）实测：外滩详情“今日手账”编辑态——选中“开心”、备注“江风很舒服”、计数 5/80 |
| [25-detail-journal-saved.png](./screenshots/25-detail-journal-saved.png) | 点击“保存手账”后的实测：toast“手账已保存”，“我的到访”出现“心情 · 开心”与备注 |
| [26-detail-journal-reopened.png](./screenshots/26-detail-journal-reopened.png) | 退出重进外滩详情后的实测：手账从本地存储恢复（“开心”选中、备注/5/80、历史保留） |
| [27-mine-wishlist-entry.png](./screenshots/27-mine-wishlist-entry.png) | S6-B（F6）实测：“我的”页功能卡下方新增“想去清单 · 收藏按城市分组，同城收藏可串成半日路线”入口卡 |
| [28-wishlist-empty.png](./screenshots/28-wishlist-empty.png) | 想去清单页空状态：虚线纸感卡、“想”字印章、“还没有想去的地方”与“去选地点”按钮 |
| [29-wishlist-grouped-route.png](./screenshots/29-wishlist-grouped-route.png) | 想去清单真实收藏上海 3 个地点（武康路、豫园、外滩）：3 个想去 / 1 座城市 / 1 个已打卡，半日路线 3 站 直线约 7.1 km（外滩→豫园 1.4 km→武康路 5.7 km） |
| [30-wishlist-city-sort.png](./screenshots/30-wishlist-city-sort.png) | 切换“按城市”后：地点按数据顺序（外滩、豫园、武康路），半日路线保持不变 |
| [31-wishlist-after-remove.png](./screenshots/31-wishlist-after-remove.png) | 点心形移除武康路后：toast“已从想去清单移除”，汇总变为 2 个想去 / 1 座城市 / 1 个已打卡，半日路线重算为 2 站 直线约 1.4 km 并完整显示口径说明 |
| [32-mine-report-entry.png](./screenshots/32-mine-report-entry.png) | S6-C（F7）实测：“我的”页“想去清单”下方新增“漫步报告 · 月度/年度足迹、热力图与城市分布”入口卡 |
| [33-report-month.png](./screenshots/33-report-month.png) | 本月报告实测：2026年12月，1 次打卡 / 1 个地点 / 1 座城市 / 1 个省份；2026.12 月历热力图（30 日今天 1 级高亮）；城市分布 上海 1 次 · 1 个地点 · 100% |
| [34-report-year.png](./screenshots/34-report-year.png) | 今年报告实测：2026年，1 次打卡 / 1 地点 / 1 城 / 1 省；1月–12月 年度热力图，12 月行 30 日今天描边高亮（城市分布卡在首屏底部，未滚动到） |
| [35-report-section-head.png](./screenshots/35-report-section-head.png) | S6-D 实测（重开项目后）：报告页 section-head 公共组件——`HEATMAP / 打卡热力图 / 2026.12` 与 `CITY MIX / 城市分布 / 1 座城市` 正常渲染 |
| [36-passport-section-head.png](./screenshots/36-passport-section-head.png) | 护照页 section-head 公共组件——`ACHIEVEMENTS / 成就徽章 / 已解锁 1 / 6` 与 `STAMP ALBUM / 集章册 / 点亮 1 / 186` 正常渲染 |
| [37-spots-empty-state-component.png](./screenshots/37-spots-empty-state-component.png) | empty-state 公共组件实景：列表页搜索“zzz”无结果——“空”字虚线圈、标题/说明与“清除筛选”按钮 |
| [38-spots-after-clear-filters.png](./screenshots/38-spots-after-clear-filters.png) | 点击 empty-state 的“清除筛选”后：组件 action 事件驱动页面清空搜索，全部 3 / 未打卡 2 / 已打卡 1，外滩卡片恢复 |

未验证项（如实记录）：尚未做真机预览；非法地点 id 页面通过代码审查但未在模拟器手动触发；连续天数跨天分支通过代码/用例审查而非真实隔天设备测试。答辩前建议在真机上完整走一遍主流程。
