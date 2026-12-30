import i18n from '@/i18n'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { budgetAdd, budgetDelete, budgetEdit, getBudgetList, type YearBudget } from '@/api/budget'

export const budgetKeys = {
  all: ['budget'] as const,
  year: (billId: string, year: number) => [...budgetKeys.all, billId, year] as const,
}

export function useBudgetListQuery(billId: string, year: number) {
  return useQuery({
    queryKey: budgetKeys.year(billId, year),
    enabled: !!billId && !!year,
    queryFn: async (): Promise<YearBudget> => {
      const res = await getBudgetList(billId, year)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadBudget'))
      return res.data || { totalBudget: 0, currCost: 0, details: [] }
    },
  })
}

function invalidate(qc: ReturnType<typeof useQueryClient>, billId: string, year: number) {
  void qc.invalidateQueries({ queryKey: budgetKeys.year(billId, year) })
  void qc.invalidateQueries({ queryKey: ['transactions'] })
}

export function useBudgetAddMutation(billId: string, year: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { billId: string; date: number; costTypeId: string; money: number }) =>
      budgetAdd(data),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate(qc, billId, year)
    },
  })
}

export function useBudgetEditMutation(billId: string, year: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { id: string; billId: string; date: number; money: number }) => budgetEdit(data),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate(qc, billId, year)
    },
  })
}

export function useBudgetDeleteMutation(billId: string, year: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (params: { id: string; billId: string; date: number }) => budgetDelete(params),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate(qc, billId, year)
    },
  })
}
