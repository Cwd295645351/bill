/** 手机资产页共用的金额、日期和分组展示。 */

import type { AssetGroup, AssetRow, AssetStats } from '@/api/asset'
import { toneOf, type Tone } from './asset-tone'
import i18n, { getCurrentLocale } from '@/i18n'

/** 分组排序使用稳定类型标识，不依赖中文 typeName */
export const TYPE_ORDER = ['living', 'steady', 'longterm', 'receivable', 'debt'] as const

export function getAssetTypes() {
  return [
    { value: 'living', label: i18n.t('asset:types.living') },
    { value: 'steady', label: i18n.t('asset:types.steady') },
    { value: 'longterm', label: i18n.t('asset:types.longterm') },
    { value: 'receivable', label: i18n.t('asset:types.receivable') },
    { value: 'debt', label: i18n.t('asset:types.debt') },
  ]
}

export function getFourTypes() {
  return [
    { value: 'living', label: i18n.t('asset:fourTypes.living') },
    { value: 'steady', label: i18n.t('asset:fourTypes.steady') },
    { value: 'longterm', label: i18n.t('asset:fourTypes.longterm') },
    { value: 'insurance', label: i18n.t('asset:fourTypes.insurance') },
  ]
}

export function getCurrencies() {
  return [
    { value: 'CNY', label: i18n.t('asset:currencies.CNY') },
    { value: 'HKD', label: i18n.t('asset:currencies.HKD') },
    { value: 'USD', label: i18n.t('asset:currencies.USD') },
  ]
}

export function assetTypeLabel(type?: string, fallback?: string): string {
  if (!type) return fallback || ''
  return i18n.t(`asset:types.${type}`, { defaultValue: fallback || type })
}

export function labelOf(list: { value: string; label: string }[], value?: string) {
  return list.find((item) => item.value === value)?.label || value || ''
}

