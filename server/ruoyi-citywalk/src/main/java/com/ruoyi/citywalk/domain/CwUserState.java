package com.ruoyi.citywalk.domain;

import java.util.Date;

/**
 * 用户最近地区状态数据库行（对应 cw_user_state）。
 * state_updated_at 记录最近一次成功 PUT /me/state 的时间，用于 GET /me/state 的 updatedAt。
 *
 * @author citywalk
 */
public class CwUserState
{
    /** 用户 id（cw_user.id，主键） */
    private Long userId;

    /** 上次选择的省级行政区 id（可空） */
    private String lastRegionProvinceId;

    /** 上次选择的城市 id（可空） */
    private String lastRegionCityId;

    /** 本行最后一次被客户端同步覆盖的时间 */
    private Date stateUpdatedAt;

    public Long getUserId()
    {
        return userId;
    }

    public void setUserId(Long userId)
    {
        this.userId = userId;
    }

    public String getLastRegionProvinceId()
    {
        return lastRegionProvinceId;
    }

    public void setLastRegionProvinceId(String lastRegionProvinceId)
    {
        this.lastRegionProvinceId = lastRegionProvinceId;
    }

    public String getLastRegionCityId()
    {
        return lastRegionCityId;
    }

    public void setLastRegionCityId(String lastRegionCityId)
    {
        this.lastRegionCityId = lastRegionCityId;
    }

    public Date getStateUpdatedAt()
    {
        return stateUpdatedAt;
    }

    public void setStateUpdatedAt(Date stateUpdatedAt)
    {
        this.stateUpdatedAt = stateUpdatedAt;
    }
}
