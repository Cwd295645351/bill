import i18n, { getLocale, numberLocaleOf } from '@/i18n'

/** 资产类型。存储值保持英文，展示按当前语言 */
export const ASSET_TYPE_VALUES = ['living', 'steady', 'longterm', 'receivable', 'debt'] as const

const CN_TYPE_TO_KEY: Record<string, string> = {
  流动资金: 'living',
  固定资产: 'steady',
  投资理财: 'longterm',
  应收款: 'receivable',
  负债: 'debt',
  净资产: 'net',
  总资产: 'total',
  总净资产: 'totalNet',
  总负债: 'totalDebt',
  liquid: 'living',
  invest: 'longterm',
  fixed: 'steady',
  liability: 'debt',
}

export const assetTypeLabel = (value?: string) => {
  if (!value) return ''
  const key = CN_TYPE_TO_KEY[value] || value
  const translated = i18n.t(`asset:types.${key}`, { defaultValue: '' })
  return translated || value
}

export const typeLabel = (value: string) => assetTypeLabel(value)

export const getAssetTypes = () =>
  ASSET_TYPE_VALUES.map((value) => ({ value, label: i18n.t(`asset:types.${value}`) }))

export const FOUR_MONEY_VALUES = ['living', 'steady', 'longterm', 'insurance'] as const

export const getFourMoneyTypes = () =>
  FOUR_MONEY_VALUES.map((value) => ({ value, label: i18n.t(`asset:four.${value}`) }))

export const CURRENCY_VALUES = ['CNY', 'HKD', 'USD'] as const

export const getCurrencies = () =>
  CURRENCY_VALUES.map((value) => ({ value, label: i18n.t(`asset:currencies.${value}`) }))

export const CHANNEL_VALUES = [
  '微信',
  '支付宝',
  '平安银行',
  '中国银行',
  '招商银行',
  '建设银行',
  '中信银行',
  '交通银行',
  '微众银行',
  '广发银行',
  '兴业银行',
  '且慢',
  '众安',
  '股票',
  '固定资产',
  '公积金',
  '未知',
] as const

export const getChannelTypes = () =>
  CHANNEL_VALUES.map((value) => ({
    value,
    label: i18n.t(`asset:channels.${value}`, { defaultValue: value }),
  }))

export const TURNAROUND_VALUES = ['T+0', 'T+1', '长期', '不可提现'] as const

export const getTurnaroundTypes = () =>
  TURNAROUND_VALUES.map((value) => ({
    value,
    label: i18n.t(`asset:turnaround.${value}`, { defaultValue: value }),
  }))

export const CHANNEL_TYPES = CHANNEL_VALUES.map((value) => ({ value, label: value }))
export const TURNAROUND_TYPES = TURNAROUND_VALUES.map((value) => ({ value, label: value }))

export const currencyLabel = (value?: string) =>
  i18n.t(`asset:currencies.${value || 'CNY'}`, { defaultValue: value || i18n.t('asset:currencies.CNY') })

export const fourLabel = (value?: string) =>
  value ? i18n.t(`asset:four.${value}`, { defaultValue: value }) : ''

export const channelLabel = (value?: string) =>
  value ? i18n.t(`asset:channels.${value}`, { defaultValue: value }) : i18n.t('asset:channels.未知')

export const turnaroundLabel = (value?: string) =>
  value ? i18n.t(`asset:turnaround.${value}`, { defaultValue: value }) : 'T+0'

/** 金额先收到分，避免浮点相加后出现一长串小数 */
export const roundMoney = (value: number | null | undefined) => {
  if (value == null || Number.isNaN(Number(value))) return null
  return Math.round(Number(value) * 100) / 100
}

export const fen = (value: unknown) => Math.round((Number(value) || 0) * 100) / 100
export const halfFen = (value: unknown) => Math.abs(Number(value) || 0) < 0.005

export const formatMoney = (value: number | null | undefined) => {
  const amount = roundMoney(value)
  if (amount == null) return '—'
  return amount.toLocaleString(numberLocaleOf(getLocale()), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export const shortAmount = (value: number | null | undefined) => {
  const amount = roundMoney(value)
  if (amount == null) return '—'
  const abs = Math.abs(amount)
  if (getLocale() === 'en-US') {
    if (abs >= 1_000_000) return `${amount < 0 ? '-' : ''}${(abs / 1_000_000).toFixed(2)}M`
    if (abs >= 10_000) return `${amount < 0 ? '-' : ''}${(abs / 1_000).toFixed(1)}k`
    return formatMoney(amount)
  }
  if (abs <= 100) return formatMoney(amount)
  const wan = Math.round((abs / 10000) * 100) / 100
  return `${amount < 0 ? '-' : ''}${wan.toFixed(2)}万`
}

export const rawNote = (currency?: string, rawAmount?: number | null) => {
  if (!currency || currency === 'CNY' || rawAmount == null) return ''
  return `${currencyLabel(currency)} ${formatMoney(rawAmount)}`
}

export const originText = (amount: number | null | undefined, currency?: string) => {
  if (!currency || currency === 'CNY') return '—'
  return `${currencyLabel(currency)} ${formatMoney(amount)}`
}

export const percentText = (value: unknown) => {
  const num = Number(value)
  if (!Number.isFinite(num)) return '0.0%'
  return `${(num * 100).toFixed(1)}%`
}

export const changeClass = (value: number | null | undefined) => {
  if (value == null || value === 0) return 'flat'
  return value > 0 ? 'up' : 'down'
}

export const changeText = (value: number | null | undefined) => {
  if (value == null) return '—'
  const sign = value > 0 ? '+' : ''
  return sign + formatMoney(value)
}

export const compactDelta = (value: number | null | undefined) => {
  if (value == null) return '—'
  if (Math.abs(value) < 0.005) return i18n.t('asset:noChange')
  const text = Math.abs(value).toLocaleString(numberLocaleOf(getLocale()), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${value > 0 ? '+' : '-'}${text}`
}
