package com.ruoyi.citywalk.domain.vo;

import java.util.Date;
import java.util.List;

import com.ruoyi.citywalk.domain.dto.CitywalkCheckinItem;
import com.ruoyi.citywalk.domain.dto.CitywalkLastRegion;

/**
 * GET /citywalk/app/me/state 与 PUT /citywalk/app/me/state 的返回体：服务端保存的用户数据快照。
 *
 * @param favorites 收藏的地点 id 数组（按上传顺序返回）
 * @param checkins  打卡记录数组（含手账 note / mood）
 * @param lastRegion 上次选择的省/市（可空）
 * @param updatedAt 最近一次成功同步的时间（未同步过时为 null）
 * @author citywalk
 */
public record CitywalkStateVO(
        List<String> favorites,
        List<CitywalkCheckinItem> checkins,
        CitywalkLastRegion lastRegion,
        Date updatedAt)
{
}
