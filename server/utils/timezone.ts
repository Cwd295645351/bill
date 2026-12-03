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