export function moneyText(value: number | null | undefined, hidden = false) {
  if (hidden) return '****'
  if (value == null || Number.isNaN(Number(value))) return '—'
  return Number(value).toLocaleString(getCurrentLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function deltaText(value: number | null | undefined, hidden = false) {
  if (hidden) return '****'
  if (value == null) return '—'
  if (Math.abs(Number(value)) < 0.005) return i18n.t('asset:noChange')
  const sign = Number(value) > 0 ? '+' : ''
  return sign + moneyText(value, false)
}

export function toneName(value: number | null | undefined, debt = false): Tone {
  return toneOf(value, debt)
}

export function rawNote(currency?: string, rawAmount?: number | null, hidden = false) {
  if (!currency || currency === 'CNY' || rawAmount == null) return ''
  const name = i18n.t(`asset:currencies.${currency}`, { defaultValue: currency })
  return `${name} ${moneyText(rawAmount, hidden)}`
}

export function todayText() {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function monthText(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** 把 YYYY-MM-DD 转成当天零点的毫秒时间戳，供盘点接口使用。 */
export function dayStamp(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1).getTime()
}

export function stampDay(value?: number) {
  if (!value) return ''
  const date = new Date(value)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function orderedGroups(stats: AssetStats | null) {
  const all = [...(stats?.assetGroups || []), ...(stats?.debtGroups || [])]
  return TYPE_ORDER.map((type) => all.find((item) => item.type === type)).filter(
    (item): item is AssetGroup => !!item && item.assets.length > 0,
  )
}

export interface MemberBlock {
  name: string
  amount: number
  change: number
  rows: AssetRow[]
}

/** 组内先按成员小计，再列出每一笔。变化相加，空变化按 0。 */
export function memberBlocks(rows: AssetRow[]): MemberBlock[] {
  const blocks: MemberBlock[] = []
  rows.forEach((row) => {
    const name = row.memberName || row.member?.name || i18n.t('common:unnamed')
    let block = blocks.find((item) => item.name === name)
    if (!block) {
      block = { name, amount: 0, change: 0, rows: [] }
      blocks.push(block)
    }
    block.amount += Number(row.latestAmount) || 0
    block.change += Number(row.change) || 0
    block.rows.push(row)
  })
  return blocks
}

export function fixedAmount(stats: AssetStats | null) {
  const groups = [...(stats?.assetGroups || []), ...(stats?.debtGroups || [])]
  return groups.find((item) => item.type === 'steady')?.amount || 0
}

export const ASSET_COLORS: Record<string, string> = {
  living: '#1f6f5b',
  steady: '#8a6a3b',
  longterm: '#c4893a',
  receivable: '#4d6b62',
  debt: '#c2413a',
  insurance: '#6b7280',
  流动资金: '#1f6f5b',
  固定资产: '#8a6a3b',
  投资理财: '#c4893a',
  应收款: '#4d6b62',
  负债: '#c2413a',
  活钱: '#1f6f5b',
  稳健: '#3d8b74',
  长期: '#c4893a',
  保险: '#6b7280',
  总资产: '#3d8b74',
  总净资产: '#1f7a4d',
  总负债: '#c2413a',
}

const SYMBOLS: Record<string, string> = { CNY: '¥', HKD: 'HK$', USD: 'US$' }

function formatCompactEn(abs: number) {
  if (abs >= 1_000_000) return (abs / 1_000_000).toFixed(2).replace(/\.00$/, '') + 'M'
  if (abs >= 1_000) return (abs / 1_000).toFixed(1).replace(/\.0$/, '') + 'k'
  return moneyText(abs, false)
}

export function shortText(value: number | null | undefined, hidden = false) {
  if (hidden) return '****'
  const abs = Math.abs(Number(value) || 0)
  if (getCurrentLocale() === 'en-US') {
    return abs < 10000 ? moneyText(abs, false) : formatCompactEn(abs)
  }
  if (abs < 10000) return moneyText(abs, false)
  const wan = Math.round(abs / 100) / 100
  return (Math.abs(wan - Math.round(wan)) < 0.001 ? String(Math.round(wan)) : wan.toFixed(2)) + '万'
}

export function signedText(value: number | null | undefined, hidden = false) {
  if (hidden) return '****'
  if (value == null || Number.isNaN(Number(value))) return '—'
  return moneyText(value, false)
}

export function shortAmount(value: number | null | undefined, hidden = false) {
  if (hidden) return '****'
  if (value == null || Number.isNaN(Number(value))) return '—'
  const amount = Math.round(Number(value) * 100) / 100
  const abs = Math.abs(amount)
  if (getCurrentLocale() === 'en-US') {
    if (abs < 1000) return moneyText(amount, false)
    return `${amount < 0 ? '-' : ''}${formatCompactEn(abs)}`
  }
  if (abs <= 100) return moneyText(amount, false)
  const wan = Math.round((abs / 10000) * 100) / 100
  const text = Math.abs(wan - Math.round(wan)) < 0.001 ? String(Math.round(wan)) : wan.toFixed(2)
  return `${amount < 0 ? '-' : ''}${text}万`
}

export function changeShort(value: number | null | undefined, hidden = false) {
  if (hidden) return '****'
  if (value == null || Number.isNaN(Number(value))) return '—'
  if (Math.abs(Number(value)) < 0.005) return i18n.t('asset:noChange')
  const text = shortAmount(Math.abs(Number(value)), false)
  return Number(value) > 0 ? `+${text}` : `-${text}`
}

export function percentText(part: number, total: number) {
  return (!total ? '0.0' : ((part / total) * 100).toFixed(1)) + '%'
}

export function dayLabel(day: string) {
  if (!day) return i18n.t('asset:prevCheckin')
  const [year, month, date] = day.split('-').map(Number)
  const thisYear = new Date().getFullYear()
  if (getCurrentLocale() === 'en-US') {
    const mm = String(month).padStart(2, '0')
    const dd = String(date).padStart(2, '0')
    return year === thisYear ? `${mm}/${dd}` : `${year}-${mm}-${dd}`
  }
  return year === thisYear ? `${month}月${date}日` : `${year}年${month}月${date}日`
}

export function currencySymbol(currency?: string) {
  return SYMBOLS[currency || 'CNY'] || ''
}

export function changeClass(value: number | null | undefined, debt = false) {
  const tone = toneOf(value, debt)
  if (tone === 'up') return 'income'
  if (tone === 'down') return 'cost'
  return ''
}
