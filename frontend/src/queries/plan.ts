import { useMutation, useQuery } from '@tanstack/react-query'
import * as api from '@/api/plan'
import { queryClient } from './client'

export function usePlanList(billId: string) {
  return useQuery({
    queryKey: ['plan', billId],
    enabled: Boolean(billId),
    queryFn: async () => {
      const res = await api.getPlanList({ billId })
      if (res.retCode !== 0) throw new Error(res.message)
      return res.data
    },
  })
}

function invalidate(billId: string) {
  void queryClient.invalidateQueries({ queryKey: ['plan', billId] })
}

export function usePlanMutations(billId: string) {
  return {
    add: useMutation({
      mutationFn: (data: Record<string, unknown>) => api.planAdd({ billId, ...data }),
      onSuccess: (r) => { if (r.retCode === 0) invalidate(billId) },
    }),
    edit: useMutation({
      mutationFn: (data: Record<string, unknown>) => api.planEdit({ billId, ...data }),
      onSuccess: (r) => { if (r.retCode === 0) invalidate(billId) },
    }),
    remove: useMutation({
      mutationFn: (data: Record<string, unknown>) => api.planDelete(data),
      onSuccess: (r) => { if (r.retCode === 0) invalidate(billId) },
    }),
  }
}
