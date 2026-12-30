import i18n from '@/i18n'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createBill,
  deleteBill,
  editBill,
  getBillDetail,
  getBillList,
  inviteBill,
  joinBill,
  quitBill,
} from '@/api/bill'

export const billKeys = {
  all: ['bills'] as const,
  list: () => [...billKeys.all, 'list'] as const,
  detail: (id: string) => [...billKeys.all, 'detail', id] as const,
}

export function useBillsQuery() {
  return useQuery({
    queryKey: billKeys.list(),
    queryFn: async () => {
      const res = await getBillList()
      if (res.retCode !== 0) throw new Error(res.message || i18n.t('common:errors.loadBills'))
      return res.data || []
    },
  })
}

export function useBillDetailQuery(id: string, enabled = true) {
  return useQuery({
    queryKey: billKeys.detail(id),
    enabled: !!id && enabled,
    queryFn: async () => {
      const res = await getBillDetail(id)
      if (res.retCode !== 0 || !res.data) throw new Error(res.message || i18n.t('common:errors.billForbidden'))
      return res.data
    },
  })
}

function useInvalidateBills() {
  const qc = useQueryClient()
  return (id?: string) => {
    void qc.invalidateQueries({ queryKey: billKeys.list() })
    if (id) void qc.invalidateQueries({ queryKey: billKeys.detail(id) })
  }
}

export function useCreateBillMutation() {
  const invalidate = useInvalidateBills()
  return useMutation({
    mutationFn: (name: string) => createBill(name),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate()
    },
  })
}

export function useEditBillMutation() {
  const invalidate = useInvalidateBills()
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => editBill(id, name),
    onSuccess: (res, vars) => {
      if (res.retCode === 0) invalidate(vars.id)
    },
  })
}

export function useDeleteBillMutation() {
  const invalidate = useInvalidateBills()
  return useMutation({
    mutationFn: (id: string) => deleteBill(id),
    onSuccess: (res, id) => {
      if (res.retCode === 0) invalidate(id)
    },
  })
}

export function useQuitBillMutation() {
  const invalidate = useInvalidateBills()
  return useMutation({
    mutationFn: ({ billId, userId }: { billId: string; userId: string }) => quitBill(billId, userId),
    onSuccess: (res, vars) => {
      if (res.retCode === 0) invalidate(vars.billId)
    },
  })
}

export function useInviteBillMutation() {
  return useMutation({
    mutationFn: (id: string) => inviteBill(id),
  })
}

export function useJoinBillMutation() {
  const invalidate = useInvalidateBills()
  return useMutation({
    mutationFn: (code: string) => joinBill(code),
    onSuccess: (res) => {
      if (res.retCode === 0) invalidate()
    },
  })
}
