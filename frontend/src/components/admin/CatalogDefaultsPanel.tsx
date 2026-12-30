import { InfoCircleFilled, PlusOutlined } from '@ant-design/icons'
import { Button, Checkbox, Input, Modal, Spin, Tabs, Tag } from 'antd'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { createCatalogDefault, deleteCatalogDefault, getCatalogDefaults, renameCatalogDefault } from '@/api/admin'
import { toast } from '@/utils/toast'

type Kind = 'cost' | 'income' | 'pay_method'
type Row = { kind: Kind; id: string; name: string; nameEn?: string | null; isDel: boolean }

export function CatalogDefaultsPanel() {
  const { t } = useTranslation(['admin', 'common'])
  const [activeKind, setActiveKind] = useState<Kind>('cost')
  const [includeDeleted, setIncludeDeleted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState<Row[]>([])
  const [newNames, setNewNames] = useState<Record<Kind, string>>({ cost: '', income: '', pay_method: '' })
  const [newNamesEn, setNewNamesEn] = useState<Record<Kind, string>>({ cost: '', income: '', pay_method: '' })
  const [editingKey, setEditingKey] = useState('')
  const [editingName, setEditingName] = useState('')
  const [editingNameEn, setEditingNameEn] = useState('')

  const TABS: Array<{ kind: Kind; label: string }> = [
    { kind: 'cost', label: t('admin:catalog.tabCost') },
    { kind: 'income', label: t('admin:catalog.tabIncome') },
    { kind: 'pay_method', label: t('admin:catalog.tabPayMethod') },
  ]

  const currentLabel = TABS.find((tab) => tab.kind === activeKind)?.label || ''
  const keyOf = (item: Row) => `${item.kind}:${item.id}`
  const filtered = rows.filter((r) => r.kind === activeKind)

  async function load(nextDeleted = includeDeleted) {
    setLoading(true)
    try {
      const res = await getCatalogDefaults({ includeDeleted: nextDeleted })
      if (res.retCode !== 0) {
        toast.error(res.message || t('admin:catalog.loadFailed'))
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
    const nameEnRaw = (newNamesEn[activeKind] || '').trim()
    const payload: Record<string, unknown> = { kind: activeKind, name }
    if (nameEnRaw) payload.nameEn = nameEnRaw
    const res = await createCatalogDefault(payload)
    if (res.retCode !== 0) {
      toast.error(res.message || t('common:status.addFailed'))
      return
    }
    setNewNames({ ...newNames, [activeKind]: '' })
    setNewNamesEn({ ...newNamesEn, [activeKind]: '' })
    toast.success(t('admin:catalog.added'))
    await load()
  }

  async function confirmEdit(item: Row) {
    const name = editingName.trim()
    if (!name) {
      toast.error(t('admin:catalog.emptyName'))
      return
    }
    const trimmedEn = editingNameEn.trim()
    const res = await renameCatalogDefault(item.kind, item.id, name, trimmedEn ? trimmedEn : null)
    if (res.retCode !== 0) {
      toast.error(res.message || t('admin:catalog.renameFailed'))
      return
    }
    toast.success(t('admin:catalog.updated'))
    setEditingKey('')
    setEditingName('')
    setEditingNameEn('')
    await load()
  }

  function softDelete(item: Row) {
    Modal.confirm({
      title: t('admin:catalog.deleteTitle'),
      content: t('admin:catalog.deleteContent', { name: item.name }),
      okText: t('common:actions.delete'),
      okType: 'danger',
      cancelText: t('common:actions.cancel'),
      onOk: async () => {
        const res = await deleteCatalogDefault(item.kind, item.id)
        if (res.retCode !== 0) toast.error(res.message || t('common:status.deleteFailed'))
        else {
          toast.success(t('admin:catalog.deletedMsg'))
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
          <strong>{t('admin:catalog.noticeTitle')}</strong>
          <span>{t('admin:catalog.noticeDesc')}</span>
        </div>
        <Checkbox
          checked={includeDeleted}
          onChange={(e) => {
            setIncludeDeleted(e.target.checked)
            void load(e.target.checked)
          }}
        >
          {t('admin:catalog.showDeleted')}
        </Checkbox>
      </div>
      <Tabs
        activeKey={activeKind}
        onChange={(k) => setActiveKind(k as Kind)}
        items={TABS.map((tab) => ({ key: tab.kind, label: tab.label }))}
      />
      <div className="admin-type-add">
        <span className="admin-type-add-label">
          <PlusOutlined />{t('admin:catalog.addLabel', { kind: currentLabel })}
        </span>
        <Input
          maxLength={64}
          placeholder={t('admin:catalog.namePlaceholder')}
          value={newNames[activeKind]}
          onChange={(e) => setNewNames({ ...newNames, [activeKind]: e.target.value })}
          onPressEnter={() => void addItem()}
        />
        <Input
          maxLength={64}
          placeholder={t('admin:catalog.nameEnPlaceholder')}
          value={newNamesEn[activeKind]}
          onChange={(e) => setNewNamesEn({ ...newNamesEn, [activeKind]: e.target.value })}
          onPressEnter={() => void addItem()}
        />
        <Button type="primary" disabled={!newNames[activeKind].trim()} onClick={() => void addItem()}>
          {t('common:actions.add')}
        </Button>
      </div>
      <Spin spinning={loading} wrapperClassName="admin-type-spin">
        <div className="admin-type-grid">
          {filtered.map((item) => (
            <div key={keyOf(item)} className={`admin-type-card${item.isDel ? ' deleted' : ''}`}>
              {editingKey === keyOf(item) ? (
                <div className="flex flex-col gap-2">
                  <Input
                    maxLength={64}
                    placeholder={t('admin:catalog.namePlaceholder')}
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onPressEnter={() => void confirmEdit(item)}
                  />
                  <Input
                    maxLength={64}
                    placeholder={t('admin:catalog.nameEnPlaceholder')}
                    value={editingNameEn}
                    onChange={(e) => setEditingNameEn(e.target.value)}
                    onPressEnter={() => void confirmEdit(item)}
                  />
                  <div>
                    <Button type="primary" size="small" onClick={() => void confirmEdit(item)}>
                      {t('common:actions.save')}
                    </Button>
                    <Button
                      size="small"
                      className="ml-2"
                      onClick={() => {
                        setEditingKey('')
                        setEditingName('')
                        setEditingNameEn('')
                      }}
                    >
                      {t('common:actions.cancel')}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="admin-type-top">
                    <span className="admin-type-id">#{item.id}</span>
                    {item.isDel ? <Tag>{t('admin:deleted')}</Tag> : null}
                  </div>
                  <strong className="admin-type-name">{item.name}</strong>
                  <div className="text-xs text-[var(--ledger-muted)]">
                    {item.nameEn ? item.nameEn : t('admin:catalog.noEnglishName')}
                  </div>
                  {!item.isDel ? (
                    <div className="admin-type-actions">
                      <Button
                        type="link"
                        size="small"
                        onClick={() => {
                          setEditingKey(keyOf(item))
                          setEditingName(item.name)
                          setEditingNameEn(item.nameEn || '')
                        }}
                      >
                        {t('admin:catalog.rename')}
                      </Button>
                      <Button type="link" size="small" danger onClick={() => softDelete(item)}>
                        {t('common:actions.delete')}
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ))}
          {!filtered.length ? <div className="admin-empty">{t('admin:catalog.empty')}</div> : null}
        </div>
      </Spin>
    </div>
  )
}
