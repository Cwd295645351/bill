import { Modal, Button, Form, Input, InputNumber, Select, Switch, Table, Tabs, Tag } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/i18n'
import { displayCatalogName } from '@/i18n/preset-catalog'
import * as billtype from '@/api/billtype'
import { editBill, getBillDetail, quitBill } from '@/api/bill'
import { queryClient } from '@/queries/client'
import { getUserInfo } from '@/session'
import { toast } from '@/utils/toast'
import '@/styles/pc-pages.css'

type TypeItem = { id: string; name: string; nameEn?: string | null; hidden?: boolean; isDel?: boolean }
type RuleItem = {
  id: string
  name: string
  enabled?: boolean
  ruleType?: 'quantity' | 'cost_type'
  unitName?: string
  unitPrice?: number
  costTypeId?: string
}
type Member = { id: string; name?: string; nickName?: string }
type YearlyRow = { id: string; year: number; quantity: number; belongUserId?: string; belongUserName?: string }

type Props = {
  open: boolean
  billId: string
  onOpenChange: (open: boolean) => void
}

const emptyRule = () => ({
  id: '',
  name: '',
  ruleType: 'quantity' as 'quantity' | 'cost_type',
  unitName: '',
  unitPrice: 200,
  costTypeId: '',
})

function isSystemType(id: string, kind: 'cost' | 'income') {
  const num = Number(id)
  if (Number.isNaN(num)) return false
  return kind === 'cost' ? num < 1020 : num < 2008
}

