import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Dialog, Empty, NavBar, SpinLoading, Toast } from 'antd-mobile'
import RecordForm, { type RecordFormHandle, type RecordFormSubmitDetail } from '@/components/RecordForm'
import { getBillDetail } from '@/api/bill'
import { useSessionStore } from '@/stores/session'
import { useBillContextStore } from '@/stores/bill-context'
import { setLastPref } from '@/utils/record-pref'
import { hideSaveLoading, showSaveLoading, uploadPendingPhotos } from '@/utils/upload-photos'
import { useDeleteTransactionMutation, useEditTransactionMutation } from '@/queries/transactions'

export default function RecordEditView() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const userId = useSessionStore((s) => s.userInfo?.userId)
  const currentBillId = useBillContextStore((s) => s.currentBillId)
  const setCurrentBill = useBillContextStore((s) => s.setCurrentBill)

  const [bill, setBill] = useState<any>(null)
  const [initial, setInitial] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const formRef = useRef<RecordFormHandle | null>(null)

  const editMutation = useEditTransactionMutation(bill?.id || '')
  const deleteMutation = useDeleteTransactionMutation(bill?.id || '')

  const canEdit = useMemo(() => {
    if (!initial || !bill) return false
    const me = userId
    if (!me) return false
    if (String(initial.userId) === String(me)) return true
    if (String(bill.creator) !== String(me)) return false
    const members = bill.users || []
    return !members.some((item: { id: string }) => String(item.id) === String(initial.userId || ''))
  }, [initial, bill, userId])

  async function load() {
    setLoading(true)
    try {
      const raw = sessionStorage.getItem('editingRecord')
      if (!raw) {
        Toast.show({ content: '记录不存在' })
        navigate(-1)
        return
      }
      const parsed = JSON.parse(raw)
      setInitial(parsed)
      const billId = String(searchParams.get('billId') || parsed.billId || currentBillId || '')
      const res = await getBillDetail(billId)
      if (res.retCode !== 0 || !res.data) {
        Toast.show({ content: res.message || '加载账本失败' })
        return
      }
      setBill(res.data)
      setCurrentBill(res.data)
      const me = useSessionStore.getState().userInfo?.userId
      const editable = (() => {
        if (!parsed || !res.data) return false
        if (!me) return false
        if (String(parsed.userId) === String(me)) return true
        if (String(res.data.creator) !== String(me)) return false
        const members = res.data.users || []
        return !members.some((item: { id: string }) => String(item.id) === String(parsed.userId || ''))
      })()
      if (!editable) Toast.show({ content: '只能编辑自己记的账单' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // 进入时从 editingRecord 回填
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function onSubmit(detail: RecordFormSubmitDetail) {
    if (saving) return
    const { payload, pref, photos } = detail
    setSaving(true)
    try {
      const list = Array.isArray(photos) ? photos : []
      const serverIds = await uploadPendingPhotos(payload.billId, list, (ids) => {
        formRef.current?.setPhotoServerIds?.(ids)
      })
      if (serverIds == null) return

      const existingIds = (formRef.current?.images || []).map((img) => img.id)
      showSaveLoading('保存中')
      const res = await editMutation.mutateAsync({
        ...payload,
        imageIds: existingIds.concat(serverIds),
      })
      if (res.retCode !== 0) {
        Toast.show({ content: res.message || '保存失败' })
        return
      }
      setLastPref(pref)
      hideSaveLoading()
      Toast.show({ content: '已保存' })
      sessionStorage.removeItem('editingRecord')
      navigate(-1)
    } finally {
      hideSaveLoading()
      setSaving(false)
    }
  }

  async function onDelete(id: string) {
    try {
      await Dialog.confirm({
        title: '确定删除吗？',
        content: '删除后无法恢复',
      })
    } catch {
      return
    }
    const res = await deleteMutation.mutateAsync(id)
    if (res.retCode !== 0) {
      Toast.show({ content: res.message || '删除失败' })
      return
    }
    Toast.show({ content: '已删除' })
    sessionStorage.removeItem('editingRecord')
    navigate(-1)
  }

  return (
    <div className="record-edit">
      <NavBar onBack={() => navigate(-1)}>编辑记账</NavBar>
      {loading ? (
        <div className="record-edit__center">
          <SpinLoading color="primary" />
        </div>
      ) : !canEdit ? (
        <Empty description="只能编辑自己记的账单" />
      ) : !bill || !initial ? (
        <Empty description="记录不存在" />
      ) : (
        <RecordForm
          ref={formRef}
          bill={bill}
          mode="edit"
          initial={initial}
          saving={saving}
          onSubmit={onSubmit}
          onDelete={onDelete}
        />
      )}
      <style>{`
        .record-edit { min-height: 100vh; display: flex; flex-direction: column; background: #fff; }
        .record-edit__center { display: flex; justify-content: center; padding: 48px; }
      `}</style>
    </div>
  )
}
