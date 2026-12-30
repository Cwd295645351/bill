import { useQuery } from '@tanstack/react-query'
import * as api from '@/api/overview'
import i18n from '@/i18n'

export function useOverview(billId: string, params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: ['overview', billId, params],
    enabled: Boolean(billId) && enabled,
    queryFn: async () => {
      const res = await api.getBalance(params)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:queries.loadOverviewFailed'))
      return res.data
    },
  })
}

export function useFiveYear(billId: string) {
  return useQuery({
    queryKey: ['overview', billId, 'fiveYear'],
    enabled: Boolean(billId),
    queryFn: async () => {
      const res = await api.getFiveYearCost({ billId })
      if (res.retCode !== 0) throw new Error(res.message)
      return res.data
    },
  })
}
