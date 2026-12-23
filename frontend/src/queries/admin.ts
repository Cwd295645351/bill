import { useQuery } from '@tanstack/react-query'
import * as api from '@/api/admin'

export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: async () => {
      const res = await api.getAdminOverview()
      if (res.retCode !== 0) throw new Error(res.message || '非管理员没有权限')
      return res.data
    },
  })
}
