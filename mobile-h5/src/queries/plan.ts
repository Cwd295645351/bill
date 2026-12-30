import i18n from '@/i18n'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getPlanList, planAdd, planDelete, planEdit, type PlanPriority } from '@/api/plan'

export const planKeys = {
  all: ['plan'] as const,
  list: (billId: string) => [...planKeys.all, billId] as const,
}

export function usePlanListQuery(billId: string) {
  return useQuery({
    queryKey: planKeys.list(billId),
    enabled: !!billId,
    queryFn: async () => {
      const res = await getPlanList(billId)
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadPlan'))
      return res.data || { count: 0, details: [] }
    },
  })
}

function invalidate(qc: ReturnType<typeof useQueryClient>, billId: string) {
  void qc.invalidateQueries({ queryKey: planKeys.list(billId) })
}

export function usePlanAddMutation(billId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { billId: string; title: string; context: string; priority: PlanPriority }) =>
      planAdd(data),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate(qc, billId)
    },
  })
}

export function usePlanEditMutation(billId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: {
      id: string
      billId: string
      title: string
      context: string
      priority: PlanPriority
    }) => planEdit(data),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate(qc, billId)
    },
  })
}

export function usePlanDeleteMutation(billId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (params: { id: string; billId: string }) => planDelete(params),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate(qc, billId)
    },
  })
}
