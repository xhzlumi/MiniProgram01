package com.ruoyi.citywalk.domain;

import java.util.Date;

/**
 * 小程序用户数据库行（对应 cw_user）。
 * 与若依后台管理员（sys_user）分开；后续如需复用若依权限体系，可通过 sys_user_id 关联。
 *
 * @author citywalk
 */
public class CwUser
{
    /** 用户 id（自增主键） */
    private Long id;

    /** 微信 openid（唯一） */
    private String openid;

    /** 昵称（可选） */
    private String nickname;

    /** 头像地址（可选） */
    private String avatarUrl;

    /** 可选的若依 sys_user.user_id */
    private Long sysUserId;

    /** 创建时间 */
    private Date createdAt;

    /** 最近登录时间 */
    private Date lastLoginAt;

    public Long getId()
    {
        return id;
    }

    public void setId(Long id)
    {
        this.id = id;
    }

    public String getOpenid()
    {
        return openid;
    }

    public void setOpenid(String openid)
    {
        this.openid = openid;
    }

    public String getNickname()
    {
        return nickname;
    }

    public void setNickname(String nickname)
    {
        this.nickname = nickname;
    }

    public String getAvatarUrl()
    {
        return avatarUrl;
    }

    public void setAvatarUrl(String avatarUrl)
    {
        this.avatarUrl = avatarUrl;
    }

    public Long getSysUserId()
    {
        return sysUserId;
    }

    public void setSysUserId(Long sysUserId)
    {
        this.sysUserId = sysUserId;
    }

    public Date getCreatedAt()
    {
        return createdAt;
    }

    public void setCreatedAt(Date createdAt)
    {
        this.createdAt = createdAt;
    }

    public Date getLastLoginAt()
    {
        return lastLoginAt;
    }

    public void setLastLoginAt(Date lastLoginAt)
    {
        this.lastLoginAt = lastLoginAt;
    }
}
