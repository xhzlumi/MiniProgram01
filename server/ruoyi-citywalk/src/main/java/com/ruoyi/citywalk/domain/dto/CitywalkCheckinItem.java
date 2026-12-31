package com.ruoyi.citywalk.domain.dto;

/**
 * 单条打卡记录（同步接口的输入与输出共用）。
 * date 为本地自然日 YYYY-MM-DD；ts 为 13 位毫秒时间戳；note 最多 80 字；mood 取值为
 * 平静 / 开心 / 期待 / 怀念 / 满足 之一（均可空）。
 *
 * @param spotId 地点 id（如 spot_001）
 * @param date   打卡自然日 YYYY-MM-DD
 * @param ts     打卡毫秒时间戳
 * @param note   手账备注（可空）
 * @param mood   手账心情（可空）
 * @author citywalk
 */
public record CitywalkCheckinItem(String spotId, String date, Long ts, String note, String mood)
{
}
