package com.ruoyi.citywalk.service;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ruoyi.citywalk.domain.CwCheckin;
import com.ruoyi.citywalk.domain.CwCity;
import com.ruoyi.citywalk.domain.CwUserState;
import com.ruoyi.citywalk.domain.dto.CitywalkCheckinItem;
import com.ruoyi.citywalk.domain.dto.CitywalkLastRegion;
import com.ruoyi.citywalk.domain.dto.CitywalkStateRequest;
import com.ruoyi.citywalk.domain.vo.CitywalkStateVO;
import com.ruoyi.citywalk.mapper.CitywalkContentMapper;
import com.ruoyi.citywalk.mapper.CitywalkStateMapper;
import com.ruoyi.common.exception.ServiceException;

/**
 * 用户数据同步服务：读取与整份覆盖“我的数据”（收藏、打卡含手账、最近地区）。
 * 采用“客户端快照整份覆盖”方式：PUT 时事务内先删除该用户的收藏/打卡，再按请求顺序重新写入，
 * 最后一次上传为准；不会出现已删除的收藏被旧数据合并复活的问题。
 *
 * @author citywalk
 */
@Service
public class CitywalkStateService
{
    /** 收藏数量上限（防异常大请求） */
    private static final int MAX_FAVORITES = 1000;

    /** 打卡记录数量上限（防异常大请求） */
    private static final int MAX_CHECKINS = 5000;

    /** 地点 id 格式：1–32 位字母、数字、下划线或短横线 */
    private static final Pattern SPOT_ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{1,32}$");

    /** 日期格式：YYYY-MM-DD */
    private static final Pattern DATE_PATTERN = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");

    /** 手账心情合法取值（与前端 CheckinMood 一致） */
    private static final Set<String> VALID_MOODS = Set.of("平静", "开心", "期待", "怀念", "满足");

    @Autowired
    private CitywalkStateMapper stateMapper;

    @Autowired
    private CitywalkContentMapper contentMapper;

    /**
     * 读取用户当前全部同步数据。
     *
     * @param userId 小程序用户 id（cw_user.id）
     * @return 收藏（按写入顺序）、打卡（含手账）、最近地区、最近同步时间
     */
    public CitywalkStateVO getState(Long userId)
    {
        List<String> favorites = stateMapper.selectFavoriteSpotIds(userId);
        List<CwCheckin> rows = stateMapper.selectCheckinsByUserId(userId);
        List<CitywalkCheckinItem> checkins = new ArrayList<>();
        for (CwCheckin row : rows)
        {
            checkins.add(new CitywalkCheckinItem(row.getSpotId(), row.getCheckinDate(), row.getTs(),
                    row.getNote(), row.getMood()));
        }

        CitywalkLastRegion lastRegion = null;
        Date updatedAt = null;
        CwUserState state = stateMapper.selectStateByUserId(userId);
        if (state != null)
        {
            updatedAt = state.getStateUpdatedAt();
            if (state.getLastRegionProvinceId() != null && state.getLastRegionCityId() != null)
            {
                lastRegion = new CitywalkLastRegion(state.getLastRegionProvinceId(), state.getLastRegionCityId());
            }
        }
        return new CitywalkStateVO(
                favorites == null ? Collections.emptyList() : favorites,
                checkins, lastRegion, updatedAt);
    }

    /**
     * 用客户端整份快照覆盖用户的收藏、打卡与最近地区。
     * 参数校验在任何写库操作之前完成；所有写操作在同一事务内，异常全部回滚。
     *
     * @param userId  小程序用户 id（cw_user.id）
     * @param request 客户端快照（favorites / checkins / lastRegion）
     * @return 写入后的服务端状态（与 GET /me/state 相同）
     */
    @Transactional(rollbackFor = Exception.class)
    public CitywalkStateVO replaceState(Long userId, CitywalkStateRequest request)
    {
        if (request == null)
        {
            throw new ServiceException("请求体不能为空", 400);
        }

        List<String> favorites = normalizeFavorites(request.favorites());
        List<CitywalkCheckinItem> checkins = normalizeCheckins(request.checkins());
        CitywalkLastRegion lastRegion = normalizeLastRegion(request.lastRegion());

        // 校验地点 id 都存在于 cw_spot（未通过校验时尚未写库）
        Set<String> validSpotIds = new HashSet<>(contentMapper.selectAllSpotIds());
        for (String spotId : favorites)
        {
            if (!validSpotIds.contains(spotId))
            {
                throw new ServiceException("收藏中包含不存在的地点：" + spotId, 400);
            }
        }
        for (CitywalkCheckinItem item : checkins)
        {
            if (!validSpotIds.contains(item.spotId()))
            {
                throw new ServiceException("打卡记录中包含不存在的地点：" + item.spotId(), 400);
            }
        }

        Date now = new Date();
        stateMapper.deleteFavoritesByUserId(userId);
        for (String spotId : favorites)
        {
            stateMapper.insertFavorite(userId, spotId, now);
        }

        stateMapper.deleteCheckinsByUserId(userId);
        for (CitywalkCheckinItem item : checkins)
        {
            CwCheckin row = new CwCheckin();
            row.setUserId(userId);
            row.setSpotId(item.spotId());
            row.setCheckinDate(item.date());
            row.setTs(item.ts());
            row.setNote(item.note());
            row.setMood(item.mood());
            row.setCreatedAt(now);
            row.setUpdatedAt(now);
            stateMapper.insertCheckin(row);
        }

        CwUserState state = stateMapper.selectStateByUserId(userId);
        boolean firstSync = state == null;
        if (firstSync)
        {
            state = new CwUserState();
        }
        state.setUserId(userId);
        state.setLastRegionProvinceId(lastRegion == null ? null : lastRegion.provinceId());
        state.setLastRegionCityId(lastRegion == null ? null : lastRegion.cityId());
        state.setStateUpdatedAt(now);
        if (firstSync)
        {
            stateMapper.insertState(state);
        }
        else
        {
            stateMapper.updateState(state);
        }
        return getState(userId);
    }

