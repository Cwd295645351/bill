import { App, Button, Input, Modal } from 'antd'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addMember, delMember, editMember } from '@/api/asset'
import type { AssetMember } from '@/components/asset/types'
import { notifyFail, reloadAssets } from '@/queries/asset'
import { toast } from '@/utils/toast'

type Props = {
  open: boolean
  billId: string
  members: AssetMember[]
  onClose: () => void
  onHidden: (memberId: string) => void
}

/** 资产成员：新增、改名、隐藏。隐藏不改动名下资产 */
export function AssetMemberDialog({ open, billId, members, onClose, onHidden }: Props) {
  const { t } = useTranslation(['asset', 'common'])
  const { modal } = App.useApp()
  const [draftName, setDraftName] = useState('')
  const [saving, setSaving] = useState(false)
  // 正在编辑的名称单独存放，避免输入时被原名覆盖
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) return
    setDraftName('')
    setDrafts({})
  }, [open])

  const clearDraft = (id: string) =>
    setDrafts((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })

  const create = async () => {
    const name = draftName.trim()
    if (!name) return toast.warning(t('asset:memberDialog.nameRequired'))
    if (saving) return
    setSaving(true)
    const res = await addMember({ name, billId })
    setSaving(false)
    if (res.retCode !== 0) return notifyFail(res, t('asset:memberDialog.createFailed'))
    setDraftName('')
    await reloadAssets(billId)
  }

  const rename = async (member: AssetMember, name: string) => {
    const text = name.trim()
    if (!text) {
      toast.warning(t('asset:memberDialog.nameRequired'))
      clearDraft(member.id)
      return
    }
    if (text.length > 64) return toast.warning(t('asset:memberDialog.nameMaxLen'))
    if (text === member.name) return clearDraft(member.id)
    const res = await editMember({ id: member.id, name: text })
    if (res.retCode !== 0) {
      notifyFail(res, t('asset:memberDialog.editFailed'))
      clearDraft(member.id)
      return
    }
    toast.success(t('asset:memberDialog.editSuccess'))
    await reloadAssets(billId)
    clearDraft(member.id)
  }

  const hide = (member: AssetMember) => {
    modal.confirm({
      title: t('asset:memberDialog.hideTitle'),
      content: t('asset:memberDialog.hideContent'),
      okText: t('common:actions.confirm'),
      cancelText: t('common:actions.cancel'),
      centered: true,
      onOk: async () => {
        const res = await delMember({ id: member.id })
        if (res.retCode !== 0) {
          notifyFail(res, t('asset:memberDialog.hideFailed'))
          return
        }
        toast.success(t('asset:memberDialog.hideSuccess'))
        onHidden(member.id)
        await reloadAssets(billId)
      },
    })
  }

  return (
    <Modal title={t('asset:memberDialog.title')} width={480} rootClassName="asset-modal" open={open} onCancel={onClose} footer={null}>
      <p className="hint">
        {t('asset:memberDialog.intro')}
      </p>
      <div className="member-add">
        <Input
          value={draftName}
          maxLength={64}
          placeholder={t('asset:memberDialog.placeholder')}
          onChange={(event) => setDraftName(event.target.value)}
          onPressEnter={() => void create()}
        />
        <Button type="primary" loading={saving} onClick={() => void create()}>
          {t('common:actions.add')}
        </Button>
      </div>
      {members.map((member) => (
        <div key={member.id} className="member-row">
          {!member.linked ? (
            <Input
              value={drafts[member.id] ?? member.name}
              maxLength={64}
              onChange={(event) => setDrafts((current) => ({ ...current, [member.id]: event.target.value }))}
              onBlur={() => {
                const draft = drafts[member.id]
                if (draft !== undefined) void rename(member, draft)
              }}
              onPressEnter={(event) => event.currentTarget.blur()}
            />
          ) : (
            <span className="linked-name">{member.name}</span>
          )}
          {!member.linked ? <Button onClick={() => hide(member)}>{t('common:actions.hide')}</Button> : null}
        </div>
      ))}
    </Modal>
  )
}
