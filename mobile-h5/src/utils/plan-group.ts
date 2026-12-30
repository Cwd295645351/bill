import type { PlanItem, PlanPriority } from '@/api/plan'
import i18n from '@/i18n'

export type PlanGroups = [PlanItem[], PlanItem[], PlanItem[]]

export function groupPlansByPriority(details: PlanItem[]): PlanGroups {
  const groups: PlanGroups = [[], [], []]
  for (const item of details || []) {
    const p = Number(item.priority) as PlanPriority
    if (p === 1 || p === 2 || p === 3) {
      groups[p - 1].push(item)
    }
  }
  return groups
}

export function getPlanPriorityMeta(): {
  priority: PlanPriority
  label: string
  color: string
}[] {
  return [
    { priority: 1, label: i18n.t('plan:priority.high'), color: '#c2413a' },
    { priority: 2, label: i18n.t('plan:priority.medium'), color: '#c4893a' },
    { priority: 3, label: i18n.t('plan:priority.low'), color: '#1f6f5b' },
  ]
}