    /**
     * 规范化收藏列表：去空白、去重（保留首次出现顺序）、校验 id 格式与数量上限。
     *
     * @param input 客户端上传的收藏 id 数组（可为 null）
     * @return 去重后的收藏 id 列表
     */
    private List<String> normalizeFavorites(List<String> input)
    {
        if (input == null)
        {
            return new ArrayList<>();
        }
        if (input.size() > MAX_FAVORITES)
        {
            throw new ServiceException("收藏数量超过上限（" + MAX_FAVORITES + "）", 400);
        }
        LinkedHashSet<String> unique = new LinkedHashSet<>();
        for (String raw : input)
        {
            String spotId = raw == null ? "" : raw.trim();
            if (!SPOT_ID_PATTERN.matcher(spotId).matches())
            {
                throw new ServiceException("收藏中存在非法地点 id", 400);
            }
            unique.add(spotId);
        }
        return new ArrayList<>(unique);
    }

    /**
     * 规范化打卡列表：校验 spotId / date / ts / note / mood，按 spotId+date 去重（后出现的覆盖先出现的）。
     *
     * @param input 客户端上传的打卡数组（可为 null）
     * @return 规范化后的打卡列表（保持首次出现顺序）
     */
    private List<CitywalkCheckinItem> normalizeCheckins(List<CitywalkCheckinItem> input)
    {
        if (input == null)
        {
            return new ArrayList<>();
        }
        if (input.size() > MAX_CHECKINS)
        {
            throw new ServiceException("打卡记录数量超过上限（" + MAX_CHECKINS + "）", 400);
        }
        Map<String, CitywalkCheckinItem> unique = new LinkedHashMap<>();
        for (CitywalkCheckinItem item : input)
        {
            if (item == null)
            {
                throw new ServiceException("打卡记录中存在空项", 400);
            }
            String spotId = item.spotId() == null ? "" : item.spotId().trim();
            if (!SPOT_ID_PATTERN.matcher(spotId).matches())
            {
                throw new ServiceException("打卡记录中存在非法地点 id", 400);
            }
            String date = item.date() == null ? "" : item.date().trim();
            if (!DATE_PATTERN.matcher(date).matches())
            {
                throw new ServiceException("打卡日期格式应为 YYYY-MM-DD：" + date, 400);
            }
            try
            {
                LocalDate.parse(date);
            }
            catch (DateTimeParseException e)
            {
                throw new ServiceException("打卡日期不合法：" + date, 400);
            }
            Long ts = item.ts();
            if (ts == null || ts.longValue() <= 0)
            {
                throw new ServiceException("打卡时间戳 ts 不合法", 400);
            }
            String note = item.note();
            if (note != null)
            {
                if (note.isEmpty())
                {
                    note = null;
                }
                else if (note.length() > 80)
                {
                    throw new ServiceException("手账备注最多 80 字", 400);
                }
            }
            String mood = item.mood();
            if (mood != null)
            {
                mood = mood.trim();
                if (mood.isEmpty())
                {
                    mood = null;
                }
                else if (!VALID_MOODS.contains(mood))
                {
                    throw new ServiceException("手账心情不合法：" + mood, 400);
                }
            }
            unique.put(spotId + "|" + date, new CitywalkCheckinItem(spotId, date, ts, note, mood));
        }
        return new ArrayList<>(unique.values());
    }

    /**
     * 校验并规范化最近地区：两者都空视为未选择（null）；只给一个或引用不存在的省/市视为非法。
     *
     * @param input 客户端上传的 lastRegion（可为 null）
     * @return 规范化后的最近地区，或 null
     */
    private CitywalkLastRegion normalizeLastRegion(CitywalkLastRegion input)
    {
        if (input == null)
        {
            return null;
        }
        String provinceId = input.provinceId() == null ? "" : input.provinceId().trim();
        String cityId = input.cityId() == null ? "" : input.cityId().trim();
        if (provinceId.isEmpty() && cityId.isEmpty())
        {
            return null;
        }
        if (provinceId.isEmpty() || cityId.isEmpty())
        {
            throw new ServiceException("上次地区参数不完整（需要同时提供 provinceId 与 cityId）", 400);
        }
        if (provinceId.length() > 32 || cityId.length() > 48)
        {
            throw new ServiceException("上次地区参数过长", 400);
        }
        if (contentMapper.countProvinceById(provinceId) == 0)
        {
            throw new ServiceException("上次地区省份不存在：" + provinceId, 400);
        }
        CwCity city = contentMapper.selectCityById(cityId);
        if (city == null || !provinceId.equals(city.getProvinceId()))
        {
            throw new ServiceException("上次地区城市不存在或归属不正确：" + cityId, 400);
        }
        return new CitywalkLastRegion(provinceId, cityId);
    }
}
