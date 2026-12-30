import { useMutation, useQuery } from '@tanstack/react-query'
import * as api from '@/api/bill'
import i18n from '@/i18n'
import { queryClient } from './client'

export function useBillList() {
  return useQuery({
    queryKey: ['bills'],
    queryFn: async () => {
      const res = await api.getBillList()
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:queries.loadBillsFailed'))
      return res.data
    },
  })
}

export function useBillDetail(id: string) {
  return useQuery({
    queryKey: ['bills', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const res = await api.getBillDetail(id)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:queries.loadBillsFailed'))
      return res.data
    },
  })
}

function invalidateBills(id?: string) {
  void queryClient.invalidateQueries({ queryKey: ['bills'] })
  if (id) void queryClient.invalidateQueries({ queryKey: ['bills', id] })
}

export function useCreateBill() {
  return useMutation({
    mutationFn: (name: string) => api.createBill({ name }),
    onSuccess: () => invalidateBills(),
  })
}

export function useEditBill() {
  return useMutation({
    mutationFn: (data: { id: string; name: string }) => api.editBill(data),
    onSuccess: (_r, v) => invalidateBills(v.id),
  })
}

export function useDeleteBill() {
  return useMutation({
    mutationFn: (id: string) => api.deleteBill({ id }),
    onSuccess: (_r, id) => invalidateBills(id),
  })
}

export function useQuitBill() {
  return useMutation({
    mutationFn: (data: { id: string; userId?: string }) => api.quitBill(data),
    onSuccess: (_r, v) => invalidateBills(v.id),
  })
}

export function useShareBill() {
  return useMutation({
    mutationFn: (id: string) => api.shareBill({ id }),
  })
}
