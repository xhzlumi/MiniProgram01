package com.ruoyi.citywalk.domain.vo;

/**
 * 城市 / 地级行政区（对应前端 City）。
 *
 * @param id         城市 id
 * @param provinceId 所属省级行政区 id
 * @param name       城市短名（与 Spot.city 一致）
 * @param fullName   官方全称
 * @param kind       城市类型
 * @param hot        是否热门城市
 * @param order      省内展示顺序
 * @author citywalk
 */
public record CitywalkCityVO(
        String id,
        String provinceId,
        String name,
        String fullName,
        String kind,
        boolean hot,
        int order)
{
}
