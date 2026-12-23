import { InfoCircleFilled, PlusOutlined } from '@ant-design/icons'
import { Button, Checkbox, Input, Modal, Spin, Tabs, Tag } from 'antd'
import { useEffect, useState } from 'react'
import { createCatalogDefault, deleteCatalogDefault, getCatalogDefaults, renameCatalogDefault } from '@/api/admin'
import { toast } from '@/utils/toast'

type Kind = 'cost' | 'income' | 'pay_method'
type Row = { kind: Kind; id: string; name: string; isDel: boolean }

const TABS: Array<{ kind: Kind; label: string }> = [
  { kind: 'cost', label: '支出类型' },
  { kind: 'income', label: '收入类型' },
  { kind: 'pay_method', label: '支付方式' },
]

export function CatalogDefaultsPanel() {
  const [activeKind, setActiveKind] = useState<Kind>('cost')
  const [includeDeleted, setIncludeDeleted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<Row[]>([])
  const [newNames, setNewNames] = useState<Record<Kind, string>>({ cost: '', income: '', pay_method: '' })
  const [editingKey, setEditingKey] = useState('')
  const [editingName, setEditingName] = useState('')

  const currentLabel = TABS.find((t) => t.kind === activeKind)?.label || ''
  const keyOf = (item: Row) => `${item.kind}:${item.id}`
  const filtered = rows.filter((r) => r.kind === activeKind)

  async function load(nextDeleted = includeDeleted) {
    setLoading(true)
    try {
      const res = await getCatalogDefaults({ includeDeleted: nextDeleted })
      if (res.retCode !== 0) {
        toast.error(res.message || '加载默认类型失败')
        return
      }
      setRows((res.data as Row[]) || [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  async function addItem() {
    const name = (newNames[activeKind] || '').trim()
    if (!name) return
    const res = await createCatalogDefault({ kind: activeKind, name })
    if (res.retCode !== 0) {
      toast.error(res.message || '添加失败')
      return
    }
    setNewNames({ ...newNames, [activeKind]: '' })
    toast.success('已添加')
    await load()
  }

  async function confirmEdit(item: Row) {
    const name = editingName.trim()
    if (!name) {
      toast.error('名称不能为空')
      return
    }
    const res = await renameCatalogDefault(item.kind, item.id, name)
    if (res.retCode !== 0) {
      toast.error(res.message || '改名失败')
      return
    }
    toast.success('已更新')
    setEditingKey('')
    setEditingName('')
    await load()
  }

  function softDelete(item: Row) {
    Modal.confirm({
      title: '删除确认',
      content: `确认软删「${item.name}」？不可恢复，且只影响之后新建账本。`,
      okText: '删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        const res = await deleteCatalogDefault(item.kind, item.id)
        if (res.retCode !== 0) toast.error(res.message || '删除失败')
        else {
          toast.success('已删除')
          await load()
        }
      },
    })
  }

  return (
    <div className="admin-panel">
      <div className="admin-notice">
        <div className="admin-notice-icon"><InfoCircleFilled /></div>
        <div>
          <strong>新建账本默认模板</strong>
          <span>这里的改动仅影响之后创建的账本，不会改写已有账本和历史流水。</span>
        </div>
        <Checkbox
          checked={includeDeleted}
          onChange={(e) => {
            setIncludeDeleted(e.target.checked)
            void load(e.target.checked)
          }}
        >
          显示已删除
        </Checkbox>
      </div>
      <Tabs
        className="admin-tabs"
        activeKey={activeKind}
        onChange={(k) => setActiveKind(k as Kind)}
        items={TABS.map((t) => ({ key: t.kind, label: t.label }))}
      />
      <div className="admin-add-bar">
        <div className="admin-toolbar-title" style={{ display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
          <PlusOutlined />添加{currentLabel}
        </div>
        <Input
          maxLength={64}
          placeholder="输入名称（最长 64）"
          value={newNames[activeKind]}
          onChange={(e) => setNewNames({ ...newNames, [activeKind]: e.target.value })}
          onPressEnter={() => void addItem()}
        />
        <Button type="primary" disabled={!newNames[activeKind].trim()} onClick={() => void addItem()}>添加</Button>
      </div>
      <Spin spinning={loading} wrapperClassName="admin-type-spin">
        <div className="admin-type-grid">
          {filtered.map((item) => (
            <div key={keyOf(item)} className={`admin-type-card${item.isDel ? ' deleted' : ''}`}>
              {editingKey === keyOf(item) ? (
                <div className="flex flex-col gap-3">
                  <Input maxLength={64} value={editingName} onChange={(e) => setEditingName(e.target.value)} onPressEnter={() => void confirmEdit(item)} />
                  <div>
                    <Button type="primary" size="small" onClick={() => void confirmEdit(item)}>保存</Button>
                    <Button size="small" className="ml-2" onClick={() => { setEditingKey(''); setEditingName('') }}>取消</Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="admin-type-top">
                    <span className="admin-type-id">#{item.id}</span>
                    {item.isDel ? <Tag>已删除</Tag> : null}
                  </div>
                  <strong className="admin-type-name">{item.name}</strong>
                  {!item.isDel ? (
                    <div className="admin-type-actions">
                      <Button type="link" size="small" onClick={() => { setEditingKey(keyOf(item)); setEditingName(item.name) }}>改名</Button>
                      <Button type="link" size="small" danger onClick={() => softDelete(item)}>删除</Button>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ))}
          {!filtered.length ? <div className="admin-empty">暂无类型</div> : null}
        </div>
      </Spin>
    </div>
  )
}
