package com.ruoyi.citywalk.domain.dto;

import java.util.List;

/**
 * PUT /citywalk/app/me/state 的请求体：客户端本地用户数据的整份快照。
 * 后端在同一个事务里按用户覆盖 favorites / checkins / lastRegion；未传的数组按空数组处理。
 *
 * @param favorites 收藏的地点 id 数组（按本地数组顺序，允许重复时后端会去重保留首次出现）
 * @param checkins  打卡记录数组
 * @param lastRegion 上次选择的省/市（可空）
 * @author citywalk
 */
public record CitywalkStateRequest(
        List<String> favorites,
        List<CitywalkCheckinItem> checkins,
        CitywalkLastRegion lastRegion)
{
}
