import i18n from '@/i18n'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addTransaction,
  deleteTransaction,
  editTransaction,
  getBalance,
  getBudget,
  getMonthCost,
  getRecordList,
} from '@/api/transaction'

export const txKeys = {
  all: ['transactions'] as const,
  list: (billId: string, extra?: Record<string, unknown>) =>
    [...txKeys.all, 'list', billId, extra || {}] as const,
  month: (billId: string) => [...txKeys.all, 'month', billId] as const,
  balance: (billId: string, begin: number, end: number) =>
    [...txKeys.all, 'balance', billId, begin, end] as const,
  budget: (billId: string, year: number) => [...txKeys.all, 'budget', billId, year] as const,
}

export function useRecordListQuery(params: Record<string, any> | null) {
  const billId = String(params?.billId || '')
  return useQuery({
    queryKey: txKeys.list(billId, params || {}),
    enabled: !!billId && !!params,
    queryFn: async () => {
      const res = await getRecordList(params as Record<string, any>)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadTransactions'))
      return res.data || { total: 0, datas: [] }
    },
  })
}

export function useMonthCostQuery(billId: string, enabled = true) {
  return useQuery({
    queryKey: txKeys.month(billId),
    enabled: !!billId && enabled,
    queryFn: async () => {
      const res = await getMonthCost(billId)
      return res.retCode === 0 && res.data ? Number(res.data.totalCost || 0) : 0
    },
  })
}

export function useBalanceQuery(billId: string, beginDate: number, endDate: number, enabled = true) {
  return useQuery({
    queryKey: txKeys.balance(billId, beginDate, endDate),
    enabled: !!billId && enabled,
    queryFn: async () => {
      const res = await getBalance(billId, beginDate, endDate)
      return res.retCode === 0 && res.data
        ? res.data
        : { totalCost: 0, totalIncomes: 0, investCost: 0 }
    },
  })
}

export function useYearBudgetQuery(billId: string, year: number, enabled = true) {
  return useQuery({
    queryKey: txKeys.budget(billId, year),
    enabled: !!billId && enabled,
    queryFn: async () => {
      const res = await getBudget(billId, year)
      return res.retCode === 0 && res.data ? res.data : { totalBudget: 0, currCost: 0, details: [] }
    },
  })
}

function invalidateBillTx(qc: ReturnType<typeof useQueryClient>, billId: string) {
  void qc.invalidateQueries({ queryKey: [...txKeys.all] })
  void qc.invalidateQueries({ queryKey: ['bills', 'detail', billId] })
}

export function useAddTransactionMutation(billId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Record<string, any>) => addTransaction(data),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidateBillTx(qc, billId)
    },
  })
}

export function useEditTransactionMutation(billId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Record<string, any>) => editTransaction(data),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidateBillTx(qc, billId)
    },
  })
}

export function useDeleteTransactionMutation(billId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteTransaction(id),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidateBillTx(qc, billId)
    },
  })
}
