import { App, Button, Input, Modal } from 'antd'
import { useEffect, useState } from 'react'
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
    if (!name) return toast.warning('成员名称不能为空')
    if (saving) return
    setSaving(true)
    const res = await addMember({ name, billId })
    setSaving(false)
    if (res.retCode !== 0) return notifyFail(res, '创建成员失败')
    setDraftName('')
    await reloadAssets(billId)
  }

  const rename = async (member: AssetMember, name: string) => {
    const text = name.trim()
    if (!text) {
      toast.warning('成员名称不能为空')
      clearDraft(member.id)
      return
    }
    if (text.length > 64) return toast.warning('成员名称不能超过64个字')
    if (text === member.name) return clearDraft(member.id)
    const res = await editMember({ id: member.id, name: text })
    if (res.retCode !== 0) {
      notifyFail(res, '编辑成员失败')
      clearDraft(member.id)
      return
    }
    toast.success('已修改成员名称')
    await reloadAssets(billId)
    clearDraft(member.id)
  }

  const hide = (member: AssetMember) => {
    modal.confirm({
      title: '隐藏成员',
      content: '隐藏后名字离开名单，名下不能再有资产',
      okText: '确定',
      cancelText: '取消',
      centered: true,
      onOk: async () => {
        const res = await delMember({ id: member.id })
        if (res.retCode !== 0) {
          notifyFail(res, '隐藏成员失败')
          return
        }
        toast.success('已隐藏')
        onHidden(member.id)
        await reloadAssets(billId)
      },
    })
  }

  return (
    <Modal title="资产成员" width={480} rootClassName="asset-modal" open={open} onCancel={onClose} footer={null}>
      <p className="hint">
        账本成员默认就在这份名单里，名字跟随昵称，不能在这里改或隐藏。没有账号的家人可以另外添加。自定义成员名下还有资产时不能隐藏；隐藏后名字离开名单，也不再计入家庭合计。退出账本后，对应的资产和盘点会先藏起来，再次加入时恢复。
      </p>
      <div className="member-add">
        <Input
          value={draftName}
          maxLength={64}
          placeholder="没有登录账号的家人也可以添加"
          onChange={(event) => setDraftName(event.target.value)}
          onPressEnter={() => void create()}
        />
        <Button type="primary" loading={saving} onClick={() => void create()}>
          添加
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
          {!member.linked ? <Button onClick={() => hide(member)}>隐藏</Button> : null}
        </div>
      ))}
    </Modal>
  )
}
