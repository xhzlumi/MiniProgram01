package com.ruoyi.citywalk.domain.vo;

/**
 * 小程序登录成功后返回的登录凭证。
 * 之后请求 /citywalk/app/me/state 时放在请求头 X-Citywalk-Token 中（不是若依后台的 JWT）。
 *
 * @param token     小程序 app token（32 位随机十六进制）
 * @param tokenType 固定为 Bearer，仅用于说明凭证类型
 * @param expiresIn 有效期（秒）
 * @param userId    小程序用户 id（cw_user.id）
 * @author citywalk
 */
public record CitywalkLoginVO(String token, String tokenType, long expiresIn, Long userId)
{
}
