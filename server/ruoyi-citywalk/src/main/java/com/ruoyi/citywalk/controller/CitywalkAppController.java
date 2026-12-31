package com.ruoyi.citywalk.controller;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ruoyi.citywalk.domain.dto.CitywalkLoginRequest;
import com.ruoyi.citywalk.domain.dto.CitywalkStateRequest;
import com.ruoyi.citywalk.service.CitywalkAuthService;
import com.ruoyi.citywalk.service.CitywalkCatalogService;
import com.ruoyi.citywalk.service.CitywalkStateService;
import com.ruoyi.common.annotation.Anonymous;
import com.ruoyi.common.core.domain.AjaxResult;

/**
 * 城市漫步小程序移动端接口。
 * <p>
 * 统一前缀 {@code /citywalk/app}；使用 {@link Anonymous} 绕过若依后台 JWT 鉴权
 * （若依后台 token 与小程序 app token 相互独立）：
 * <ul>
 *   <li>GET  /catalog：匿名内容目录；</li>
 *   <li>POST /auth/wx-login：微信登录（用 code 换 openid 并签发 app token）；</li>
 *   <li>POST /auth/dev-login：仅本地开发可用的游客登录（由配置开关控制）；</li>
 *   <li>GET/PUT /me/state：由 {@link CitywalkAuthService#requireUserId(HttpServletRequest)} 校验
 *       X-Citywalk-Token 请求头。</li>
 * </ul>
 * 返回体统一为若依 {@link AjaxResult}：{@code {code, msg, data}}，业务成功 code=200。
 *
 * @author citywalk
 */
@Anonymous
@RestController
@RequestMapping("/citywalk/app")
public class CitywalkAppController
{
    @Autowired
    private CitywalkCatalogService catalogService;

    @Autowired
    private CitywalkAuthService authService;

    @Autowired
    private CitywalkStateService stateService;

    /**
     * 获取内容目录（34 个省级行政区、348 个城市项、186 个地点），匿名访问。
     *
     * @return AjaxResult，data 为 provinces + spots
     */
    @GetMapping("/catalog")
    public AjaxResult catalog()
    {
        return AjaxResult.success(catalogService.getCatalog());
    }

    /**
     * 微信登录：用 wx.login 获取的 code 换取 openid 并签发 app token，匿名访问。
     *
     * @param body 请求体，code 必填
     * @return AjaxResult，data 为 token / tokenType / expiresIn / userId
     */
    @PostMapping("/auth/wx-login")
    public AjaxResult wxLogin(@RequestBody(required = false) CitywalkLoginRequest body)
    {
        return AjaxResult.success(authService.wxLogin(body));
    }

    /**
     * 开发联调登录：citywalk.wx.dev-login-enabled=true 时可用，匿名访问。
     * 仅供 B/A 联调使用，正式部署前应通过环境变量 CITYWALK_DEV_LOGIN=false 关闭。
     *
     * @param body 请求体，deviceId 必填
     * @return AjaxResult，data 为 token / tokenType / expiresIn / userId
     */
    @PostMapping("/auth/dev-login")
    public AjaxResult devLogin(@RequestBody(required = false) CitywalkLoginRequest body)
    {
        return AjaxResult.success(authService.devLogin(body));
    }

    /**
     * 读取“我的数据”快照（收藏、打卡含手账、最近地区）。
     * 需要在请求头 X-Citywalk-Token 中携带登录接口返回的 token。
     *
     * @param request HTTP 请求（用于读取 app token）
     * @return AjaxResult，data 为 CitywalkStateVO
     */
    @GetMapping("/me/state")
    public AjaxResult getState(HttpServletRequest request)
    {
        Long userId = authService.requireUserId(request);
        return AjaxResult.success(stateService.getState(userId));
    }

    /**
     * 整份覆盖“我的数据”快照：在同一个事务内替换收藏、打卡（含手账）与最近地区。
     * 需要在请求头 X-Citywalk-Token 中携带登录接口返回的 token。
     *
     * @param request HTTP 请求（用于读取 app token）
     * @param body    客户端快照：favorites / checkins / lastRegion
     * @return AjaxResult，data 为覆盖后的服务端状态（与 GET 相同）
     */
    @PutMapping("/me/state")
    public AjaxResult replaceState(HttpServletRequest request,
            @RequestBody(required = false) CitywalkStateRequest body)
    {
        Long userId = authService.requireUserId(request);
        return AjaxResult.success(stateService.replaceState(userId, body));
    }
}
