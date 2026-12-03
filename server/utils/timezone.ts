/** 未传时区时的缺省日历 */
export const DEFAULT_TIMEZONE = 'Asia/Shanghai'
/** IANA 时区名称的长度上限 */
const MAX_TIMEZONE_LENGTH = 64

/**
 * 解析请求里的 IANA 时区。
 * 空值回落到东八区；非字符串、过长或系统无法识别的时区返回失败，由调用方按输入错误拒绝。
 * @param input 请求里的时区原值
 * @returns 成功时带规范后的时区名，失败时只有 ok 为 false
 */
export const resolveTimeZone = (input: unknown): { ok: true; timeZone: string } | { ok: false } => {
  if (input === undefined || input === null || input === '') {
    return { ok: true, timeZone: DEFAULT_TIMEZONE }
  }
  if (typeof input !== 'string') return { ok: false }
  const timeZone = input.trim()
  if (!timeZone || timeZone.length > MAX_TIMEZONE_LENGTH) return { ok: false }
  try {
    Intl.DateTimeFormat('en-US', { timeZone }).format()
    return { ok: true, timeZone }
  } catch {
    return { ok: false }
  }
}

/**
 * 取指定时区此刻所在的公历年。
 * @param timeZone 已通过校验的 IANA 时区
 * @returns 四位公历年数字
 */
export const currentYearInTimeZone = (timeZone: string): number => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric' }).formatToParts(new Date())
  const year = parts.find((part) => part.type === 'year')
  return Number(year?.value)
}

/** 指定时区「今天」在年度回顾里的时钟读数 */
export interface ReportClock {
  /** 本次时区的今年 */
  year: number
  /** 今天是当年的第几天，含今天，1 月 1 日为 1 */
  dayOfYear: number
  /** 当年一共几天，闰年 366，平年 365 */
  daysInYear: number
}

/**
 * 取指定时区此刻的年份、当年第几天和当年总天数。
 * 只用时区判断「今天」，不影响已记账流水的归属年。
 * @param timeZone 已通过校验的 IANA 时区
 * @param now 当前时刻，默认取系统时间，可传入固定值便于验证边界
 * @returns 今年、今天是当年第几天（含今天）、当年总天数
 */
export const clockInTimeZone = (timeZone: string, now: Date = new Date()): ReportClock => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now)
  const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value)
  const year = pick('year')
  const month = pick('month')
  const day = pick('day')
  const dayOfYear = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86400000) + 1
  const daysInYear = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000
  return { year, dayOfYear, daysInYear }
}
