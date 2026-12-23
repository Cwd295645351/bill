import dayjs from 'dayjs'

/** 时间戳、YYYY-MM-DD 或日期字符串 → dayjs */
function parse(ts: number | string) {
  if (ts === '' || ts == null) return dayjs(Number.NaN)
  if (typeof ts === 'number') return dayjs(ts)
  const text = String(ts).trim()
  if (/^\d+$/.test(text)) {
    const n = Number(text)
    return dayjs(n > 0 && n < 1e12 ? n * 1000 : n)
  }
  return dayjs(text)
}

/** 时间戳格式化为 YYYY-MM-DD */
export function formatDate(ts: number | string) {
  const d = parse(ts)
  return d.isValid() ? d.format('YYYY-MM-DD') : ''
}

/** 当天 00:00:00 时间戳 */
export function dayStartTs(ts: number | string) {
  return parse(ts).startOf('day').valueOf()
}

/** 当天 23:59:59.999 时间戳 */
export function dayEndTs(ts: number | string) {
  return parse(ts).endOf('day').valueOf()
}

export const WEEK_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export function weekLabel(ts: number | string) {
  const d = parse(ts)
  return d.isValid() ? WEEK_LABELS[d.day()] : ''
}

/** antd DatePicker onChange 的 dateString 收成单值 */
export function pickerString(s: string | string[] | null | undefined) {
  if (s == null) return ''
  return typeof s === 'string' ? s : s[0] || ''
}
