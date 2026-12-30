import i18n from '@/i18n'

export interface BudgetTone {
  color: string
  label: string
  /** 进度条宽度 0–100，封顶 100 */
  widthPercent: number
  /** 真实花费/预算比例，可 > 1 */
  rate: number
}

export function budgetTone(cost: number, budget: number): BudgetTone {
  const rate = budget > 0 ? Number(cost) / Number(budget) : 0
  const widthPercent = Math.min(100, Math.round(rate * 100))
  let color = '#9b2c22'
  let labelKey = 'budget:tone.over'
  if (rate < 0.25) {
    color = '#1f7a4d'
    labelKey = 'budget:tone.ample'
  } else if (rate < 0.5) {
    color = '#3d8b74'
    labelKey = 'budget:tone.normal'
  } else if (rate < 0.75) {
    color = '#c4893a'
    labelKey = 'budget:tone.watch'
  } else if (rate < 0.9) {
    color = '#c2413a'
    labelKey = 'budget:tone.nearLimit'
  }
  return { color, label: i18n.t(labelKey), widthPercent, rate }
}
