package com.ruoyi.citywalk.domain;

/**
 * 城市 / 地级行政区数据库行（对应 cw_city）。
 * 仅用于 MyBatis 读取；对外按前端 City 类型转换为 CitywalkCityVO。
 *
 * @author citywalk
 */
public class CwCity
{
    /** 城市 id（全局唯一，如 sichuan-chengdu、beijing） */
    private String id;

    /** 所属省级行政区 id */
    private String provinceId;

    /** 城市短名（如 成都） */
    private String name;

    /** 官方全称（如 成都市） */
    private String fullName;

    /** 类型：prefectureCity / autonomousPrefecture / prefecture / league / municipality / specialAdministrativeRegion */
    private String kind;

    /** 是否热门城市：1 是，0 否 */
    private Integer hot;

    /** 省内展示顺序（从 1 开始） */
    private Integer orderNo;

    public String getId()
    {
        return id;
    }

    public void setId(String id)
    {
        this.id = id;
    }

    public String getProvinceId()
    {
        return provinceId;
    }

    public void setProvinceId(String provinceId)
    {
        this.provinceId = provinceId;
    }

    public String getName()
    {
        return name;
    }

    public void setName(String name)
    {
        this.name = name;
    }

    public String getFullName()
    {
        return fullName;
    }

    public void setFullName(String fullName)
    {
        this.fullName = fullName;
    }

    public String getKind()
    {
        return kind;
    }

    public void setKind(String kind)
    {
        this.kind = kind;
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
