import i18n from '@/i18n'
import { useQuery } from '@tanstack/react-query'
import { getCategoryRecords, getMobileOverview } from '@/api/overview'

export const overviewKeys = {
  all: ['overview'] as const,
  mobile: (billId: string, begin: string, end: string, cumulative?: boolean) =>
    [...overviewKeys.all, 'mobile', billId, begin, end, !!cumulative] as const,
  records: (params: Record<string, string | undefined>) =>
    [...overviewKeys.all, 'records', params] as const,
}

export function useMobileOverviewQuery(
  billId: string,
  beginDate: string,
  endDate: string,
  cumulativeIncome?: boolean,
) {
  return useQuery({
    queryKey: overviewKeys.mobile(billId, beginDate, endDate, cumulativeIncome),
    enabled: !!billId && !!beginDate && !!endDate,
    queryFn: async () => {
      const res = await getMobileOverview(billId, beginDate, endDate, cumulativeIncome)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadOverview'))
      return res.data
    },
  })
}

export function useCategoryRecordsQuery(
  params: {
    billId: string
    beginDate: string
    endDate: string
    costTypeId: string
    memberId?: string
  } | null,
) {
  return useQuery({
    queryKey: overviewKeys.records(params || {}),
    enabled: !!params?.billId && !!params?.costTypeId,
    queryFn: async () => {
      const res = await getCategoryRecords(params as NonNullable<typeof params>)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadRecords'))
      return res.data
    },
  })
}