export function BillInfoDialog({ open, billId, onOpenChange }: Props) {
  const { t } = useTranslation(['bill', 'common'])
  const locale = useLocale()
  const me = getUserInfo()?.userId
  const [name, setName] = useState('')
  const [creator, setCreator] = useState('')
  const [members, setMembers] = useState<Member[]>([])
  const [costTypes, setCostTypes] = useState<TypeItem[]>([])
  const [incomeTypes, setIncomeTypes] = useState<TypeItem[]>([])
  const [rules, setRules] = useState<RuleItem[]>([])
  const [tab, setTab] = useState('members')
  const [nameSaving, setNameSaving] = useState(false)
  const [nameError, setNameError] = useState('')
  const [newCost, setNewCost] = useState('')
  const [newIncome, setNewIncome] = useState('')
  const [editingId, setEditingId] = useState('')
  const [editingName, setEditingName] = useState('')
  const [togglingId, setTogglingId] = useState('')
  const [ruleOpen, setRuleOpen] = useState(false)
  const [ruleSaving, setRuleSaving] = useState(false)
  const [ruleForm, setRuleForm] = useState(emptyRule())
  const [yearlyOpen, setYearlyOpen] = useState(false)
  const [yearlyRule, setYearlyRule] = useState<RuleItem | null>(null)
  const [yearlyList, setYearlyList] = useState<YearlyRow[]>([])
  const [yearlyLoading, setYearlyLoading] = useState(false)
  const [yearlySaving, setYearlySaving] = useState(false)
  const [yearlyForm, setYearlyForm] = useState({ year: dayjs().year(), quantity: 0, belongUserId: '' })

  const isCreator = Boolean(creator && me === creator)

  async function load() {
    if (!billId) return
    const res = await getBillDetail(billId)
    if (res.retCode !== 0 || !res.data) {
      toast.error(res.message || t('common:status.loadFailed'))
      return
    }
    const data = res.data as Record<string, any>
    setName(data.name || '')
    setNameError('')
    setCreator(data.creator || data.creatorId || '')
    setMembers(data.users || data.members || [])
    setCostTypes((data.costTypes || []).filter((t: TypeItem) => !t.isDel))
    setIncomeTypes((data.incomesTypes || data.incomeTypes || []).filter((t: TypeItem) => !t.isDel))
    setRules(data.overviewRules || [])
  }

  useEffect(() => {
    if (open) {
      setTab('members')
      void load()
    }
  }, [open, billId])

  async function saveName() {
    const next = name.trim()
    if (!next) {
      setNameError(t('bill:info.nameRequired'))
      return
    }
    if (!/^[\u4e00-\u9fa5A-Za-z0-9_]{3,10}$/.test(next)) {
      setNameError(t('bill:info.nameRule'))
      return
    }
    setNameError('')
    setNameSaving(true)
    const res = await editBill({ id: billId, name: next })
    setNameSaving(false)
    if (res.retCode !== 0) toast.error(res.message ? t('bill:info.renameFailedWithMsg', { message: res.message }) : t('bill:info.renameFailed'))
    else {
      toast.success(t('bill:info.renameSuccess'))
      void queryClient.invalidateQueries({ queryKey: ['bills'] })
    }
  }

  async function removeMember(member: Member) {
    if (member.id === me) {
      toast.error(t('bill:info.cannotRemoveSelf'))
      return
    }
    if (member.id === creator) {
      toast.error(t('bill:info.cannotRemoveCreator'))
      return
    }
    Modal.confirm({
      title: t('bill:info.removeMemberTitle'),
      content: t('bill:info.removeMemberContent', { name: member.nickName || member.name }),
      okText: t('common:actions.confirm'),
      cancelText: t('common:actions.cancel'),
      onOk: async () => {
        const res = await quitBill({ id: billId, userId: member.id })
        if (res.retCode !== 0) toast.error(res.message || t('bill:info.removeMemberFailed'))
        else {
          toast.success(t('bill:info.removeMemberSuccess'))
          void load()
          void queryClient.invalidateQueries({ queryKey: ['bills'] })
        }
      },
    })
  }

  async function addType(kind: 'cost' | 'income') {
    const n = (kind === 'cost' ? newCost : newIncome).trim()
    if (!n) return
    const api = kind === 'cost' ? billtype.createCostType : billtype.createIncomeType
    const res = await api({ billId, name: n })
    if (res.retCode !== 0) {
      toast.error(res.message || t('common:status.addFailed'))
      return
    }
    toast.success(t('common:status.addSuccess'))
    if (kind === 'cost') setNewCost('')
    else setNewIncome('')
    void load()
  }

  async function confirmEdit(item: TypeItem, kind: 'cost' | 'income') {
    const next = editingName.trim()
    if (!next) {
      toast.warning(t('bill:info.emptyNameWarning'))
      return
    }
    const api = kind === 'cost' ? billtype.editCostType : billtype.editIncomeType
    const res = await api({ id: item.id, billId, name: next })
    if (res.retCode !== 0) toast.error(res.message)
    else {
      setEditingId('')
      setEditingName('')
      toast.success(t('common:status.editSuccess'))
      void load()
    }
  }

  async function toggleType(item: TypeItem, kind: 'cost' | 'income') {
    setTogglingId(item.id)
    const api = kind === 'cost' ? billtype.toggleCostTypeShow : billtype.toggleIncomeTypeShow
    const res = await api({ id: item.id, billId })
    setTogglingId('')
    if (res.retCode !== 0) toast.error(res.message)
    else void load()
  }

  function removeType(item: TypeItem, kind: 'cost' | 'income') {
    Modal.confirm({
      title: t('common:status.confirmDelete'),
      content: t('bill:info.deleteTypeContent', { name: displayCatalogName(item, locale) }),
      okText: t('common:actions.confirm'),
      cancelText: t('common:actions.cancel'),
      onOk: async () => {
        const api = kind === 'cost' ? billtype.deleteCostType : billtype.deleteIncomeType
        const res = await api({ id: item.id, billId })
        if (res.retCode !== 0) toast.error(res.message)
        else {
          toast.success(t('common:status.deleteSuccess'))
          void load()
        }
      },
    })
  }

  function formatRuleMeta(item: RuleItem) {
    if (item.ruleType === 'quantity') {
      const unit = item.unitName || t('common:currency.unit')
      return t('bill:info.ruleQuantitySummary', { price: Number(item.unitPrice || 0).toFixed(2), unit })
    }
    const foundType = costTypes.find((ct) => ct.id === item.costTypeId)
    const typeName = foundType ? displayCatalogName(foundType, locale) : item.costTypeId || t('bill:info.unselected')
    return t('bill:info.ruleCostTypeSummary', { typeName })
  }

  async function saveRule() {
    if (!ruleForm.name.trim()) {
      toast.warning(t('bill:info.ruleNameRequired'))
      return
    }
    if (ruleForm.ruleType === 'quantity') {
      if (!ruleForm.unitName.trim()) {
        toast.warning(t('bill:info.unitNameRequired'))
        return
      }
      if (!ruleForm.unitPrice || ruleForm.unitPrice <= 0) {
        toast.warning(t('bill:info.unitPricePositive'))
        return
      }
    } else if (!ruleForm.costTypeId) {
      toast.warning(t('bill:info.costTypeRequired'))
      return
    }
    setRuleSaving(true)
    const payload: Record<string, unknown> = {
      billId,
      name: ruleForm.name.trim(),
      ruleType: ruleForm.ruleType,
      unitName: ruleForm.unitName.trim(),
      unitPrice: ruleForm.unitPrice,
      costTypeId: ruleForm.costTypeId,
    }
    const res = ruleForm.id
      ? await billtype.editOverviewRule({ ...payload, id: ruleForm.id })
      : await billtype.createOverviewRule(payload)
    setRuleSaving(false)
    if (res.retCode !== 0) toast.error(res.message)
    else {
      setRuleOpen(false)
      toast.success(ruleForm.id ? t('common:status.editSuccess') : t('common:status.addSuccess'))
      void load()
    }
  }

  async function loadYearly(rule: RuleItem) {
    setYearlyLoading(true)
    const res = await billtype.getOverviewRuleYearlyList({ billId, ruleId: rule.id })
    setYearlyLoading(false)
    if (res.retCode !== 0) toast.error(res.message)
    else setYearlyList((res.data as YearlyRow[]) || [])
  }

  async function openYearly(rule: RuleItem) {
    setYearlyRule(rule)
    setYearlyForm({
      year: dayjs().year(),
      quantity: 0,
      belongUserId: members[0]?.id || '',
    })
    setYearlyOpen(true)
    await loadYearly(rule)
  }

  async function saveYearly() {
    if (!yearlyRule) return
    if (!yearlyForm.year) {
      toast.warning(t('bill:info.yearRequired'))
      return
    }
    if (yearlyForm.quantity < 0) {
      toast.warning(t('bill:info.quantityNonNegative'))
      return
    }
    setYearlySaving(true)
    const res = await billtype.saveOverviewRuleYearly({
      billId,
      ruleId: yearlyRule.id,
      year: yearlyForm.year,
      quantity: yearlyForm.quantity,
      belongUserId: yearlyForm.belongUserId || null,
    })
    setYearlySaving(false)
    if (res.retCode !== 0) toast.error(res.message)
    else {
      toast.success(t('common:status.saveSuccess'))
      await loadYearly(yearlyRule)
    }
  }

  function renderTypeList(kind: 'cost' | 'income', list: TypeItem[]) {
    return (
      <div className="type-list">
        {list.map((item) => (
          <div key={item.id} className="type-item">
            {editingId === item.id ? (
              <>
                <Input
                  size="small"
                  className="edit-input"
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  onPressEnter={() => void confirmEdit(item, kind)}
                />
                <Button type="primary" size="small" onClick={() => void confirmEdit(item, kind)}>{t('common:actions.confirm')}</Button>
                <Button size="small" onClick={() => { setEditingId(''); setEditingName('') }}>{t('common:actions.cancel')}</Button>
              </>
            ) : (
              <>
                <Switch
                  size="small"
                  checked={!item.hidden}
                  checkedChildren={t('common:actions.show')}
                  unCheckedChildren={t('common:actions.hide')}
                  loading={togglingId === item.id}
                  onChange={() => void toggleType(item, kind)}
                />
                <span className="type-name">{displayCatalogName(item, locale)}</span>
                <div className="type-actions">
                  <Button type="link" size="small" onClick={() => { setEditingId(item.id); setEditingName(item.name) }}>{t('common:actions.edit')}</Button>
                  {isSystemType(item.id, kind) ? (
                    <Tag>{t('bill:info.systemType')}</Tag>
                  ) : (
                    <Button type="link" size="small" danger onClick={() => removeType(item, kind)}>{t('common:actions.delete')}</Button>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
        <div className="type-item add-row">
          <Input
            size="small"
            className="edit-input"
            placeholder={kind === 'cost' ? t('bill:info.newCostPlaceholder') : t('bill:info.newIncomePlaceholder')}
            value={kind === 'cost' ? newCost : newIncome}
            onChange={(e) => (kind === 'cost' ? setNewCost(e.target.value) : setNewIncome(e.target.value))}
            onPressEnter={() => void addType(kind)}
          />
          <Button type="primary" size="small" disabled={!(kind === 'cost' ? newCost : newIncome).trim()} onClick={() => void addType(kind)}>
            {t('common:actions.add')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <Modal
        title={t('bill:info.title')}
        open={open}
        onCancel={() => onOpenChange(false)}
        footer={null}
        width={800}
        destroyOnHidden
      >
        {isCreator ? (
          <>
            <div className="bill-name-row">
              <span className="bill-name-label">{t('bill:info.billName')}</span>
              <Form.Item className="bill-name-field" validateStatus={nameError ? 'error' : ''} help={nameError || undefined}>
                <Input value={name} maxLength={10} onChange={(e) => { setName(e.target.value); if (nameError) setNameError('') }} />
              </Form.Item>
              <Button type="primary" size="small" loading={nameSaving} onClick={() => void saveName()}>{t('common:actions.save')}</Button>
            </div>
            <Tabs activeKey={tab} onChange={setTab} items={[
              {
                key: 'members',
                label: t('bill:info.tabMembers'),
                children: members.length ? (
                  <div className="type-list">
                    {members.map((m) => (
                      <div key={m.id} className="type-item">
                        <span className="type-name">
                          {m.nickName || m.name}
                          {m.id === creator ? <span className="rule-meta">{t('bill:info.creator')}</span> : null}
                          {m.id !== creator && m.id === me ? <span className="rule-meta">{t('bill:info.me')}</span> : null}
                        </span>
                        {m.id !== creator && m.id !== me ? (
                          <Button type="link" size="small" danger onClick={() => removeMember(m)}>{t('bill:info.remove')}</Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : <div className="member-empty">{t('bill:info.noMembers')}</div>,
              },
              { key: 'costType', label: t('bill:info.tabCostType'), children: renderTypeList('cost', costTypes) },
              { key: 'incomeType', label: t('bill:info.tabIncomeType'), children: renderTypeList('income', incomeTypes) },
              {
                key: 'overviewRule',
                label: t('bill:info.tabRules'),
                children: (
                  <div className="type-list">
                    {rules.map((r) => (
                      <div key={r.id} className="type-item">
                        <Switch
                          size="small"
                          checked={r.enabled !== false}
                          checkedChildren={t('common:actions.enable')}
                          unCheckedChildren={t('common:actions.disable')}
                          loading={togglingId === r.id}
                          onChange={async () => {
                            setTogglingId(r.id)
                            const res = await billtype.toggleOverviewRule({ id: r.id, billId })
                            setTogglingId('')
                            if (res.retCode !== 0) toast.error(res.message)
                            else void load()
                          }}
                        />
                        <span className="type-name">
                          {r.name}
                          <span className="rule-meta">{formatRuleMeta(r)}</span>
                        </span>
                        <div className="type-actions">
                          {r.ruleType === 'quantity' ? (
                            <Button type="link" size="small" onClick={() => void openYearly(r)}>{t('bill:info.yearlyConfig')}</Button>
                          ) : null}
                          <Button type="link" size="small" onClick={() => { setRuleForm({
                            id: r.id,
                            name: r.name,
                            ruleType: r.ruleType || 'quantity',
                            unitName: r.unitName || '',
                            unitPrice: Number(r.unitPrice || 0) || 200,
                            costTypeId: r.costTypeId || '',
                          }); setRuleOpen(true) }}>{t('common:actions.edit')}</Button>
                          <Button
                            type="link"
                            size="small"
                            danger
                            onClick={() => {
                              Modal.confirm({
                                title: t('common:status.confirmDelete'),
                                content: t('bill:info.deleteRuleContent', { name: r.name }),
                                okText: t('common:actions.confirm'),
                                cancelText: t('common:actions.cancel'),
                                onOk: async () => {
                                  const res = await billtype.deleteOverviewRule({ id: r.id, billId })
                                  if (res.retCode !== 0) toast.error(res.message)
                                  else {
                                    toast.success(t('common:status.deleteSuccess'))
                                    void load()
                                  }
                                },
                              })
                            }}
                          >
                            {t('common:actions.delete')}
                          </Button>
                        </div>
                      </div>
                    ))}
                    <div className="type-item add-row">
                      <Button type="primary" size="small" onClick={() => { setRuleForm(emptyRule()); setRuleOpen(true) }}>{t('bill:info.addRule')}</Button>
                    </div>
                  </div>
                ),
              },
            ]}
            />
          </>
        ) : (
          <p>{t('bill:info.joinerNoAccess')}</p>
        )}
      </Modal>

      <Modal
        title={ruleForm.id ? t('bill:info.editRuleTitle') : t('bill:info.addRuleTitle')}
        open={ruleOpen}
        onCancel={() => setRuleOpen(false)}
        onOk={() => void saveRule()}
        confirmLoading={ruleSaving}
        okText={t('common:actions.confirm')}
        cancelText={t('common:actions.cancel')}
        width={460}
        destroyOnHidden
      >
        <div className="rule-form">
          <label>{t('bill:info.ruleName')}
            <Input value={ruleForm.name} placeholder={t('bill:info.ruleNamePlaceholder')} onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })} />
          </label>
          <label>{t('bill:info.ruleType')}
            <Select
              value={ruleForm.ruleType}
              style={{ width: '100%' }}
              onChange={(v) => setRuleForm({ ...ruleForm, ruleType: v })}
              options={[
                { value: 'quantity', label: t('bill:info.ruleTypeQuantity') },
                { value: 'cost_type', label: t('bill:info.ruleTypeCostType') },
              ]}
            />
          </label>
          {ruleForm.ruleType === 'quantity' ? (
            <>
              <label>{t('bill:info.unitName')}
                <Input value={ruleForm.unitName} placeholder={t('bill:info.unitNamePlaceholder')} onChange={(e) => setRuleForm({ ...ruleForm, unitName: e.target.value })} />
              </label>
              <label>{t('bill:info.unitPrice')}
                <InputNumber min={0.01} precision={2} style={{ width: '100%' }} value={ruleForm.unitPrice} onChange={(v) => setRuleForm({ ...ruleForm, unitPrice: Number(v || 0) })} />
              </label>
            </>
          ) : (
            <label>{t('bill:info.costType')}
              <Select
                value={ruleForm.costTypeId || undefined}
                placeholder={t('common:status.selectPlaceholder')}
                style={{ width: '100%' }}
                onChange={(v) => setRuleForm({ ...ruleForm, costTypeId: v })}
                options={costTypes.filter((t) => !t.hidden).map((t) => ({ value: t.id, label: t.name }))}
              />
            </label>
          )}
        </div>
      </Modal>

      <Modal
        title={t('bill:info.yearlyModalTitle', { name: yearlyRule?.name || '' })}
        open={yearlyOpen}
        onCancel={() => setYearlyOpen(false)}
        footer={<Button onClick={() => setYearlyOpen(false)}>{t('common:actions.close')}</Button>}
        width={680}
        destroyOnHidden
      >
        <div className="yearly-config-tip">
          {t('bill:info.yearlyIntro')}
        </div>
        <div className="yearly-inline-form">
          <label>{t('bill:info.year')}
            <InputNumber min={2000} max={2100} controls={false} value={yearlyForm.year} onChange={(v) => setYearlyForm({ ...yearlyForm, year: Number(v || 0) })} />
          </label>
          <label>{yearlyRule?.unitName ? t('bill:info.quantityWithUnit', { unit: yearlyRule.unitName }) : t('bill:info.quantity')}
            <InputNumber min={0} precision={2} value={yearlyForm.quantity} onChange={(v) => setYearlyForm({ ...yearlyForm, quantity: Number(v || 0) })} />
          </label>
          <label>{t('bill:info.belongUser')}
            <Select
              allowClear
              placeholder={t('bill:info.belongUserPlaceholder')}
              style={{ width: 120 }}
              value={yearlyForm.belongUserId || undefined}
              onChange={(v) => setYearlyForm({ ...yearlyForm, belongUserId: v || '' })}
              options={members.map((m) => ({ value: m.id, label: m.nickName || m.name }))}
            />
          </label>
          <Button type="primary" loading={yearlySaving} onClick={() => void saveYearly()}>{t('bill:info.saveConfig')}</Button>
        </div>
        <Table
          size="small"
          bordered
          rowKey="id"
          loading={yearlyLoading}
          dataSource={yearlyList}
          pagination={false}
          locale={{ emptyText: t('bill:info.yearlyEmpty') }}
          columns={[
            { title: t('bill:info.year'), dataIndex: 'year', width: 90, align: 'center', render: (v: number) => t('bill:info.yearDisplay', { year: v }) },
            {
              title: yearlyRule?.unitName ? t('bill:info.actualQtyWithUnit', { unit: yearlyRule.unitName }) : t('bill:info.actualQty'),
              dataIndex: 'quantity',
              width: 120,
              align: 'center',
              render: (v: number) => `${v} ${yearlyRule?.unitName || ''}`,
            },
            { title: t('bill:info.deductBelongUser'), dataIndex: 'belongUserName', width: 120, align: 'center', render: (v: string) => v || t('bill:info.unspecified') },
            {
              title: t('bill:info.estimatedDeduction'),
              align: 'right',
              render: (_: unknown, row: YearlyRow) => t('bill:info.estimatedAmount', { amount: (Number(row.quantity) * Number(yearlyRule?.unitPrice || 0)).toFixed(2) }),
            },
            {
              title: t('bill:info.operation'),
              width: 110,
              align: 'center',
              render: (_: unknown, row: YearlyRow) => (
                <>
                  <Button type="link" size="small" onClick={() => setYearlyForm({ year: row.year, quantity: row.quantity, belongUserId: row.belongUserId || '' })}>{t('common:actions.edit')}</Button>
                  <Button
                    type="link"
                    size="small"
                    danger
                    onClick={() => {
                      Modal.confirm({
                        title: t('common:status.confirmDelete'),
                        content: t('bill:info.deleteYearlyContent', { year: row.year }),
                        okText: t('common:actions.confirm'),
                        cancelText: t('common:actions.cancel'),
                        onOk: async () => {
                          const res = await billtype.deleteOverviewRuleYearly({ id: row.id, billId })
                          if (res.retCode !== 0) toast.error(res.message)
                          else {
                            toast.success(t('common:status.deleteSuccess'))
                            if (yearlyRule) await loadYearly(yearlyRule)
                          }
                        },
                      })
                    }}
                  >
                    {t('common:actions.delete')}
                  </Button>
                </>
              ),
            },
          ]}
        />
      </Modal>
    </>
  )
}
