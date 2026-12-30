import { useMutation, useQuery } from '@tanstack/react-query'
import { getBillDetail } from '@/api/bill'
import * as api from '@/api/billtype'
import i18n from '@/i18n'
import { queryClient } from './client'

const SYSTEM_COST = 1020
const SYSTEM_INCOME = 2008

export function isSystemCostType(code: number) {
  return Number(code) < SYSTEM_COST
}

export function isSystemIncomeType(code: number) {
  return Number(code) < SYSTEM_INCOME
}

export function useBillTypes(billId: string) {
  return useQuery({
    queryKey: ['billtype', billId],
    enabled: Boolean(billId),
    queryFn: async () => {
      const res = await getBillDetail(billId)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:queries.loadTypesFailed'))
      return res.data as Record<string, unknown>
    },
  })
}

function invalidate(billId: string) {
  void queryClient.invalidateQueries({ queryKey: ['billtype', billId] })
  void queryClient.invalidateQueries({ queryKey: ['bills', billId] })
}

export function useBilltypeMutations(billId: string) {
  const wrap = <T,>(fn: (v: T) => Promise<{ retCode: number; message: string }>) =>
    useMutation({
      mutationFn: fn,
      onSuccess: (res) => {
        if (res.retCode === 0) invalidate(billId)
      },
    })

  return {
    createCost: wrap(api.createCostType),
    editCost: wrap(api.editCostType),
    deleteCost: wrap(api.deleteCostType),
    toggleCost: wrap(api.toggleCostTypeShow),
    createIncome: wrap(api.createIncomeType),
    editIncome: wrap(api.editIncomeType),
    deleteIncome: wrap(api.deleteIncomeType),
    toggleIncome: wrap(api.toggleIncomeTypeShow),
    createRule: wrap(api.createOverviewRule),
    editRule: wrap(api.editOverviewRule),
    toggleRule: wrap(api.toggleOverviewRule),
    deleteRule: wrap(api.deleteOverviewRule),
    saveYearly: wrap(api.saveOverviewRuleYearly),
    deleteYearly: wrap(api.deleteOverviewRuleYearly),
  }
}

export function useOverviewYearly(billId: string, ruleId: string) {
  return useQuery({
    queryKey: ['billtype', billId, 'yearly', ruleId],
    enabled: Boolean(billId && ruleId),
    queryFn: async () => {
      const res = await api.getOverviewRuleYearlyList({ billId, ruleId })
      if (res.retCode !== 0) throw new Error(res.message)
      return res.data
    },
  })
}
