import { useMutation, useQuery } from '@tanstack/react-query'
import * as api from '@/api/budget'
import { queryClient } from './client'

export function useBudgetList(billId: string, year: number) {
  return useQuery({
    queryKey: ['budget', billId, year],
    enabled: Boolean(billId),
    queryFn: async () => {
      const res = await api.getBudgetList({ billId, date: year })
      if (res.retCode !== 0) throw new Error(res.message)
      return res.data
    },
  })
}

function invalidate(billId: string) {
  void queryClient.invalidateQueries({ queryKey: ['budget', billId] })
}

export function useBudgetMutations(billId: string) {
  return {
    add: useMutation({
      mutationFn: (data: Record<string, unknown>) => api.budgetAdd({ billId, ...data }),
      onSuccess: (r) => { if (r.retCode === 0) invalidate(billId) },
    }),
    edit: useMutation({
      mutationFn: (data: Record<string, unknown>) => api.budgetEdit({ billId, ...data }),
      onSuccess: (r) => { if (r.retCode === 0) invalidate(billId) },
    }),
    remove: useMutation({
      mutationFn: (data: Record<string, unknown>) => api.budgetDelete(data),
      onSuccess: (r) => { if (r.retCode === 0) invalidate(billId) },
    }),
  }
}
