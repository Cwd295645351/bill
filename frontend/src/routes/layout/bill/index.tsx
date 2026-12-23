import { LogoutOutlined, SettingOutlined, ShareAltOutlined, DeleteOutlined } from '@ant-design/icons'
import { Form, Input, Modal } from 'antd'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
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
      toast.error(res.message ? `新增账本失败，${res.message}` : '新增账本失败')
      return
    }
    toast.success('新增账本成功')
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
          aria-label={`进入账本：${item.name}`}
        >
          <div className="bill-mask">
            {item.creator === me ? (
              <>
                <button
                  type="button"
                  title="分享"
                  onClick={async (e) => {
                    e.stopPropagation()
                    const res = await shareMut.mutateAsync(item.id)
                    if (res.retCode !== 0) {
                      toast.error(res.message || '生成分享码失败')
                      return
                    }
                    setShareCode(String(res.data || ''))
                    setShareOpen(true)
                  }}
                >
                  <ShareAltOutlined />
                </button>
                <button type="button" title="账本信息" onClick={(e) => { e.stopPropagation(); setInfoId(item.id) }}>
                  <SettingOutlined />
                </button>
                <button
                  type="button"
                  title="删除"
                  onClick={(e) => {
                    e.stopPropagation()
                    Modal.confirm({
                      title: '您确定要删除吗？',
                      content: '删除后账本相关数据将无法恢复',
                      okText: '确定',
                      cancelText: '取消',
                      onOk: async () => {
                        const res = await deleteMut.mutateAsync(item.id)
                        if (res.retCode !== 0) toast.error(res.message ? `删除账本失败，${res.message}` : '删除账本失败')
                        else toast.success('删除账本成功')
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
                title="退出账本"
                onClick={(e) => {
                  e.stopPropagation()
                  Modal.confirm({
                    title: '退出账本',
                    content: '退出后将无法再查看该账本，历史记账仍保留在账本中。',
                    okText: '确定退出',
                    cancelText: '取消',
                    onOk: async () => {
                      const res = await quitMut.mutateAsync({ id: item.id, userId: me })
                      if (res.retCode !== 0) toast.error(res.message || '退出失败')
                      else {
                        toast.success('已退出账本')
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
        title="新增账本"
        open={addOpen}
        onCancel={() => {
          setAddOpen(false)
          addForm.resetFields()
        }}
        onOk={() => void add()}
        okText="确定"
        cancelText="取消"
        width={380}
      >
        <Form form={addForm} layout="vertical">
          <Form.Item
            name="name"
            rules={[
              { required: true, whitespace: true, message: '请输入账本名称' },
              { pattern: /^[\u4e00-\u9fa5A-Za-z0-9_]{3,10}$/, message: '名称 3～10 位中英文数字下划线' },
            ]}
          >
            <Input placeholder="账本名称" />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        title="分享码已生成，时长为 30 分钟"
        open={shareOpen}
        onCancel={() => setShareOpen(false)}
        okText="复制"
        cancelText="确定"
        onOk={() => { void navigator.clipboard.writeText(shareCode); toast.success('已复制') }}
        width={380}
      >
        <p className="break-all text-sm">分享码：{shareCode}</p>
      </Modal>
      <BillInfoDialog open={Boolean(infoId)} billId={infoId} onOpenChange={(v) => !v && setInfoId('')} />
    </div>
  )
}
