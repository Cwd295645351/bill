/**
 * 将时间说法解析为明确的起止（毫秒时间戳）。
 *
 * 关键口径：账本记录存的是「当地时区当天 00:00」的时间戳，
 * 因此区间的日界也必须按同一时区的本地 00:00–23:59:59.999 计算，
 * 不能用 UTC 日界（两者在东八区相差 8 小时，会漏查当天记录）。
 */
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'

dayjs.extend(utc)
dayjs.extend(timezone)

export interface DateRangeMs {
  beginDate: number
  endDate: number
  label: string
}

const DEFAULT_TZ = 'Asia/Shanghai'
const DAY_MS = 24 * 60 * 60 * 1000

/** 某时区下某个日历日 00:00:00.000 的毫秒时间戳 */
const dayStartMs = (y: number, m: number, d: number, tz: string) =>
  dayjs.tz(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} 00:00:00`, tz).valueOf()

/** 某时区下某个日历日 23:59:59.999 的毫秒时间戳 */
const dayEndMs = (y: number, m: number, d: number, tz: string) =>
  dayjs.tz(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} 23:59:59`, tz).valueOf() + 999

/** 指定时区「今天」的日历（年/月/日）与本地日界 */
const localToday = (tz: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz || DEFAULT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())
  const v = Object.fromEntries(parts.map((p) => [p.type, p.value]))
  const y = Number(v.year)
  const m = Number(v.month)
  const d = Number(v.day)
  return { y, m, d, begin: dayStartMs(y, m, d, tz), end: dayEndMs(y, m, d, tz) }
}

/**
 * 解析绝对日期（含具体某一天）。账本允许录入未来/历史任意日期的记录，
 * 因此未来日期不能被截断到今天。
 * 支持：2026年12月31日 / 2026-12-31 / 去年12月31日 / 12月31日 / 12-31。
 */
const resolveAbsoluteDate = (raw: string, tz: string): DateRangeMs | null => {
  const today = localToday(tz)

  // YYYY年M月D日 / YYYY-M-D / YYYY/M/D
  const withYear = raw.match(/(20\d{2})\s*[年\-\/]\s*(\d{1,2})\s*[月\-\/]\s*(\d{1,2})\s*[日号]?/)
  // 去年/前年/今年 M月D日
  const withRelYear = raw.match(/(去年|前年|今年)\s*(\d{1,2})\s*[月\-\/]\s*(\d{1,2})\s*[日号]?/)
  // M月D日 / M-D / M/D（缺省年份按今年）
  const monthDay = raw.match(/(?:^|[^\d])(\d{1,2})\s*[月\-\/]\s*(\d{1,2})\s*[日号]?/)

  let y: number
  let m: number
  let d: number
  if (withYear) {
    y = Number(withYear[1]); m = Number(withYear[2]); d = Number(withYear[3])
  } else if (withRelYear) {
    y = withRelYear[1] === '去年' ? today.y - 1 : withRelYear[1] === '前年' ? today.y - 2 : today.y
    m = Number(withRelYear[2]); d = Number(withRelYear[3])
  } else if (monthDay) {
    y = today.y; m = Number(monthDay[1]); d = Number(monthDay[2])
  } else {
    return null
  }

  if (m < 1 || m > 12 || d < 1 || d > 31) return null
  // 校验真实日历日（排除 2 月 30 日一类）
  const probe = dayjs.tz(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, tz)
  if (!probe.isValid() || probe.year() !== y || probe.month() + 1 !== m || probe.date() !== d) {
    return null
  }

  return {
    beginDate: dayStartMs(y, m, d, tz),
    endDate: dayEndMs(y, m, d, tz),
    label: `${y}年${m}月${d}日`
  }
}

/**
 * 解析时间说法。近月 N≤60，近年 N≤10。
 * 绝对日期优先，避免「今年12月31日」被当成整年。
 */
