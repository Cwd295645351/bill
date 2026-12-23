/** 年度回顾：同比着色与洞察短标签 */

export type ChangeSide = 'expense' | 'income'

export type YoyItem = { delta: number | null; ratio: number | null }

export type InsightSample = { date: string; typeName: string; money: number }

export type InsightSegment = { text: string; trend?: 'up' | 'down'; side?: ChangeSide }

export type AnnualInsight = {
  code: string
  level?: 'warn' | 'good'
  text: string
  segments?: InsightSegment[]
  evidence: Record<string, number | string | InsightSample[]>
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
  if (!item || item.delta === null || item.delta === undefined) return '上年不可比'
  const sign = item.delta > 0 ? '+' : ''
  const delta = `较上年 ${sign}${Number(item.delta).toFixed(2)}`
  if (item.ratio === null || item.ratio === undefined) return delta
  const ratioSign = item.ratio > 0 ? '+' : ''
  return `${delta}（${ratioSign}${(Number(item.ratio) * 100).toFixed(2)}%）`
}

export function categoryYoyText(item?: YoyItem): string {
  if (!item || item.delta === null || item.delta === undefined) return '上年不可比'
  if (item.ratio !== null && item.ratio !== undefined) return signedPercent(item.ratio * 100)
  const delta = Number(Number(item.delta).toFixed(2))
  if (delta === 0) return '0.00'
  return `${delta > 0 ? '+' : ''}${delta.toFixed(2)}`
}

export function shareChangeText(value: number | null | undefined) {
  if (value === null || value === undefined) return '上年不可比'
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

const METRIC_GROUPS = [
  { code: 'consumption_yoy', warn: '总消费比上年增加了', good: '总消费比上年减少了' },
  { code: 'share_shift', warn: '这些分类占今年总支出的比例，比上年高了', good: '这些分类占今年总支出的比例，比上年低了' },
  { code: 'category_yoy', warn: '这些分类比上年花得更多', good: '这些分类比上年花得更少' },
  { code: 'same_month_yoy', warn: '这些月比去年同月花得更多', good: '这些月比去年同月花得更少' },
] as const

function evidenceNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function insightName(text: string) {
  const name = text.match(/「([^」]*)」/)?.[1]?.trim() || '未分类'
  return text.includes('（投资，不计入日常消费）') ? `${name}（投资）` : name
}

function insightBrief(item: AnnualInsight) {
  const ratio = evidenceNumber(item.evidence.ratio)
  const shareDelta = evidenceNumber(item.evidence.shareDelta)
  const delta = evidenceNumber(item.evidence.delta)
  const change = ratio === null ? '' : signedPercent(ratio * 100)
  if (item.code === 'consumption_yoy') return { label: '总消费', change, delta }
  if (item.code === 'share_shift') return { label: insightName(item.text), change: shareDelta === null ? '' : signedPercent(shareDelta), delta: shareDelta }
  if (item.code === 'same_month_yoy') {
    const month = evidenceNumber(item.evidence.monthNumber)
    return { label: month === null ? '某月' : `${month} 月`, change, delta }
  }
  return { label: insightName(item.text), change, delta }
}

export function splitInsights(insights: AnnualInsight[]) {
  const warning = insights.filter((item) => item.level !== 'good')
  const improvement = insights.filter((item) => item.level === 'good')
  const prose = (items: AnnualInsight[]) => items.filter((item) => !METRIC_CODES.includes(item.code as (typeof METRIC_CODES)[number]))
  const groups = (items: AnnualInsight[], improved: boolean) =>
    METRIC_GROUPS.map((group) => ({
      code: group.code,
      title: improved ? group.good : group.warn,
      chips: items.filter((item) => item.code === group.code).map((item, index) => ({ key: `${group.code}-${index}`, text: item.text, ...insightBrief(item) })),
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
