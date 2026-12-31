package com.ruoyi.citywalk.service;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Date;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import jakarta.servlet.http.HttpServletRequest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.alibaba.fastjson2.JSON;
import com.alibaba.fastjson2.JSONObject;
import com.ruoyi.citywalk.domain.CwUser;
import com.ruoyi.citywalk.domain.dto.CitywalkLoginRequest;
import com.ruoyi.citywalk.domain.vo.CitywalkLoginVO;
import com.ruoyi.citywalk.mapper.CitywalkUserMapper;
import com.ruoyi.common.core.redis.RedisCache;
import com.ruoyi.common.exception.ServiceException;

/**
 * 小程序登录与 app token 服务。
 * - 真实微信登录：用 wx.login 的 code 调 jscode2session 换取 openid；AppSecret 只从后端环境变量读取。
 * - 开发登录：仅当 citywalk.wx.dev-login-enabled=true 时开放，用 deviceId 生成 dev_ 前缀的本地用户。
 * - app token：32 位随机串，在 Redis 中保存 userId，有效期默认 30 天；请求头为 X-Citywalk-Token。
 *   它独立于若依后台的 JWT（Authorization），互不影响。
 *
 * @author citywalk
 */
@Service
public class CitywalkAuthService
{
    private static final Logger log = LoggerFactory.getLogger(CitywalkAuthService.class);

    /** 小程序 app token 存放前缀（Redis key） */
    private static final String TOKEN_KEY_PREFIX = "citywalk:app:token:";

    /** 小程序 app token 的 HTTP 请求头（不使用 Authorization，避免被若依 JWT 过滤器解析） */
    public static final String TOKEN_HEADER = "X-Citywalk-Token";

    /** 微信 code2session 接口地址 */
    private static final String WX_CODE2SESSION_URL = "https://api.weixin.qq.com/sns/jscode2session";

    /** app token 格式：32 位小写十六进制 */
    private static final Pattern TOKEN_PATTERN = Pattern.compile("^[0-9a-f]{32}$");

    /** 开发登录 deviceId 格式：4–48 位字母、数字、下划线或短横线 */
    private static final Pattern DEVICE_ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{4,48}$");

    /** 调用微信接口的 HTTP 客户端（连接超时 5 秒） */
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    @Value("${citywalk.wx.appid:}")
    private String appId;

    @Value("${citywalk.wx.secret:}")
    private String appSecret;

    @Value("${citywalk.wx.dev-login-enabled:false}")
    private boolean devLoginEnabled;

    @Value("${citywalk.app.token-expire-days:30}")
    private int tokenExpireDays;

    @Autowired
    private CitywalkUserMapper userMapper;

    @Autowired
    private RedisCache redisCache;

    /**
     * 微信登录：校验 code，调用微信 jscode2session 换取 openid，写入/更新 cw_user 并签发 app token。
     *
     * @param request 登录请求体（code 必填）
     * @return app token 与有效期（秒）、用户 id
     */
    public CitywalkLoginVO wxLogin(CitywalkLoginRequest request)
    {
        if (request == null)
        {
            throw new ServiceException("请求体不能为空", 400);
        }
        String code = request.code() == null ? "" : request.code().trim();
        if (code.isEmpty())
        {
            throw new ServiceException("缺少微信登录凭证 code", 400);
        }
        if (code.length() > 128)
        {
            throw new ServiceException("微信登录凭证 code 过长", 400);
        }
        if (isBlank(appId) || isBlank(appSecret))
        {
            throw new ServiceException("服务端未配置微信登录参数（WX_APP_SECRET）", 500);
        }

        String openid = exchangeOpenid(code);
        CwUser user = upsertUser(openid);
        return issueToken(user);
    }

    /**
     * 开发联调登录：仅在 citywalk.wx.dev-login-enabled=true 时可用；
     * 用 deviceId 生成 openid = dev_<deviceId>，写入/更新 cw_user 并签发 app token。
     *
     * @param request 登录请求体（deviceId 必填）
     * @return app token 与有效期（秒）、用户 id
     */
    public CitywalkLoginVO devLogin(CitywalkLoginRequest request)
    {
        if (!devLoginEnabled)
        {
            throw new ServiceException("开发登录未启用", 403);
        }
        if (request == null || request.deviceId() == null)
        {
            throw new ServiceException("缺少 deviceId", 400);
        }
        String deviceId = request.deviceId().trim();
        if (!DEVICE_ID_PATTERN.matcher(deviceId).matches())
        {
            throw new ServiceException("deviceId 需为 4–48 位字母、数字、下划线或短横线", 400);
        }

        CwUser user = upsertUser("dev_" + deviceId);
        return issueToken(user);
    }

