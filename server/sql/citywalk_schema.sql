-- ============================================================
-- 城市漫步 · 业务表结构（MySQL 8.0+ / utf8mb4）
-- 数据库：city_walk
--
-- 前置：若依自带表（sys_*、QRTZ_*）由 ry_20260320.sql、quartz.sql 创建；
--       本文件只创建城市漫步的 cw_* 业务表，不影响若依表。
-- 注意：本脚本会 DROP 并重建所有 cw_* 表（会清空业务数据），仅用于初始化/开发重置。
-- 用法：在 Navicat 中选中 city_walk 后运行本文件，再运行 citywalk_seed.sql。
--
-- 约定：
-- 1. 省/市/地点 id 沿用前端 data/regions.ts、data/spots.ts 中的 id，不另造主键；
-- 2. 内容表（cw_province / cw_city / cw_spot）与用户数据表（cw_user / cw_favorite /
--    cw_checkin / cw_user_state）分开，用户数据不会被种子脚本清空；
-- 3. 表间关系由业务代码维护（不建物理外键），便于若依代码生成与后台维护。
-- ============================================================

SET NAMES utf8mb4;
USE `city_walk`;

-- 按逻辑依赖反序删除（本项目的表没有物理外键，顺序仅为了可读）
DROP TABLE IF EXISTS `cw_user_state`;
DROP TABLE IF EXISTS `cw_checkin`;
DROP TABLE IF EXISTS `cw_favorite`;
DROP TABLE IF EXISTS `cw_user`;
DROP TABLE IF EXISTS `cw_spot`;
DROP TABLE IF EXISTS `cw_city`;
DROP TABLE IF EXISTS `cw_province`;

