import { keepPreviousData, useQuery } from '@tanstack/react-query'
import * as api from '@/api/asset'
import i18n from '@/i18n'
import type { ResModel } from '@/api/http'
import type {
  AssetMember,
  AssetOverviewData,
  AssetRecordItem,
  AssetStats,
  AssetTrendResponse,
  FourMoneySummary,
  LedgerResult,
  MonthlyReport,
  RetireView,
  SankeyData,
} from '@/components/asset/types'
import { queryClient } from '@/queries/client'
import { toast } from '@/utils/toast'

/** 网络异常（-1）和登录失效（401）已在请求层提示过，这里只补业务错误 */
export function notifyFail(res: ResModel<unknown>, fallback = '') {
  if (res.retCode === -1 || res.retCode === 401) return
  const text = res.message || fallback
  if (text) toast.error(text)
}

async function unwrap<T>(task: Promise<ResModel<unknown>>): Promise<T> {
  const res = await task
  if (res.retCode !== 0) {
    notifyFail(res)
    throw new Error(res.message)
  }
  return res.data as T
}

/** 任何资产写操作后整体失效：可见页签立即重读，其余页签切回时重读 */
export function reloadAssets(billId: string) {
  return queryClient.invalidateQueries({ queryKey: ['asset', billId] })
}

const scope = (billId: string, memberId: string) => (memberId ? { billId, memberId } : { billId })

export function useAssetMembers(billId: string) {
  return useQuery({
    queryKey: ['asset', billId, 'members'],
    enabled: Boolean(billId),
    queryFn: async () => (await unwrap<AssetMember[] | null>(api.getMembers({ billId }))) || [],
  })
}

export function useAssetStats(billId: string, memberId: string, active: boolean) {
  return useQuery({
    queryKey: ['asset', billId, 'stats', memberId],
    enabled: active && Boolean(billId),
    placeholderData: keepPreviousData,
    queryFn: () => unwrap<AssetStats | null>(api.getAssetListStats(scope(billId, memberId))),
  })
}

/**
 * 总览合计。
 * @param manualAsOf 用户手动选择的截至日；null 表示沿用上一个盘点日
 */
export function useAssetOverview(billId: string, memberId: string, manualAsOf: string | null, active: boolean) {
  return useQuery({
    queryKey: ['asset', billId, 'overview', memberId, manualAsOf],
    enabled: active && Boolean(billId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const base = scope(billId, memberId)
      const probe = await unwrap<AssetOverviewData>(api.getOverview(base))
      const day = manualAsOf ?? probe.defaultAsOf ?? ''
      if (!day) {
        const summary: AssetOverviewData = {
          ...probe,
          totalChange: 0,
          debtChange: 0,
          referenceDate: '',
          categoryChanges: (probe.categoryChanges || []).map((item) => ({ ...item, prev: item.current, change: 0 })),
        }
        return { asOf: '', summary }
      }
      const summary = await unwrap<AssetOverviewData>(api.getOverview({ ...base, asOf: day }))
      return { asOf: day, summary }
    },
  })
}

export function useAssetLedger(billId: string, memberId: string, year: number, active: boolean) {
  return useQuery({
    queryKey: ['asset', billId, 'ledger', memberId, year],
    enabled: active && Boolean(billId),
    placeholderData: keepPreviousData,
    queryFn: () => unwrap<LedgerResult>(api.getLedger({ billId, year, memberId: memberId || undefined })),
  })
}

export function useAssetRecords(billId: string, assetId: string, page: number, pageSize: number, open: boolean) {
  return useQuery({
    queryKey: ['asset', billId, 'records', assetId, page],
    enabled: open && Boolean(assetId),
    queryFn: async () => {
      const res = await api.getRecords({ assetId, page, pageSize })
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('asset:queries.loadRecordsFailed'))
      const data = res.data as AssetRecordItem[] | { list?: AssetRecordItem[]; total?: number } | null
      if (Array.isArray(data)) return { list: data, total: data.length }
      return { list: data?.list || [], total: Number(data?.total) || 0 }
    },
  })
}

export function useFourMoney(billId: string, memberId: string, active: boolean) {
  return useQuery({
    queryKey: ['asset', billId, 'four', memberId],
    enabled: active && Boolean(billId),
    placeholderData: keepPreviousData,
    queryFn: async () => (await unwrap<FourMoneySummary | null>(api.getFourMoney(scope(billId, memberId)))) || {},
  })
}

export function useSankeyData(billId: string, memberId: string, active: boolean) {
  return useQuery({
    queryKey: ['asset', billId, 'sankey', memberId],
    enabled: active && Boolean(billId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const data = await unwrap<SankeyData | null>(api.getSankey(scope(billId, memberId)))
      return { memberId, data: data || { nodes: [], links: [] } }
    },
  })
}

export function useMonthlyReport(billId: string, memberId: string, year: number, active: boolean) {
  return useQuery({
    queryKey: ['asset', billId, 'month', memberId, year],
    enabled: active && Boolean(billId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const report = await unwrap<MonthlyReport | null>(api.getMonthlyReport({ ...scope(billId, memberId), year }))
      return { year, report: report || {} }
    },
  })
}

export type TrendResult =
  | { kind: 'invalid' }
  | { kind: 'fail'; message: string }
  | { kind: 'ok'; data: AssetTrendResponse; capped: boolean; grain: 'month' | 'year'; metric: 'all' | 'net' }

export type TrendParams = {
  /** 为空时按「记账以来」推算起始月 */
  startMonth: string
  endMonth: string
  capped: boolean
  invalid: boolean
  since: boolean
  grain: 'month' | 'year'
  metric: 'all' | 'net'
}

/** 资产趋势。overview 只用于「记账以来」取最早月；失败结果作为数据返回，页面保留旧图 */
export function useAssetTrendData(billId: string, memberId: string, params: TrendParams, active: boolean) {
  return useQuery({
    queryKey: ['asset', billId, 'trend', memberId, params],
    enabled: active && Boolean(billId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<TrendResult> => {
      if (params.invalid) return { kind: 'invalid' }
      let { startMonth } = params
      if (params.since) {
        const res = await api.getOverview(scope(billId, memberId))
        const earliest = res.retCode === 0 ? (res.data as AssetOverviewData | null)?.earliestRecordMonth || '' : ''
        startMonth = earliest && earliest.slice(0, 7) < params.endMonth ? earliest.slice(0, 7) : params.endMonth
      }
      const res = await api.getAssetTrend({
        ...scope(billId, memberId),
        startMonth,
        endMonth: params.endMonth,
        grain: params.grain,
        metric: params.metric,
      })
      if (res.retCode !== 0) return { kind: 'fail', message: res.message || i18n.t('asset:queries.loadTrendFailed') }
      return {
        kind: 'ok',
        data: res.data as AssetTrendResponse,
        capped: params.capped,
        grain: params.grain,
        metric: params.metric,
      }
    },
  })
}

export function useRetirePlan(
  billId: string,
  memberId: string,
  options: { incomeYears: number; expenseYears: number; skipIdle: boolean },
  active: boolean,
) {
  return useQuery({
    queryKey: ['asset', billId, 'retire', memberId, options],
    enabled: active && Boolean(billId),
    placeholderData: keepPreviousData,
    queryFn: () =>
      unwrap<RetireView | null>(
        api.getRetirePlan({
          ...scope(billId, memberId),
          incomeYears: options.incomeYears,
          expenseYears: options.expenseYears,
          skipIdle: options.skipIdle ? '1' : '0',
        }),
      ),
  })
}
