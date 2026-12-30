import i18n, { getLocale, numberLocaleOf } from '@/i18n'
function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function toDate(v: string | number | null | undefined) {
  if (v == null || v === '') return null
  const d = new Date(typeof v === 'number' || /^\d+$/.test(String(v)) ? Number(v) : v)
  return Number.isNaN(d.getTime()) ? null : d
}

/** 用户/账本详情：本机本地化时间 */
export function fmtLocale(v: string | number | null | undefined) {
  const d = toDate(v)
  return d ? d.toLocaleString(numberLocaleOf(getLocale())) : v ? String(v) : i18n.t('admin:unknown')
}

/** 审计/安全：紧凑固定格式，避免撑爆列宽 */
export function fmtCompact(v: string | number | null | undefined) {
  const d = toDate(v)
  if (!d) return v == null || v === '' ? '—' : String(v)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}
