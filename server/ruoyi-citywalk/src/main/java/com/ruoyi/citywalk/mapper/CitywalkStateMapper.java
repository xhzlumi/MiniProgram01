package com.ruoyi.citywalk.mapper;

import java.util.Date;
import java.util.List;

import org.apache.ibatis.annotations.Param;

import com.ruoyi.citywalk.domain.CwCheckin;
import com.ruoyi.citywalk.domain.CwUserState;

/**
 * 用户数据同步 Mapper（cw_favorite / cw_checkin / cw_user_state）。
 * 整份快照覆盖时按“先删后插”实现，必须与 CitywalkStateService 的事务方法一起使用。
 *
 * @author citywalk
 */
public interface CitywalkStateMapper
{
    /**
     * 查询用户收藏的地点 id（按写入顺序，即 id 升序）。
     *
     * @param userId 用户 id
     * @return 收藏的地点 id 列表
     */
    List<String> selectFavoriteSpotIds(@Param("userId") Long userId);

    /**
     * 删除用户的全部收藏。
     *
     * @param userId 用户 id
     * @return 删除行数
     */
    int deleteFavoritesByUserId(@Param("userId") Long userId);

    /**
     * 新增一条收藏。
     *
     * @param userId    用户 id
     * @param spotId    地点 id
     * @param createdAt 收藏时间
     * @return 影响行数
     */
    int insertFavorite(@Param("userId") Long userId, @Param("spotId") String spotId, @Param("createdAt") Date createdAt);

    /**
     * 查询用户的全部打卡记录（按写入顺序，即 id 升序）。
     *
     * @param userId 用户 id
     * @return 打卡记录列表
     */
    List<CwCheckin> selectCheckinsByUserId(@Param("userId") Long userId);

    /**
     * 删除用户的全部打卡记录。
     *
     * @param userId 用户 id
     * @return 删除行数
     */
    int deleteCheckinsByUserId(@Param("userId") Long userId);

    /**
     * 新增一条打卡记录。
     *
     * @param checkin 打卡记录（userId、spotId、checkinDate、ts、createdAt、updatedAt 必填）
     * @return 影响行数
     */
    int insertCheckin(CwCheckin checkin);

    /**
     * 查询用户的最近地区状态。
     *
     * @param userId 用户 id
     * @return 状态行；不存在时返回 null
     */
    CwUserState selectStateByUserId(@Param("userId") Long userId);

    /**
     * 新增用户的最近地区状态（首次同步时）。
     *
     * @param state 状态行
     * @return 影响行数
     */
    int insertState(CwUserState state);

    /**
     * 更新用户的最近地区状态（已存在时）。
     *
     * @param state 状态行
     * @return 影响行数
     */
    int updateState(CwUserState state);
}
