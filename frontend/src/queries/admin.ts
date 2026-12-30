import i18n from '@/i18n'
import { useQuery } from '@tanstack/react-query'
import * as api from '@/api/admin'

export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: async () => {
      const res = await api.getAdminOverview()
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('admin:noPermission'))
      return res.data
    },
  })
}
