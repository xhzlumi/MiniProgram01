package com.ruoyi.citywalk.domain.dto;

/**
 * 小程序登录请求体。
 * - POST /citywalk/app/auth/wx-login 读取 code（wx.login 获取的临时凭证）；
 * - POST /citywalk/app/auth/dev-login 读取 deviceId（仅开发联调用的本地设备标识）。
 *
 * @param code     微信 wx.login 临时凭证 code
 * @param deviceId 开发联调用设备标识（仅 dev-login 使用）
 * @author citywalk
 */
public record CitywalkLoginRequest(String code, String deviceId)
{
}
