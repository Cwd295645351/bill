import i18n from '@/i18n'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { assetApi, type AssetPayload } from '@/api/asset'

export const assetKeys = {
  all: ['asset'] as const,
  of: (billId: string) => [...assetKeys.all, billId] as const,
}

function invalidate(qc: ReturnType<typeof useQueryClient>, billId: string) {
  void qc.invalidateQueries({ queryKey: assetKeys.of(billId) })
}

export function useAssetMembersQuery(billId: string) {
  return useQuery({
    queryKey: [...assetKeys.of(billId), 'members'],
    enabled: !!billId,
    queryFn: async () => {
      const res = await assetApi.members(billId)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadMembers'))
      return res.data || []
    },
  })
}

export function useAssetStatsQuery(billId: string, memberId?: string) {
  return useQuery({
    queryKey: [...assetKeys.of(billId), 'stats', memberId || ''],
    enabled: !!billId,
    queryFn: async () => {
      const res = await assetApi.listStats(billId, memberId)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadAssets'))
      return res.data
    },
  })
}

export function useAssetOverviewQuery(billId: string, memberId?: string, asOf?: string) {
  return useQuery({
    queryKey: [...assetKeys.of(billId), 'overview', memberId || '', asOf || ''],
    enabled: !!billId,
    queryFn: async () => {
      const res = await assetApi.overview(billId, memberId, asOf)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadAssetOverview'))
      return res.data
    },
  })
}

export function useAssetRecordsQuery(assetId: string, page: number) {
  return useQuery({
    queryKey: [...assetKeys.all, 'records', assetId, page],
    enabled: !!assetId,
    queryFn: async () => {
      const res = await assetApi.records(assetId, page)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadCheckins'))
      return res.data
    },
  })
}

export function useExchangeRateQuery(billId: string) {
  return useQuery({
    queryKey: [...assetKeys.of(billId), 'rate'],
    enabled: !!billId,
    queryFn: async () => {
      const res = await assetApi.exchangeRate(billId)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadRates'))
      return res.data
    },
  })
}

export function useFourMoneyQuery(billId: string, memberId?: string) {
  return useQuery({
    queryKey: [...assetKeys.of(billId), 'four', memberId || ''],
    enabled: !!billId,
    queryFn: async () => {
      const res = await assetApi.fourMoney(billId, memberId)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadFour'))
      return res.data
    },
  })
}

export function useMonthlyReportQuery(billId: string, year: number, memberId?: string) {
  return useQuery({
    queryKey: [...assetKeys.of(billId), 'month', year, memberId || ''],
    enabled: !!billId,
    queryFn: async () => {
      const res = await assetApi.monthlyReport(billId, year, memberId)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadMonth'))
      return res.data
    },
  })
}

export function useAssetTrendQuery(params: {
  billId: string
  memberId?: string
  startMonth: string
  endMonth: string
  grain: string
  metric: string
}) {
  return useQuery({
    queryKey: [...assetKeys.of(params.billId), 'trend', params],
    enabled: !!params.billId && !!params.startMonth && !!params.endMonth,
    queryFn: async () => {
      const res = await assetApi.trend(params)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadTrend'))
      return res.data
    },
  })
}

export function useLedgerQuery(billId: string, year: number, memberId?: string) {
  return useQuery({
    queryKey: [...assetKeys.of(billId), 'ledger', year, memberId || ''],
    enabled: !!billId && !!year,
    queryFn: async () => {
      const res = await assetApi.ledger(billId, year, memberId)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadLedger'))
      return res.data
    },
  })
}

export function useRetirePlanQuery(params: {
  billId: string
  memberId?: string
  incomeYears: number
  expenseYears: number
  skipIdle: string
}) {
  return useQuery({
    queryKey: [...assetKeys.of(params.billId), 'retire', params],
    enabled: !!params.billId,
    queryFn: async () => {
      const res = await assetApi.retirePlan(params)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadRetire'))
      return res.data
    },
  })
}

export function useAssetMutations(billId: string) {
  const qc = useQueryClient()
  const onOk = () => invalidate(qc, billId)
  return {
    addMember: useMutation({
      mutationFn: (name: string) => assetApi.addMember(billId, name),
      onSuccess: (res) => {
        if (res.retCode === 0) onOk()
      },
    }),
    editMember: useMutation({
      mutationFn: ({ id, name }: { id: string; name: string }) => assetApi.editMember(id, name),
      onSuccess: (res) => {
        if (res.retCode === 0) onOk()
      },
    }),
    hideMember: useMutation({
      mutationFn: (id: string) => assetApi.hideMember(id),
      onSuccess: (res) => {
        if (res.retCode === 0) onOk()
      },
    }),
    addAsset: useMutation({
      mutationFn: (data: AssetPayload) => assetApi.addAsset(data),
      onSuccess: (res) => {
        if (res.retCode === 0) onOk()
      },
    }),
    editAsset: useMutation({
      mutationFn: (data: AssetPayload) => assetApi.editAsset(data),
      onSuccess: (res) => {
        if (res.retCode === 0) onOk()
      },
    }),
    deleteAsset: useMutation({
      mutationFn: (id: string) => assetApi.deleteAsset(id),
      onSuccess: (res) => {
        if (res.retCode === 0) onOk()
      },
    }),
    saveRecord: useMutation({
      mutationFn: (args: {
        data: { id?: string; assetId: string; amount: number; date: number }
        editing: boolean
      }) => assetApi.saveRecord(args.data, args.editing),
      onSuccess: (res) => {
        if (res.retCode === 0) onOk()
      },
    }),
    deleteRecord: useMutation({
      mutationFn: (id: string) => assetApi.deleteRecord(id),
      onSuccess: (res) => {
        if (res.retCode === 0) onOk()
      },
    }),
    saveExchangeRate: useMutation({
      mutationFn: (args: { hkdRate: string; usdRate: string }) =>
        assetApi.saveExchangeRate(billId, args.hkdRate, args.usdRate),
      onSuccess: (res) => {
        if (res.retCode === 0) onOk()
      },
    }),
    saveRetirePlan: useMutation({
      mutationFn: (data: {
        billId: string
        memberId?: string
        amount: number
        startMonth: string
        targetMonth?: string
      }) => assetApi.saveRetirePlan(data),
      onSuccess: (res) => {
        if (res.retCode === 0) onOk()
      },
    }),
  }
}
