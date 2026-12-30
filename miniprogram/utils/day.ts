import { toDateKey } from './date'

/** 跨午夜监听句柄（E1） */
export interface DayWatcher {
  /** 停止监听并清理定时器；重复调用安全 */
  stop: () => void
  /** 当前用于计算的日期（本地 YYYY-MM-DD） */
  currentKey: () => string
}

/**
 * 计算距离下一个本地零点的毫秒数（E1）。
 * 目标时间为次日 00:00:00.050（50ms 缓冲，避免定时器在零点前被唤醒造成日期未变）；
 * 结果最小为 1000ms，防止时钟回拨或临界时刻立即重复触发。
 * @param now 当前时间
 * @returns 距下一个本地零点的毫秒数
 */
export function msUntilNextDay(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 50)
  return Math.max(1000, next.getTime() - now.getTime())
}

/**
 * 启动跨午夜监听（E1）：页面保留在前台跨过本地零点时触发 onDayChange（参数为新的今天 YYYY-MM-DD），
 * 随后按新日期重新计时；页面隐藏/卸载时调用 stop() 停止。
 * 说明：小程序切到后台时定时器可能被暂停，各页面 onShow 仍会按当前日期与本地存储刷新；
 * 本监听只负责“页面停留在前台跨过零点”的自动刷新。在支持 unref 的运行环境（如 Node 测试）中不阻塞进程退出。
 * @param onDayChange 跨过零点后的回调，参数为新的今天（本地 YYYY-MM-DD）
 * @param now 可选的时间来源（默认 new Date()，测试可注入固定时钟）
 * @returns 监听句柄：stop() 停止监听；currentKey() 返回按当前时钟计算的今天
 */
export function startDayWatcher(onDayChange: (todayKey: string) => void, now: () => Date = () => new Date()): DayWatcher {
  let timer: ReturnType<typeof setTimeout> | null = null
  let stopped = false

  const schedule = () => {
    if (stopped) {
      return
    }
    timer = setTimeout(() => {
      timer = null
      if (stopped) {
        return
      }
      onDayChange(toDateKey(now()))
      schedule()
    }, msUntilNextDay(now()))
    // 小程序 setTimeout 返回数字（没有 unref）；Node 环境返回 Timeout，可 unref 以免阻止测试进程退出
    const handle = timer as unknown as { unref?: () => void }
    if (handle && typeof handle.unref === 'function') {
      handle.unref()
    }
  }

  schedule()
  return {
    stop() {
      stopped = true
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
    },
    currentKey() {
      return toDateKey(now())
    },
  }
}
