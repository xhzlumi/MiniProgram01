package com.ruoyi.citywalk.domain;

import java.util.Date;

/**
 * 打卡记录数据库行（对应 cw_checkin）。
 * checkin_date 在库中是 date 类型，这里映射为 YYYY-MM-DD 字符串，便于直接与前端本地记录对接。
 *
 * @author citywalk
 */
public class CwCheckin
{
    /** 自增主键 */
    private Long id;

    /** 用户 id（cw_user.id） */
    private Long userId;

    /** 地点 id（cw_spot.id） */
    private String spotId;

    /** 打卡自然日（YYYY-MM-DD） */
    private String checkinDate;

    /** 打卡毫秒时间戳 */
    private Long ts;

    /** 手账备注（最多 80 字，可空） */
    private String note;

    /** 心情：平静 / 开心 / 期待 / 怀念 / 满足（可空） */
    private String mood;

    /** 创建时间 */
    private Date createdAt;

    /** 更新时间 */
    private Date updatedAt;

    public Long getId()
    {
        return id;
    }

    public void setId(Long id)
    {
        this.id = id;
    }

    public Long getUserId()
    {
        return userId;
    }

    public void setUserId(Long userId)
    {
        this.userId = userId;
    }

    public String getSpotId()
    {
        return spotId;
    }

    public void setSpotId(String spotId)
    {
        this.spotId = spotId;
    }

    public String getCheckinDate()
    {
        return checkinDate;
    }

    public void setCheckinDate(String checkinDate)
    {
        this.checkinDate = checkinDate;
    }

    public Long getTs()
    {
        return ts;
    }

    public void setTs(Long ts)
    {
        this.ts = ts;
    }

    public String getNote()
    {
        return note;
    }

    public void setNote(String note)
    {
        this.note = note;
    }

    public String getMood()
    {
        return mood;
    }

    public void setMood(String mood)
    {
        this.mood = mood;
    }

    public Date getCreatedAt()
    {
        return createdAt;
    }

    public void setCreatedAt(Date createdAt)
    {
        this.createdAt = createdAt;
    }

    public Date getUpdatedAt()
    {
        return updatedAt;
    }

    public void setUpdatedAt(Date updatedAt)
    {
        this.updatedAt = updatedAt;
    }
}
