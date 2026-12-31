package com.ruoyi.citywalk.mapper;

import java.util.Date;

import org.apache.ibatis.annotations.Param;

import com.ruoyi.citywalk.domain.CwUser;

/**
 * 小程序用户 Mapper（cw_user）。
 *
 * @author citywalk
 */
public interface CitywalkUserMapper
{
    /**
     * 按微信 openid 查询用户。
     *
     * @param openid 微信 openid（或开发登录的 dev_ 前缀标识）
     * @return 用户行；不存在时返回 null
     */
    CwUser selectByOpenid(@Param("openid") String openid);

    /**
     * 新增用户，并把自增主键回填到入参对象的 id 字段。
     *
     * @param user 待新增用户（openid、createdAt、lastLoginAt 必填）
     * @return 影响行数
     */
    int insertUser(CwUser user);

    /**
     * 更新用户最近登录时间。
     *
     * @param id          用户 id
     * @param lastLoginAt 最近登录时间
     * @return 影响行数
     */
    int updateLastLogin(@Param("id") Long id, @Param("lastLoginAt") Date lastLoginAt);
}
