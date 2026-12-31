package com.ruoyi.citywalk.domain.vo;

import java.math.BigDecimal;
import java.util.List;

/**
 * 地点（对应前端 Spot）。
 *
 * @param id          地点 id（如 spot_001）
 * @param name        名称
 * @param city        城市短名
 * @param district    区县
 * @param category    分类
 * @param address     地址
 * @param latitude    纬度
 * @param longitude   经度
 * @param cover       封面路径或 URL
 * @param summary     一句话简介
 * @param description 详细介绍
 * @param tips        小贴士（已从 JSON 解析为字符串数组）
 * @param featured    是否首页精选
 * @param order       全局展示顺序
 * @param provinceId  所属省级行政区 id
 * @param cityId      所属城市 id
 * @param hot         是否热门地点
 * @author citywalk
 */
public record CitywalkSpotVO(
        String id,
        String name,
        String city,
        String district,
        String category,
        String address,
        BigDecimal latitude,
        BigDecimal longitude,
        String cover,
        String summary,
        String description,
        List<String> tips,
        boolean featured,
        int order,
        String provinceId,
        String cityId,
        boolean hot)
{
}
