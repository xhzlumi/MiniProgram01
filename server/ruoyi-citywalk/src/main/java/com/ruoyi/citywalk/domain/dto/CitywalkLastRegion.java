package com.ruoyi.citywalk.domain.dto;

/**
 * 上次选择的省/市（对应前端 LastRegion）。
 *
 * @param provinceId 省级行政区 id
 * @param cityId     城市 id
 * @author citywalk
 */
public record CitywalkLastRegion(String provinceId, String cityId)
{
}