-- ------------------------------------------------------------
-- 1. 省级行政区（34 行；对应前端 Province）
-- ------------------------------------------------------------
CREATE TABLE `cw_province` (
  `id` varchar(32) NOT NULL COMMENT '省级行政区 id（小写拼音，如 sichuan）',
  `name` varchar(64) NOT NULL COMMENT '官方全称（如 四川省）',
  `short_name` varchar(32) NOT NULL COMMENT '展示简称（如 四川）',
  `type` varchar(32) NOT NULL COMMENT '类型：province/municipality/autonomousRegion/specialAdministrativeRegion',
  `region` varchar(16) NOT NULL COMMENT '所属大区：华北/东北/华东/华中/华南/西南/西北/港澳台',
  `hot` tinyint NOT NULL DEFAULT 0 COMMENT '是否热门省份：1 是 0 否',
  `order_no` int NOT NULL DEFAULT 0 COMMENT '展示顺序（越小越靠前）',
  PRIMARY KEY (`id`),
  KEY `idx_cw_province_region` (`region`),
  KEY `idx_cw_province_order` (`order_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='城市漫步-省级行政区';

-- ------------------------------------------------------------
-- 2. 城市 / 地级行政区（348 行；对应前端 City）
-- ------------------------------------------------------------
CREATE TABLE `cw_city` (
  `id` varchar(48) NOT NULL COMMENT '城市 id（全局唯一，如 sichuan-chengdu、beijing）',
  `province_id` varchar(32) NOT NULL COMMENT '所属省级行政区 id（cw_province.id）',
  `name` varchar(32) NOT NULL COMMENT '城市短名（与 cw_spot.city 对应，如 成都）',
  `full_name` varchar(64) NOT NULL COMMENT '官方全称（如 成都市、阿坝藏族羌族自治州）',
  `kind` varchar(32) NOT NULL COMMENT '类型：prefectureCity/autonomousPrefecture/prefecture/league/municipality/specialAdministrativeRegion',
  `hot` tinyint NOT NULL DEFAULT 0 COMMENT '是否热门城市：1 是 0 否',
  `order_no` int NOT NULL DEFAULT 0 COMMENT '省内展示顺序（从 1 开始）',
  PRIMARY KEY (`id`),
  KEY `idx_cw_city_province` (`province_id`),
  KEY `idx_cw_city_name` (`name`),
  KEY `idx_cw_city_hot` (`hot`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='城市漫步-城市/地级行政区';

-- ------------------------------------------------------------
-- 3. 地点（186 行；对应前端 Spot）
-- ------------------------------------------------------------
CREATE TABLE `cw_spot` (
  `id` varchar(32) NOT NULL COMMENT '地点 id（如 spot_001）',
  `name` varchar(64) NOT NULL COMMENT '地点名称',
  `city` varchar(32) NOT NULL COMMENT '城市短名（与 cw_city.name 一致，如 成都）',
  `city_id` varchar(48) NOT NULL COMMENT '所属城市 id（cw_city.id）',
  `province_id` varchar(32) NOT NULL COMMENT '所属省级行政区 id（cw_province.id）',
  `district` varchar(32) NOT NULL COMMENT '区县（如 青羊区）',
  `category` varchar(16) NOT NULL COMMENT '分类（古建/街区/水岸/地标/公园/古镇/街巷/博物馆/艺术区）',
  `address` varchar(128) NOT NULL COMMENT '地址',
  `latitude` decimal(10,6) NOT NULL COMMENT '纬度（近似展示点）',
  `longitude` decimal(10,6) NOT NULL COMMENT '经度（近似展示点）',
  `cover` varchar(128) NOT NULL COMMENT '缩略图路径或 URL（当前为 /assets/covers/spot_xxx.webp）',
  `summary` varchar(128) NOT NULL COMMENT '一句话简介',
  `description` varchar(512) NOT NULL COMMENT '详细介绍',
  `tips` json NOT NULL COMMENT '小贴士（JSON 字符串数组，最多 2 条）',
  `featured` tinyint NOT NULL DEFAULT 0 COMMENT '是否首页精选：1 是 0 否',
  `hot` tinyint NOT NULL DEFAULT 0 COMMENT '是否热门地点：1 是 0 否',
  `order_no` int NOT NULL DEFAULT 0 COMMENT '全局展示顺序（1–186）',
  PRIMARY KEY (`id`),
  KEY `idx_cw_spot_city_id` (`city_id`),
  KEY `idx_cw_spot_city` (`city`),
  KEY `idx_cw_spot_province_id` (`province_id`),
  KEY `idx_cw_spot_category` (`category`),
  KEY `idx_cw_spot_hot` (`hot`),
  KEY `idx_cw_spot_order` (`order_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='城市漫步-地点（186 个 / 60 城）';

-- ------------------------------------------------------------
-- 4. 小程序用户（微信登录后写入；后台管理员仍在若依 sys_user）
-- ------------------------------------------------------------
CREATE TABLE `cw_user` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT '用户 id（自增主键）',
  `openid` varchar(64) NOT NULL COMMENT '微信 openid（唯一）',
  `nickname` varchar(64) DEFAULT NULL COMMENT '昵称（可选）',
  `avatar_url` varchar(512) DEFAULT NULL COMMENT '头像地址（可选）',
  `sys_user_id` bigint DEFAULT NULL COMMENT '可选的若依 sys_user.user_id（用于复用若依权限体系）',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `last_login_at` datetime DEFAULT NULL COMMENT '最近登录时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cw_user_openid` (`openid`),
  KEY `idx_cw_user_sys_user` (`sys_user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='城市漫步-小程序用户';

-- ------------------------------------------------------------
-- 5. 收藏（对应本地 citywalk:favorites:v1）
-- ------------------------------------------------------------
CREATE TABLE `cw_favorite` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT '自增主键',
  `user_id` bigint NOT NULL COMMENT '用户 id（cw_user.id）',
  `spot_id` varchar(32) NOT NULL COMMENT '地点 id（cw_spot.id）',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '收藏时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cw_favorite_user_spot` (`user_id`, `spot_id`),
  KEY `idx_cw_favorite_spot` (`spot_id`),
  KEY `idx_cw_favorite_user_created` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='城市漫步-用户收藏';

-- ------------------------------------------------------------
-- 6. 打卡记录（对应本地 citywalk:checkins:v1；含手账 note/mood）
-- ------------------------------------------------------------
CREATE TABLE `cw_checkin` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT '自增主键',
  `user_id` bigint NOT NULL COMMENT '用户 id（cw_user.id）',
  `spot_id` varchar(32) NOT NULL COMMENT '地点 id（cw_spot.id）',
  `checkin_date` date NOT NULL COMMENT '打卡自然日（本地时区 YYYY-MM-DD）',
  `ts` bigint NOT NULL COMMENT '打卡毫秒时间戳（13 位）',
  `note` varchar(80) DEFAULT NULL COMMENT '手账备注（最多 80 字，可空）',
  `mood` varchar(8) DEFAULT NULL COMMENT '心情：平静/开心/期待/怀念/满足（可空）',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cw_checkin_user_spot_date` (`user_id`, `spot_id`, `checkin_date`),
  KEY `idx_cw_checkin_user_date` (`user_id`, `checkin_date`),
  KEY `idx_cw_checkin_spot` (`spot_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='城市漫步-打卡记录';

-- ------------------------------------------------------------
-- 7. 用户本地状态（上次选择的省/市，对应本地 citywalk:lastRegion:v1）
-- ------------------------------------------------------------
CREATE TABLE `cw_user_state` (
  `user_id` bigint NOT NULL COMMENT '用户 id（cw_user.id）',
  `last_region_province_id` varchar(32) DEFAULT NULL COMMENT '上次选择的省级行政区 id',
  `last_region_city_id` varchar(48) DEFAULT NULL COMMENT '上次选择的城市 id',
  `state_updated_at` datetime DEFAULT NULL COMMENT '本行最后一次被客户端同步覆盖的时间',
  PRIMARY KEY (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='城市漫步-用户最近地区状态';
