import type { InsightSegment, YoyItem } from './type'

/**
 * 变化数字所属的指标侧。
 * expense 为支出侧（总支出、总消费、分类同比与占比变化）：增加用支出色，减少用收入色。
 * income 为收入与结余侧（总收入、总投资、粗算结余、结余率）：增加用收入色，减少用支出色。
 */
export type ChangeSide = 'expense' | 'income'

/**
 * 按变化方向和指标侧返回颜色类名。
 * @param delta 变化量，为空、undefined 或 0 表示无变化或不可比
 * @param side 指标所属的侧
 * @returns 'tone-income'、'tone-expense' 或空字符串（保持默认文字色）
 */
export const changeTone = (delta: number | null | undefined, side: ChangeSide): string => {
  if (delta === null || delta === undefined || delta === 0) return ''
  const up = delta > 0
  if (side === 'expense') return up ? 'tone-expense' : 'tone-income'
  return up ? 'tone-income' : 'tone-expense'
}

/**
 * 把数值写成带正负号和百分号的文字，保留两位小数。
 * @param value 百分数，例如 23.11 表示 23.11%
 * @returns 例如 `+23.11%`、`-5.20%`；等于 0 写 `0.00%`，不会出现 `-0.00%`
 */
export const signedPercent = (value: number): string => {
  const fixed = Number(value.toFixed(2))
  if (fixed === 0) return '0.00%'
  return `${fixed > 0 ? '+' : ''}${fixed.toFixed(2)}%`
}

/**
 * 分类「同比」列的文字。
 * @param item 分类的同比项，差额为空表示上年不可比
 * @returns 比率存在写百分号；只有差额写带正负号的金额差；不可比写「上年不可比」
 */
export const categoryYoyText = (item: YoyItem | undefined): string => {
  if (!item || item.delta === null) return '上年不可比'
  if (item.ratio !== null) return signedPercent(item.ratio * 100)
  const delta = Number(item.delta.toFixed(2))
  if (delta === 0) return '0.00'
  return `${delta > 0 ? '+' : ''}${delta.toFixed(2)}`
}

/**
 * 洞察片段的颜色类名。
 * @param segment 洞察片段，没有 trend 或 side 的片段不着色
 * @returns 颜色类名或空字符串
 */
export const segmentTone = (segment: InsightSegment): string => {
  if (!segment.trend || !segment.side) return ''
  return changeTone(segment.trend === 'up' ? 1 : -1, segment.side)
}
