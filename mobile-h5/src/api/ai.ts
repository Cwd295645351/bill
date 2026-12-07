import { request } from './http'

/** 一句话解析得到的一条草稿 */
export interface ParseDraftItem {
  type: 1 | 2
  costTypeId: string
  costTypeName: string
  incomesTypeId: string
  incomesTypeName: string
  money: number
  date: string
  remark: string
}

/** 读取浏览器 IANA 时区 */
export function readClientTimeZone() {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    return typeof timeZone === 'string' && timeZone ? timeZone : undefined
  } catch {
    return undefined
  }
}

/** 一句话解析。不调用电脑批量解析 */
export function parseOne(data: { billId: string; text: string; timezone?: string }) {
  return request<{ items: ParseDraftItem[] }>({
    url: '/ai/parse-one',
    method: 'POST',
    data,
    silent: true,
  })
}
