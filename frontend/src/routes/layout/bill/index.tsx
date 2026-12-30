import { LogoutOutlined, SettingOutlined, ShareAltOutlined, DeleteOutlined } from '@ant-design/icons'
import { Form, Input, Modal } from 'antd'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from '@/utils/toast'
import { BillInfoDialog } from '@/components/BillInfoDialog'
import { useBillList, useCreateBill, useDeleteBill, useQuitBill, useShareBill } from '@/queries/bills'
import { billTabPath, getUserInfo, setBillContext } from '@/session'
import '@/styles/pc-pages.css'

export const Route = createFileRoute('/layout/bill/')({
  component: BillsPage,
})

type Bill = { id: string; name: string; creator: string }

function BillsPage() {
  const { t } = useTranslation(['bill', 'common'])
  const navigate = useNavigate()
  const { data, isError, error, refetch } = useBillList()
  const createMut = useCreateBill()
  const deleteMut = useDeleteBill()
  const quitMut = useQuitBill()
  const shareMut = useShareBill()
  const me = getUserInfo()?.userId
  const bills = (Array.isArray(data) ? data : []) as Bill[]
  const [addOpen, setAddOpen] = useState(false)
  const [addForm] = Form.useForm()
  const [infoId, setInfoId] = useState('')
  const [shareCode, setShareCode] = useState('')
  const [shareOpen, setShareOpen] = useState(false)

  function enter(item: Bill) {
    setBillContext(item.id, 'record')
    void navigate({ to: billTabPath(item.id, 'record') })
  }

  async function add() {
    let next = ''
    try {
      const values = await addForm.validateFields()
      next = String(values.name || '').trim()
    } catch {
      return
    }
    const res = await createMut.mutateAsync(next)
    if (res.retCode !== 0) {
      toast.error(res.message ? t('bill:list.createFailedWithMsg', { message: res.message }) : t('bill:list.createFailed'))
      return
    }
    toast.success(t('bill:list.createSuccess'))
    setAddOpen(false)
    addForm.resetFields()
  }

  return (
    <div className="pc-bills">
      {isError ? <p className="text-[var(--ledger-expense)]">{(error as Error)?.message}</p> : null}
      {bills.map((item) => (
        <div
          key={item.id}
          className="bill-card"
          onClick={() => enter(item)}
          onKeyDown={(e) => e.key === 'Enter' && enter(item)}
          role="button"
          tabIndex={0}
          aria-label={t('bill:list.enterAria', { name: item.name })}
        >
          <div className="bill-mask">
            {item.creator === me ? (
              <>
                <button
                  type="button"
                  title={t('bill:list.share')}
                  onClick={async (e) => {
                    e.stopPropagation()
                    const res = await shareMut.mutateAsync(item.id)
                    if (res.retCode !== 0) {
                      toast.error(res.message || t('bill:list.shareCodeFailed'))
                      return
                    }
                    setShareCode(String(res.data || ''))
                    setShareOpen(true)
                  }}
                >
                  <ShareAltOutlined />
                </button>
                <button type="button" title={t('bill:list.info')} onClick={(e) => { e.stopPropagation(); setInfoId(item.id) }}>
                  <SettingOutlined />
                </button>
                <button
                  type="button"
                  title={t('bill:list.delete')}
                  onClick={(e) => {
                    e.stopPropagation()
                    Modal.confirm({
                      title: t('bill:list.deleteConfirmTitle'),
                      content: t('bill:list.deleteConfirmContent'),
                      okText: t('common:actions.confirm'),
                      cancelText: t('common:actions.cancel'),
                      onOk: async () => {
                        const res = await deleteMut.mutateAsync(item.id)
                        if (res.retCode !== 0) toast.error(res.message ? t('bill:list.deleteFailedWithMsg', { message: res.message }) : t('bill:list.deleteFailed'))
                        else toast.success(t('bill:list.deleteSuccess'))
                      },
                    })
                  }}
                >
                  <DeleteOutlined />
                </button>
              </>
            ) : (
              <button
                type="button"
                title={t('bill:list.quit')}
                onClick={(e) => {
                  e.stopPropagation()
                  Modal.confirm({
                    title: t('bill:list.quitConfirmTitle'),
                    content: t('bill:list.quitConfirmContent'),
                    okText: t('bill:list.quitConfirmOk'),
                    cancelText: t('common:actions.cancel'),
                    onOk: async () => {
                      const res = await quitMut.mutateAsync({ id: item.id, userId: me })
                      if (res.retCode !== 0) toast.error(res.message || t('bill:list.quitFailed'))
                      else {
                        toast.success(t('bill:list.quitSuccess'))
                        void refetch()
                      }
                    },
                  })
                }}
              >
                <LogoutOutlined />
              </button>
            )}
          </div>
          <span className="bill-name">{item.name}</span>
        </div>
      ))}
      <button type="button" className="bill-card add-bill" onClick={() => setAddOpen(true)}>
        +
      </button>
      <Modal
        title={t('bill:list.createTitle')}
        open={addOpen}
        onCancel={() => {
          setAddOpen(false)
          addForm.resetFields()
        }}
        onOk={() => void add()}
        okText={t('common:actions.confirm')}
        cancelText={t('common:actions.cancel')}
        width={380}
      >
        <Form form={addForm} layout="vertical">
          <Form.Item
            name="name"
            rules={[
              { required: true, whitespace: true, message: t('bill:list.nameRequired') },
              { pattern: /^[\u4e00-\u9fa5A-Za-z0-9_]{3,10}$/, message: t('bill:list.namePattern') },
            ]}
          >
            <Input placeholder={t('bill:list.namePlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        title={t('bill:list.shareModalTitle')}
        open={shareOpen}
        onCancel={() => setShareOpen(false)}
        okText={t('common:actions.copy')}
        cancelText={t('common:actions.confirm')}
        onOk={() => { void navigator.clipboard.writeText(shareCode); toast.success(t('common:actions.copied')) }}
        width={380}
      >
        <p className="break-all text-sm">{t('bill:list.shareCodeLabel', { code: shareCode })}</p>
      </Modal>
      <BillInfoDialog open={Boolean(infoId)} billId={infoId} onOpenChange={(v) => !v && setInfoId('')} />
    </div>
  )
}
