package com.ruoyi.citywalk.mapper;

import java.util.List;

import org.apache.ibatis.annotations.Param;

import com.ruoyi.citywalk.domain.CwCity;
import com.ruoyi.citywalk.domain.CwProvince;
import com.ruoyi.citywalk.domain.CwSpot;

/**
 * 城市漫步内容目录 Mapper（只读 cw_province / cw_city / cw_spot）。
 * SQL 定义在 resources/mapper/citywalk/CitywalkContentMapper.xml。
 *
 * @author citywalk
 */
public interface CitywalkContentMapper
{
    /**
     * 查询全部省级行政区（按 order_no、id 升序）。
     *
     * @return 34 条省级行政区
     */
    List<CwProvince> selectAllProvinces();

    /**
     * 查询全部城市 / 地级行政区（按 province_id、order_no、id 升序）。
     *
     * @return 348 条城市项
     */
    List<CwCity> selectAllCities();

    /**
     * 查询全部地点（按 order_no、id 升序）。
     *
     * @return 186 条地点
     */
    List<CwSpot> selectAllSpots();

    /**
     * 查询全部地点 id，用于同步接口校验收藏 / 打卡中的 spotId 是否有效。
     *
     * @return 地点 id 列表
     */
    List<String> selectAllSpotIds();

    /**
     * 按 id 统计省级行政区数量（校验最近地区是否有效）。
     *
     * @param id 省级行政区 id
     * @return 1 表示存在，0 表示不存在
     */
    int countProvinceById(@Param("id") String id);

    /**
     * 按 id 查询城市（校验最近地区的城市是否存在且归属正确）。
     *
     * @param id 城市 id
     * @return 城市行；不存在时返回 null
     */
    CwCity selectCityById(@Param("id") String id);
}
