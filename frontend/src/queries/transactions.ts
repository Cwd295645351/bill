import { useMutation, useQuery } from '@tanstack/react-query'
import * as api from '@/api/transaction'
import i18n from '@/i18n'
import { queryClient } from './client'

export function useTransactionList(billId: string, payload: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: ['transactions', billId, payload],
    enabled: Boolean(billId) && enabled,
    queryFn: async () => {
      const res = await api.getRecordList({ billId, ...payload })
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:queries.loadTransactionsFailed'))
      return res.data
    },
  })
}

function invalidate(billId: string) {
  void queryClient.invalidateQueries({ queryKey: ['transactions', billId] })
}

export function useAddTransaction(billId: string) {
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => api.addTransaction({ billId, ...data }),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate(billId)
    },
  })
}

export function useEditTransaction(billId: string) {
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => api.editTransaction({ billId, ...data }),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate(billId)
    },
  })
}

export function useDeleteTransaction(billId: string) {
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => api.deleteTransaction({ billId, ...data }),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate(billId)
    },
  })
}

export function useBatchAddTransaction(billId: string) {
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => api.batchAddTransaction({ billId, ...data }),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate(billId)
    },
  })
}