export const resolveRelativeRange = (text: string, timeZone = DEFAULT_TZ): DateRangeMs | null => {
  const tz = timeZone || DEFAULT_TZ
  const raw = String(text || '').trim()
  if (!raw) return null
  const today = localToday(tz)

  const absolute = resolveAbsoluteDate(raw, tz)
  if (absolute) return absolute

  if (/今天/.test(raw)) {
    return { beginDate: today.begin, endDate: today.end, label: '今天' }
  }
  if (/昨天/.test(raw)) {
    const y = dayjs.tz(`${today.y}-${String(today.m).padStart(2, '0')}-${String(today.d).padStart(2, '0')}`, tz).subtract(1, 'day')
    return {
      beginDate: dayStartMs(y.year(), y.month() + 1, y.date(), tz),
      endDate: dayEndMs(y.year(), y.month() + 1, y.date(), tz),
      label: '昨天'
    }
  }
  if (/本周|这周/.test(raw)) {
    // 近 7 天（含今天）；对外标签写「近 7 天」，避免被当成自然周
    return { beginDate: today.begin - 6 * DAY_MS, endDate: today.end, label: '近 7 天' }
  }
  if (/上周/.test(raw)) {
    const end = dayjs.tz(`${today.y}-${String(today.m).padStart(2, '0')}-${String(today.d).padStart(2, '0')}`, tz).subtract(7, 'day')
    const weekEnd = dayEndMs(end.year(), end.month() + 1, end.date(), tz)
    const weekBegin = dayStartMs(end.year(), end.month() + 1, end.date(), tz) - 6 * DAY_MS
    return { beginDate: weekBegin, endDate: weekEnd, label: '上周' }
  }
  if (/上个月|上月/.test(raw)) {
    const prev = dayjs.tz(`${today.y}-${String(today.m).padStart(2, '0')}-01`, tz).subtract(1, 'month')
    return {
      beginDate: dayStartMs(prev.year(), prev.month() + 1, 1, tz),
      endDate: dayEndMs(prev.year(), prev.month() + 1, prev.daysInMonth(), tz),
      label: '上个月'
    }
  }
  if (/这个月|本月/.test(raw)) {
    // 覆盖完整自然月（含已录入的未来日期），不停在今天
    return {
      beginDate: dayStartMs(today.y, today.m, 1, tz),
      endDate: dayEndMs(today.y, today.m, dayjs.tz(`${today.y}-${String(today.m).padStart(2, '0')}-01`, tz).daysInMonth(), tz),
      label: '这个月'
    }
  }
  if (/今年/.test(raw) && !/近/.test(raw)) {
    // 覆盖完整自然年（含已录入的未来日期），不停在今天
    return {
      beginDate: dayStartMs(today.y, 1, 1, tz),
      endDate: dayEndMs(today.y, 12, 31, tz),
      label: '今年'
    }
  }
  if (/前年/.test(raw) && !/近/.test(raw)) {
    const y = today.y - 2
    return {
      beginDate: dayStartMs(y, 1, 1, tz),
      endDate: dayEndMs(y, 12, 31, tz),
      label: `${y}年`
    }
  }
  if (/去年/.test(raw) && !/近/.test(raw)) {
    const y = today.y - 1
    return {
      beginDate: dayStartMs(y, 1, 1, tz),
      endDate: dayEndMs(y, 12, 31, tz),
      label: `${y}年`
    }
  }
  if (/近几个月/.test(raw)) {
    // 含当月在内的近 3 个完整自然月
    const start = dayjs.tz(`${today.y}-${String(today.m).padStart(2, '0')}-01`, tz).subtract(2, 'month')
    return {
      beginDate: dayStartMs(start.year(), start.month() + 1, 1, tz),
      endDate: dayEndMs(
        today.y,
        today.m,
        dayjs.tz(`${today.y}-${String(today.m).padStart(2, '0')}-01`, tz).daysInMonth(),
        tz
      ),
      label: '近 3 个自然月'
    }
  }

  const monthMatch = raw.match(/近\s*(\d+)\s*个?月/)
  if (monthMatch) {
    const n = Math.min(60, Math.max(1, Number(monthMatch[1])))
    return { beginDate: today.begin - n * 30 * DAY_MS, endDate: today.end, label: `近${n}月` }
  }
  const yearMatch = raw.match(/近\s*(\d+)\s*年/)
  if (yearMatch) {
    const n = Math.min(10, Math.max(1, Number(yearMatch[1])))
    return { beginDate: today.begin - n * 365 * DAY_MS, endDate: today.end, label: `近${n}年` }
  }

  return null
}

/** 解析自然年 */
export const resolveNaturalYear = (text: string, timeZone = DEFAULT_TZ): number | null => {
  const m = String(text || '').match(/(20\d{2})\s*年?/)
  if (m) return Number(m[1])
  if (/今年/.test(text)) return localToday(timeZone || DEFAULT_TZ).y
  if (/前年/.test(text)) return localToday(timeZone || DEFAULT_TZ).y - 2
  if (/去年/.test(text)) return localToday(timeZone || DEFAULT_TZ).y - 1
  return null
}

export { DEFAULT_TZ }
