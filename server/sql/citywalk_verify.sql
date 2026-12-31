-- ============================================================
-- 城市漫步 · 数据核对脚本（只读，不修改任何数据）
-- 用法：在 Navicat 中选中 city_walk，运行本文件，逐条核对结果。
-- ============================================================

SET NAMES utf8mb4;
USE `city_walk`;

-- 1) 内容数量：期望一行 34 / 348 / 186 / 60 / 31 / 177 / 3
SELECT
  (SELECT COUNT(*) FROM `cw_province`) AS province_count,
  (SELECT COUNT(*) FROM `cw_city`) AS city_count,
  (SELECT COUNT(*) FROM `cw_spot`) AS spot_count,
  (SELECT COUNT(DISTINCT `city_id`) FROM `cw_spot`) AS spot_city_count,
  (SELECT COUNT(DISTINCT `province_id`) FROM `cw_spot`) AS spot_province_count,
  (SELECT COUNT(*) FROM `cw_spot` WHERE `hot` = 1) AS hot_spot_count,
  (SELECT COUNT(*) FROM `cw_spot` WHERE `featured` = 1) AS featured_spot_count;

-- 2) 结构核对：期望返回 7 张表（cw_checkin/city/favorite/province/spot/user/user_state）
SHOW TABLES LIKE 'cw_%';

-- 3) 引用关系：期望 bad_refs = 0、bad_tips = 0
SELECT
  (SELECT COUNT(*)
     FROM `cw_spot` s
     LEFT JOIN `cw_city` c ON c.`id` = s.`city_id`
     LEFT JOIN `cw_province` p ON p.`id` = s.`province_id`
    WHERE c.`id` IS NULL
       OR p.`id` IS NULL
       OR c.`name` <> s.`city`
       OR c.`province_id` <> s.`province_id`) AS bad_refs,
  (SELECT COUNT(*) FROM `cw_spot` WHERE JSON_LENGTH(`tips`) <> 2) AS bad_tips;

-- 4) 分类分布：期望 古建 37、街区 27、地标 26、水岸 26、公园 22、古镇 16、博物馆 15、街巷 15、艺术区 2
SELECT `category`, COUNT(*) AS spot_count
  FROM `cw_spot`
 GROUP BY `category`
 ORDER BY spot_count DESC, `category`;

-- 5) 抽查地点：spot_001 宽窄巷子（featured=1、hot=1、tips=2）、spot_445 六星街（order_no=186）
SELECT `id`, `name`, `city`, `province_id`, `category`, `featured`, `hot`, `order_no`, JSON_LENGTH(`tips`) AS tips_len
  FROM `cw_spot`
 WHERE `id` IN ('spot_001', 'spot_003', 'spot_445')
 ORDER BY `id`;
