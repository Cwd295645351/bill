import { useMutation, useQuery } from '@tanstack/react-query'
import * as api from '@/api/annual'

export function useAnnualReport(billId: string, year: number) {
  return useQuery({
    queryKey: ['annual', billId, year],
    enabled: Boolean(billId && year),
    queryFn: async () => {
      const res = await api.getAnnualReport({ billId, year })
      if (res.retCode !== 0) throw new Error(res.message)
      return res.data
    },
  })
}

export function useGenerateNarrative(billId: string) {
  return useMutation({
    mutationFn: (year: number) => api.generateAnnualNarrative({ billId, year }),
  })
}
