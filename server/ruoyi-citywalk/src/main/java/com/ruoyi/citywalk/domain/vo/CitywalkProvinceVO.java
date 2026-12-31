package com.ruoyi.citywalk.domain.vo;

import java.util.List;

/**
 * 省级行政区（对应前端 Province），包含下级城市列表。
 *
 * @param id        省级行政区 id（如 sichuan）
 * @param name      官方全称
 * @param shortName 展示简称
 * @param type      province / municipality / autonomousRegion / specialAdministrativeRegion
 * @param region    所属大区
 * @param hot       是否热门省份
 * @param order     展示顺序
 * @param cities    下级城市 / 地级行政区列表
 * @author citywalk
 */
public record CitywalkProvinceVO(
        String id,
        String name,
        String shortName,
        String type,
        String region,
        boolean hot,
        int order,
        List<CitywalkCityVO> cities)
{
}