    /**
     * 从请求头 X-Citywalk-Token 读取 app token，并在 Redis 中解析出小程序用户 id。
     *
     * @param request HTTP 请求
     * @return cw_user.id
     */
    public Long requireUserId(HttpServletRequest request)
    {
        String token = request.getHeader(TOKEN_HEADER);
        if (token == null)
        {
            throw new ServiceException("未登录或登录已过期", 401);
        }
        token = token.trim();
        if (!TOKEN_PATTERN.matcher(token).matches())
        {
            throw new ServiceException("未登录或登录已过期", 401);
        }
        String userId = redisCache.getCacheObject(TOKEN_KEY_PREFIX + token);
        if (userId == null)
        {
            throw new ServiceException("登录已过期，请重新登录", 401);
        }
        try
        {
            return Long.valueOf(userId);
        }
        catch (NumberFormatException e)
        {
            throw new ServiceException("登录状态异常，请重新登录", 401);
        }
    }

    /**
     * 用微信登录 code 调用 jscode2session 接口换取 openid。
     * 注意：完整请求 URL 含 AppSecret，绝不写入日志或返回给前端。
     *
     * @param code wx.login 得到的临时凭证
     * @return 微信 openid
     */
    private String exchangeOpenid(String code)
    {
        String url = WX_CODE2SESSION_URL
                + "?appid=" + encode(appId.trim())
                + "&secret=" + encode(appSecret.trim())
                + "&js_code=" + encode(code)
                + "&grant_type=authorization_code";
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(8))
                .GET()
                .build();
        try
        {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() != 200)
            {
                throw new ServiceException("微信登录接口返回异常（HTTP " + response.statusCode() + "）", 502);
            }
            JSONObject json = JSON.parseObject(response.body());
            if (json == null)
            {
                throw new ServiceException("微信登录接口返回为空", 502);
            }
            Integer errcode = json.getInteger("errcode");
            if (errcode != null && errcode.intValue() != 0)
            {
                String errmsg = json.getString("errmsg");
                throw new ServiceException("微信登录失败：" + (errmsg == null ? "未知错误" : errmsg)
                        + "（errcode " + errcode + "）", 400);
            }
            String openid = json.getString("openid");
            if (isBlank(openid))
            {
                throw new ServiceException("微信登录失败：未返回 openid", 502);
            }
            return openid;
        }
        catch (InterruptedException e)
        {
            Thread.currentThread().interrupt();
            throw new ServiceException("微信登录请求被中断，请重试", 503);
        }
        catch (IOException e)
        {
            log.warn("调用微信 jscode2session 失败：{}", e.getMessage());
            throw new ServiceException("微信登录接口调用失败，请稍后重试", 502);
        }
    }

    /**
     * 按 openid 查询用户，不存在则新增；已存在则更新最近登录时间。
     *
     * @param openid 微信 openid 或开发登录的 dev_ 标识
     * @return 用户行（新用户会回填自增 id）
     */
    private CwUser upsertUser(String openid)
    {
        Date now = new Date();
        CwUser user = userMapper.selectByOpenid(openid);
        if (user == null)
        {
            user = new CwUser();
            user.setOpenid(openid);
            user.setCreatedAt(now);
            user.setLastLoginAt(now);
            userMapper.insertUser(user);
        }
        else
        {
            userMapper.updateLastLogin(user.getId(), now);
            user.setLastLoginAt(now);
        }
        return user;
    }

    /**
     * 生成 32 位随机 app token，把 userId 写入 Redis（带过期时间），并组装登录响应。
     *
     * @param user 已写入 cw_user 的用户
     * @return 登录响应（token / tokenType / expiresIn 秒 / userId）
     */
    private CitywalkLoginVO issueToken(CwUser user)
    {
        int days = tokenExpireDays > 0 ? tokenExpireDays : 30;
        String token = UUID.randomUUID().toString().replace("-", "");
        redisCache.setCacheObject(TOKEN_KEY_PREFIX + token, String.valueOf(user.getId()),
                days * 24 * 60, TimeUnit.MINUTES);
        return new CitywalkLoginVO(token, "Bearer", (long) days * 24 * 60 * 60, user.getId());
    }

    /**
     * 对 URL 查询参数进行 UTF-8 编码。
     *
     * @param value 原始值
     * @return URL 编码后的值
     */
    private String encode(String value)
    {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    /**
     * 判断字符串是否为空白（null、空串或仅空白字符）。
     *
     * @param value 待判断字符串
     * @return true 表示为空白
     */
    private boolean isBlank(String value)
    {
        return value == null || value.trim().isEmpty();
    }
}
