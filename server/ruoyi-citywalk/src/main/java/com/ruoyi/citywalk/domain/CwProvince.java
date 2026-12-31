package com.ruoyi.citywalk.domain;

/**
 * 省级行政区数据库行（对应 cw_province），字段与 citywalk_schema.sql 一致。
 * 仅用于 MyBatis 读取；对外返回时转换为 CitywalkProvinceVO（order_no -> order、hot 0/1 -> boolean）。
 *
 * @author citywalk
 */
public class CwProvince
{
    /** 省级行政区 id（小写拼音，如 sichuan） */
    private String id;

    /** 官方全称（如 四川省） */
    private String name;

    /** 展示简称（如 四川） */
    private String shortName;

    /** 类型：province / municipality / autonomousRegion / specialAdministrativeRegion */
    private String type;

    /** 所属大区：华北 / 东北 / 华东 / 华中 / 华南 / 西南 / 西北 / 港澳台 */
    private String region;

    /** 是否热门省份：1 是，0 否 */
    private Integer hot;

    /** 展示顺序（越小越靠前） */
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

    public String getShortName()
    {
        return shortName;
    }

    public void setShortName(String shortName)
    {
        this.shortName = shortName;
    }

    public String getType()
    {
        return type;
    }

    public void setType(String type)
    {
        this.type = type;
    }

    public String getRegion()
    {
        return region;
    }

    public void setRegion(String region)
    {
        this.region = region;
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
