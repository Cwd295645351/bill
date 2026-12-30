import i18n, { getLocale } from '@/i18n'
import { displayCatalogName } from '@/i18n/preset-catalog'

/** 年度回顾：同比着色与洞察短标签 */

export type ChangeSide = 'expense' | 'income'

export type YoyItem = { delta: number | null; ratio: number | null }

export type InsightSample = { date: string; typeName: string; money: number }

export type InsightSegment = { text: string; trend?: 'up' | 'down'; side?: ChangeSide }

export type AnnualInsight = {
  code: string
  level?: 'warn' | 'good'
  name?: string
  nameEn?: string | null
  text: string
  segments?: InsightSegment[]
  evidence: Record<string, number | string | boolean | InsightSample[]>
}

export function changeTone(delta: number | null | undefined, side: ChangeSide): string {
  if (delta === null || delta === undefined || delta === 0) return ''
  const up = delta > 0
  if (side === 'expense') return up ? 'tone-expense' : 'tone-income'
  return up ? 'tone-income' : 'tone-expense'
}

/** 百分数带正负号，0 写成 0.00% */
export function signedPercent(value: number): string {
  const fixed = Number(value.toFixed(2))
  if (fixed === 0) return '0.00%'
  return `${fixed > 0 ? '+' : ''}${fixed.toFixed(2)}%`
}

/** 总量同比。差额为空表示上年不可比 */
export function yoyText(item?: YoyItem) {
  if (!item || item.delta === null || item.delta === undefined) return i18n.t('annual:helpers.noPriorYear')
  const sign = item.delta > 0 ? '+' : ''
  const deltaStr = `${sign}${Number(item.delta).toFixed(2)}`
  if (item.ratio === null || item.ratio === undefined) {
    return i18n.t('annual:helpers.vsPriorYear', { delta: deltaStr })
  }
  const ratioSign = item.ratio > 0 ? '+' : ''
  const ratioStr = `${ratioSign}${(Number(item.ratio) * 100).toFixed(2)}`
  return i18n.t('annual:helpers.vsPriorYearWithRatio', { delta: deltaStr, ratio: ratioStr })
}

export function categoryYoyText(item?: YoyItem): string {
  if (!item || item.delta === null || item.delta === undefined) return i18n.t('annual:helpers.noPriorYear')
  if (item.ratio !== null && item.ratio !== undefined) return signedPercent(item.ratio * 100)
  const delta = Number(Number(item.delta).toFixed(2))
  if (delta === 0) return '0.00'
  return `${delta > 0 ? '+' : ''}${delta.toFixed(2)}`
}

export function shareChangeText(value: number | null | undefined) {
  if (value === null || value === undefined) return i18n.t('annual:helpers.noPriorYear')
  return signedPercent(value)
}

export function segmentTone(segment: InsightSegment): string {
  if (!segment.trend || !segment.side) return ''
  return changeTone(segment.trend === 'up' ? 1 : -1, segment.side)
}

export function insightSegments(item: AnnualInsight): InsightSegment[] {
  return item.segments && item.segments.length ? item.segments : [{ text: item.text }]
}

const METRIC_CODES = ['consumption_yoy', 'share_shift', 'category_yoy', 'same_month_yoy'] as const

function evidenceNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function insightName(item: AnnualInsight) {
  const locale = getLocale()
  let name = ''
  if (item.name || item.nameEn) {
    name = displayCatalogName({ name: item.name, nameEn: item.nameEn }, locale)
  } else if (typeof item.evidence?.typeName === 'string' && item.evidence.typeName.trim()) {
    name = item.evidence.typeName.trim()
  } else {
    name = item.text.match(/「([^」]*)」/)?.[1]?.trim() || item.text.match(/"([^"]*)"/)?.[1]?.trim() || i18n.t('annual:helpers.uncategorized')
  }
  const isInvest =
    item.evidence?.invest === true ||
    item.text.includes('（投资，不计入日常消费）') ||
    /\(investment/i.test(item.text)
  return isInvest ? `${name}${i18n.t('annual:helpers.investSuffix')}` : name
}

function insightBrief(item: AnnualInsight) {
  const ratio = evidenceNumber(item.evidence.ratio)
  const shareDelta = evidenceNumber(item.evidence.shareDelta)
  const delta = evidenceNumber(item.evidence.delta)
  const change = ratio === null ? '' : signedPercent(ratio * 100)
  if (item.code === 'consumption_yoy') return { label: i18n.t('annual:totalConsumption'), change, delta }
  if (item.code === 'share_shift') return { label: insightName(item), change: shareDelta === null ? '' : signedPercent(shareDelta), delta: shareDelta }
  if (item.code === 'same_month_yoy') {
    const month = evidenceNumber(item.evidence.monthNumber)
    return {
      label: month === null ? i18n.t('annual:helpers.someMonth') : i18n.t('annual:monthAxis', { month }),
      change,
      delta,
    }
  }
  return { label: insightName(item), change, delta }
}

export function splitInsights(insights: AnnualInsight[]) {
  const warning = insights.filter((item) => item.level !== 'good')
  const improvement = insights.filter((item) => item.level === 'good')
  const prose = (items: AnnualInsight[]) => items.filter((item) => !METRIC_CODES.includes(item.code as (typeof METRIC_CODES)[number]))
  const groups = (items: AnnualInsight[], improved: boolean) =>
    METRIC_CODES.map((code) => ({
      code,
      title: i18n.t(`annual:helpers.groups.${code}_${improved ? 'good' : 'warn'}`),
      chips: items.filter((item) => item.code === code).map((item, index) => ({ key: `${code}-${index}`, text: item.text, ...insightBrief(item) })),
    })).filter((group) => group.chips.length > 0)
  return {
    warning,
    improvement,
    warningProse: prose(warning),
    improvementProse: prose(improvement),
    warningGroups: groups(warning, false),
    improvementGroups: groups(improvement, true),
  }
}

export function browserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    return ''
  }
}
