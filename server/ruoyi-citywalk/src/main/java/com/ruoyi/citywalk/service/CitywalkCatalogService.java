package com.ruoyi.citywalk.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.alibaba.fastjson2.JSON;
import com.ruoyi.citywalk.domain.CwCity;
import com.ruoyi.citywalk.domain.CwProvince;
import com.ruoyi.citywalk.domain.CwSpot;
import com.ruoyi.citywalk.domain.vo.CitywalkCatalogVO;
import com.ruoyi.citywalk.domain.vo.CitywalkCityVO;
import com.ruoyi.citywalk.domain.vo.CitywalkProvinceVO;
import com.ruoyi.citywalk.domain.vo.CitywalkSpotVO;
import com.ruoyi.citywalk.mapper.CitywalkContentMapper;

/**
 * 城市漫步内容目录服务：把 cw_province / cw_city / cw_spot 的数据库行组装为前端
 * Province / City / Spot 对应结构（数字 flag 转布尔、tips JSON 转字符串数组、order_no 转 order）。
 *
 * @author citywalk
 */
@Service
public class CitywalkCatalogService
{
    @Autowired
    private CitywalkContentMapper contentMapper;

    /**
     * 读取全部省、市、地点并组装为内容目录（省下嵌套城市，地点按 order_no 排序）。
     *
     * @return 内容目录：34 个省级行政区（含 348 个城市项）与 186 个地点
     */
    public CitywalkCatalogVO getCatalog()
    {
        List<CwProvince> provinceRows = contentMapper.selectAllProvinces();
        List<CwCity> cityRows = contentMapper.selectAllCities();
        List<CwSpot> spotRows = contentMapper.selectAllSpots();

        // 按省 id 归组城市，保持查询返回的顺序
        Map<String, List<CitywalkCityVO>> citiesByProvince = new LinkedHashMap<>();
        for (CwCity city : cityRows)
        {
            citiesByProvince.computeIfAbsent(city.getProvinceId(), key -> new ArrayList<>())
                    .add(new CitywalkCityVO(city.getId(), city.getProvinceId(), city.getName(),
                            city.getFullName(), city.getKind(), toBoolean(city.getHot()), toInt(city.getOrderNo())));
        }

        List<CitywalkProvinceVO> provinces = new ArrayList<>();
        for (CwProvince province : provinceRows)
        {
            provinces.add(new CitywalkProvinceVO(province.getId(), province.getName(), province.getShortName(),
                    province.getType(), province.getRegion(), toBoolean(province.getHot()),
                    toInt(province.getOrderNo()),
                    citiesByProvince.getOrDefault(province.getId(), Collections.emptyList())));
        }

        List<CitywalkSpotVO> spots = new ArrayList<>();
        for (CwSpot spot : spotRows)
        {
            List<String> tips = JSON.parseArray(spot.getTips(), String.class);
            spots.add(new CitywalkSpotVO(spot.getId(), spot.getName(), spot.getCity(), spot.getDistrict(),
                    spot.getCategory(), spot.getAddress(), spot.getLatitude(), spot.getLongitude(),
                    spot.getCover(), spot.getSummary(), spot.getDescription(),
                    tips == null ? Collections.emptyList() : tips,
                    toBoolean(spot.getFeatured()), toInt(spot.getOrderNo()), spot.getProvinceId(),
                    spot.getCityId(), toBoolean(spot.getHot())));
        }

        return new CitywalkCatalogVO(provinces, spots);
    }

    /**
     * 把数据库的 0/1 标记转换为布尔值（null 视为 false）。
     *
     * @param value 数据库标记（0/1 或 null）
     * @return true 表示 1，其余为 false
     */
    private boolean toBoolean(Integer value)
    {
        return value != null && value.intValue() == 1;
    }

    /**
     * 把可空整数转成 int（null 视为 0）。
     *
     * @param value 可空整数
     * @return 非空 int 值
     */
    private int toInt(Integer value)
    {
        return value == null ? 0 : value.intValue();
    }
}
