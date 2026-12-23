/** 资产类型。存储值保持英文，页面只显示中文 */
export const ASSET_TYPES = [
  { value: 'living', label: '流动资金' },
  { value: 'steady', label: '固定资产' },
  { value: 'longterm', label: '投资理财' },
  { value: 'receivable', label: '应收款' },
  { value: 'debt', label: '负债' },
]

/** 四笔钱。和资产类型是两套分类 */
export const FOUR_TYPES = [
  { value: 'living', label: '活钱' },
  { value: 'steady', label: '稳健' },
  { value: 'longterm', label: '长期' },
  { value: 'insurance', label: '保险' },
]

export const CURRENCIES = [
  { value: 'CNY', label: '人民币' },
  { value: 'HKD', label: '港币' },
  { value: 'USD', label: '美元' },
]

export const CHANNEL_TYPES = [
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
].map((value) => ({ value, label: value }))

export const TURNAROUND_TYPES = ['T+0', 'T+1', '长期', '不可提现'].map((value) => ({ value, label: value }))

export const currencyLabel = (value?: string) => CURRENCIES.find((item) => item.value === value)?.label || '人民币'
export const typeLabel = (value: string) => ASSET_TYPES.find((item) => item.value === value)?.label || value
export const fourLabel = (value: string) => FOUR_TYPES.find((item) => item.value === value)?.label || value
export const turnaroundLabel = (value?: string) => TURNAROUND_TYPES.find((item) => item.value === value)?.label || 'T+0'
export const channelLabel = (value?: string) => CHANNEL_TYPES.find((item) => item.value === value)?.label || '未知'

/** 金额先收到分，避免浮点相加后出现一长串小数 */
export const roundMoney = (value: number | null | undefined) => {
  if (value == null || Number.isNaN(Number(value))) return null
  return Math.round(Number(value) * 100) / 100
}

/** 金额显示为人民币样式，固定两位小数 */
export const formatMoney = (value: number | null | undefined) => {
  const amount = roundMoney(value)
  if (amount == null) return '—'
  return amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** 缩短金额。绝对值不大于 100 时显示原金额；超过 100 时用「万」。两种都保留两位小数 */
export const shortAmount = (value: number | null | undefined) => {
  const amount = roundMoney(value)
  if (amount == null) return '—'
  const abs = Math.abs(amount)
  if (abs <= 100) return formatMoney(amount)
  const wan = Math.round((abs / 10000) * 100) / 100
  return `${amount < 0 ? '-' : ''}${wan.toFixed(2)}万`
}

/** 外币在人民币旁边标出原币。人民币不显示 */
export const rawNote = (currency?: string, rawAmount?: number | null) => {
  if (!currency || currency === 'CNY' || rawAmount == null) return ''
  const name = currency === 'HKD' ? '港币' : currency === 'USD' ? '美元' : currency
  return `${name} ${formatMoney(rawAmount)}`
}

/** 变化额：上涨绿色，下降红色 */
export const changeClass = (value: number | null | undefined) => {
  if (value == null || value === 0) return 'flat'
  return value > 0 ? 'up' : 'down'
}

export const changeText = (value: number | null | undefined) => {
  if (value == null) return '—'
  const sign = value > 0 ? '+' : ''
  return sign + formatMoney(value)
}

/** 柱顶的变化。不到半分钱视为没有变化，其余固定两位小数 */
export const compactDelta = (value: number | null | undefined) => {
  if (value == null) return '—'
  if (Math.abs(value) < 0.005) return '没有变化'
  const text = Math.abs(value).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${value > 0 ? '+' : '-'}${text}`
}
