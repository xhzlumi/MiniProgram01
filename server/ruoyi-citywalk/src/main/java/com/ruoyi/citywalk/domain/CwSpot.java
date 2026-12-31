package com.ruoyi.citywalk.domain;

import java.math.BigDecimal;

/**
 * 地点数据库行（对应 cw_spot）。
 * tips 在 MySQL 中是 JSON 列，这里按字符串读取，由 CitywalkCatalogService 解析为字符串数组后再对外返回。
 *
 * @author citywalk
 */
public class CwSpot
{
    /** 地点 id（如 spot_001） */
    private String id;

    /** 地点名称 */
    private String name;

    /** 城市短名（如 成都） */
    private String city;

    /** 所属城市 id */
    private String cityId;

    /** 所属省级行政区 id */
    private String provinceId;

    /** 区县（如 青羊区） */
    private String district;

    /** 分类（如 古建 / 街区） */
    private String category;

    /** 地址 */
    private String address;

    /** 纬度 */
    private BigDecimal latitude;

    /** 经度 */
    private BigDecimal longitude;

    /** 缩略图路径或 URL */
    private String cover;

    /** 一句话简介 */
    private String summary;

    /** 详细介绍 */
    private String description;

    /** 小贴士原始 JSON 文本（如 ["建议傍晚前往","拍照时记得让路"]） */
    private String tips;

    /** 是否首页精选：1 是，0 否 */
    private Integer featured;

    /** 是否热门地点：1 是，0 否 */
    private Integer hot;

    /** 全局展示顺序 */
    private Integer orderNo;

    public String getId()
    {
        return id;
    }

    public void setId(String id)
    {
        this.id = id;
    }

    public String getName()
    {
        return name;
    }

    public void setName(String name)
    {
        this.name = name;
    }

    public String getCity()
    {
        return city;
    }

    public void setCity(String city)
    {
        this.city = city;
    }

    public String getCityId()
    {
        return cityId;
    }

    public void setCityId(String cityId)
    {
        this.cityId = cityId;
    }

    public String getProvinceId()
    {
        return provinceId;
    }

    public void setProvinceId(String provinceId)
    {
        this.provinceId = provinceId;
    }

    public String getDistrict()
    {
        return district;
    }

    public void setDistrict(String district)
    {
        this.district = district;
    }

    public String getCategory()
    {
        return category;
    }

    public void setCategory(String category)
    {
        this.category = category;
    }

    public String getAddress()
    {
        return address;
    }

    public void setAddress(String address)
    {
        this.address = address;
    }

    public BigDecimal getLatitude()
    {
        return latitude;
    }

    public void setLatitude(BigDecimal latitude)
    {
        this.latitude = latitude;
    }

    public BigDecimal getLongitude()
    {
        return longitude;
    }

    public void setLongitude(BigDecimal longitude)
    {
        this.longitude = longitude;
    }

    public String getCover()
    {
        return cover;
    }

    public void setCover(String cover)
    {
        this.cover = cover;
    }

    public String getSummary()
    {
        return summary;
    }

    public void setSummary(String summary)
    {
        this.summary = summary;
    }

    public String getDescription()
    {
        return description;
    }

    public void setDescription(String description)
    {
        this.description = description;
    }

    public String getTips()
    {
        return tips;
    }

    public void setTips(String tips)
    {
        this.tips = tips;
    }

    public Integer getFeatured()
    {
        return featured;
    }

    public void setFeatured(Integer featured)
    {
        this.featured = featured;
    }

    public Integer getHot()
    {
        return hot;
    }

    public void setHot(Integer hot)
    {
        this.hot = hot;
    }

    public Integer getOrderNo()
    {
        return orderNo;
    }

    public void setOrderNo(Integer orderNo)
    {
        this.orderNo = orderNo;
    }
}
