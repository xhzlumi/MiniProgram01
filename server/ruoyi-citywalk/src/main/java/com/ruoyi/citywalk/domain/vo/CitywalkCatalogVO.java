package com.ruoyi.citywalk.domain.vo;

import java.util.List;

/**
 * 内容目录接口返回体：省市树 + 186 个地点。
 * 字段结构与前端 types/citywalk.ts 的 Province / City / Spot 对齐，可直接回填到前端缓存。
 *
 * @param provinces 34 个省级行政区（含下级城市）
 * @param spots     186 个地点（60 个有地点的城市）
 * @author citywalk
 */
public record CitywalkCatalogVO(List<CitywalkProvinceVO> provinces, List<CitywalkSpotVO> spots)
{
}
