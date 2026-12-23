import { Modal, Button, Form, Input, InputNumber, Select, Switch, Table, Tabs, Tag } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useState } from 'react'
import * as billtype from '@/api/billtype'
import { editBill, getBillDetail, quitBill } from '@/api/bill'
import { queryClient } from '@/queries/client'
import { getUserInfo } from '@/session'
import { toast } from '@/utils/toast'
import '@/styles/pc-pages.css'

type TypeItem = { id: string; name: string; hidden?: boolean; isDel?: boolean }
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
      toast.error(res.message || '加载失败')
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
      setNameError('请输入账本名称')
      return
    }
    if (!/^[\u4e00-\u9fa5A-Za-z0-9_]{3,10}$/.test(next)) {
      setNameError('账本只能包含中文、英文、数字以及下划线，长度在3-10之间')
      return
    }
    setNameError('')
    setNameSaving(true)
    const res = await editBill({ id: billId, name: next })
    setNameSaving(false)
    if (res.retCode !== 0) toast.error(res.message ? `修改账本名称失败，${res.message}` : '改名失败')
    else {
      toast.success('账本名称已更新')
      void queryClient.invalidateQueries({ queryKey: ['bills'] })
    }
  }

  async function removeMember(member: Member) {
    if (member.id === me) {
      toast.error('不能移除自己')
      return
    }
    if (member.id === creator) {
      toast.error('不能移除账本创建者')
      return
    }
    Modal.confirm({
      title: '移除成员',
      content: `确定将「${member.nickName || member.name}」移出账本吗？`,
      okText: '确定',
      cancelText: '取消',
      onOk: async () => {
        const res = await quitBill({ id: billId, userId: member.id })
        if (res.retCode !== 0) toast.error(res.message || '移除失败')
        else {
          toast.success('已移除成员')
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
      toast.error(res.message || '添加失败')
      return
    }
    toast.success('添加成功')
    if (kind === 'cost') setNewCost('')
    else setNewIncome('')
    void load()
  }

  async function confirmEdit(item: TypeItem, kind: 'cost' | 'income') {
    const next = editingName.trim()
    if (!next) {
      toast.warning('名称不能为空')
      return
    }
    const api = kind === 'cost' ? billtype.editCostType : billtype.editIncomeType
    const res = await api({ id: item.id, billId, name: next })
    if (res.retCode !== 0) toast.error(res.message)
    else {
      setEditingId('')
      setEditingName('')
      toast.success('编辑成功')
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
      title: '确认删除',
      content: `确定删除类型「${item.name}」？删除后历史交易记录不受影响。`,
      okText: '确定',
      cancelText: '取消',
      onOk: async () => {
        const api = kind === 'cost' ? billtype.deleteCostType : billtype.deleteIncomeType
        const res = await api({ id: item.id, billId })
        if (res.retCode !== 0) toast.error(res.message)
        else {
          toast.success('删除成功')
          void load()
        }
      },
    })
  }

  function formatRuleMeta(item: RuleItem) {
    if (item.ruleType === 'quantity') {
      const unit = item.unitName || '单位'
      return `数量×单价 · ${Number(item.unitPrice || 0).toFixed(2)} 元/${unit}`
    }
    const typeName = costTypes.find((t) => t.id === item.costTypeId)?.name || item.costTypeId || '未选择'
    return `支出类型 · ${typeName}`
  }

  async function saveRule() {
    if (!ruleForm.name.trim()) {
      toast.warning('请输入规则名称')
      return
    }
    if (ruleForm.ruleType === 'quantity') {
      if (!ruleForm.unitName.trim()) {
        toast.warning('请输入单位名称')
        return
      }
      if (!ruleForm.unitPrice || ruleForm.unitPrice <= 0) {
        toast.warning('单价必须为正数')
        return
      }
    } else if (!ruleForm.costTypeId) {
      toast.warning('请选择支出类型')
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
      toast.success(ruleForm.id ? '编辑成功' : '添加成功')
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
      toast.warning('请输入年份')
      return
    }
    if (yearlyForm.quantity < 0) {
      toast.warning('数量不能为负')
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
      toast.success('保存成功')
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
                <Button type="primary" size="small" onClick={() => void confirmEdit(item, kind)}>确定</Button>
                <Button size="small" onClick={() => { setEditingId(''); setEditingName('') }}>取消</Button>
              </>
            ) : (
              <>
                <Switch
                  size="small"
                  checked={!item.hidden}
                  checkedChildren="显示"
                  unCheckedChildren="隐藏"
                  loading={togglingId === item.id}
                  onChange={() => void toggleType(item, kind)}
                />
                <span className="type-name">{item.name}</span>
                <div className="type-actions">
                  <Button type="link" size="small" onClick={() => { setEditingId(item.id); setEditingName(item.name) }}>编辑</Button>
                  {isSystemType(item.id, kind) ? (
                    <Tag>系统类型</Tag>
                  ) : (
                    <Button type="link" size="small" danger onClick={() => removeType(item, kind)}>删除</Button>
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
            placeholder={kind === 'cost' ? '输入新支出类型名称' : '输入新收入类型名称'}
            value={kind === 'cost' ? newCost : newIncome}
            onChange={(e) => (kind === 'cost' ? setNewCost(e.target.value) : setNewIncome(e.target.value))}
            onPressEnter={() => void addType(kind)}
          />
          <Button type="primary" size="small" disabled={!(kind === 'cost' ? newCost : newIncome).trim()} onClick={() => void addType(kind)}>
            添加
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <Modal
        title="账本信息"
        open={open}
        onCancel={() => onOpenChange(false)}
        footer={null}
        width={800}
        destroyOnHidden
      >
        {isCreator ? (
          <>
            <div className="bill-name-row">
              <span className="bill-name-label">账本名称</span>
              <Form.Item className="bill-name-field" validateStatus={nameError ? 'error' : ''} help={nameError || undefined}>
                <Input value={name} maxLength={10} onChange={(e) => { setName(e.target.value); if (nameError) setNameError('') }} />
              </Form.Item>
              <Button type="primary" size="small" loading={nameSaving} onClick={() => void saveName()}>保存</Button>
            </div>
            <Tabs activeKey={tab} onChange={setTab} items={[
              {
                key: 'members',
                label: '成员',
                children: members.length ? (
                  <div className="type-list">
                    {members.map((m) => (
                      <div key={m.id} className="type-item">
                        <span className="type-name">
                          {m.nickName || m.name}
                          {m.id === creator ? <span className="rule-meta">创建者</span> : null}
                          {m.id !== creator && m.id === me ? <span className="rule-meta">我</span> : null}
                        </span>
                        {m.id !== creator && m.id !== me ? (
                          <Button type="link" size="small" danger onClick={() => removeMember(m)}>移除</Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : <div className="member-empty">暂无成员</div>,
              },
              { key: 'costType', label: '支出类型', children: renderTypeList('cost', costTypes) },
              { key: 'incomeType', label: '收入类型', children: renderTypeList('income', incomeTypes) },
              {
                key: 'overviewRule',
                label: '概览规则',
                children: (
                  <div className="type-list">
                    {rules.map((r) => (
                      <div key={r.id} className="type-item">
                        <Switch
                          size="small"
                          checked={r.enabled !== false}
                          checkedChildren="启用"
                          unCheckedChildren="停用"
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
                            <Button type="link" size="small" onClick={() => void openYearly(r)}>年度配置</Button>
                          ) : null}
                          <Button type="link" size="small" onClick={() => { setRuleForm({
                            id: r.id,
                            name: r.name,
                            ruleType: r.ruleType || 'quantity',
                            unitName: r.unitName || '',
                            unitPrice: Number(r.unitPrice || 0) || 200,
                            costTypeId: r.costTypeId || '',
                          }); setRuleOpen(true) }}>编辑</Button>
                          <Button
                            type="link"
                            size="small"
                            danger
                            onClick={() => {
                              Modal.confirm({
                                title: '确认删除',
                                content: `确定删除规则「${r.name}」？删除后概览将不再应用该扣减。`,
                                okText: '确定',
                                cancelText: '取消',
                                onOk: async () => {
                                  const res = await billtype.deleteOverviewRule({ id: r.id, billId })
                                  if (res.retCode !== 0) toast.error(res.message)
                                  else {
                                    toast.success('删除成功')
                                    void load()
                                  }
                                },
                              })
                            }}
                          >
                            删除
                          </Button>
                        </div>
                      </div>
                    ))}
                    <div className="type-item add-row">
                      <Button type="primary" size="small" onClick={() => { setRuleForm(emptyRule()); setRuleOpen(true) }}>添加规则</Button>
                    </div>
                  </div>
                ),
              },
            ]}
            />
          </>
        ) : (
          <p>加入者看不到账本信息入口。</p>
        )}
      </Modal>

      <Modal
        title={ruleForm.id ? '编辑概览规则' : '新增概览规则'}
        open={ruleOpen}
        onCancel={() => setRuleOpen(false)}
        onOk={() => void saveRule()}
        confirmLoading={ruleSaving}
        okText="确定"
        cancelText="取消"
        width={460}
        destroyOnHidden
      >
        <div className="rule-form">
          <label>规则名称
            <Input value={ruleForm.name} placeholder="如：香港天数、社保" onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })} />
          </label>
          <label>规则类型
            <Select
              value={ruleForm.ruleType}
              style={{ width: '100%' }}
              onChange={(v) => setRuleForm({ ...ruleForm, ruleType: v })}
              options={[
                { value: 'quantity', label: '数量 × 单价扣减' },
                { value: 'cost_type', label: '指定支出类型扣减' },
              ]}
            />
          </label>
          {ruleForm.ruleType === 'quantity' ? (
            <>
              <label>单位名称
                <Input value={ruleForm.unitName} placeholder="如：天" onChange={(e) => setRuleForm({ ...ruleForm, unitName: e.target.value })} />
              </label>
              <label>单价
                <InputNumber min={0.01} precision={2} style={{ width: '100%' }} value={ruleForm.unitPrice} onChange={(v) => setRuleForm({ ...ruleForm, unitPrice: Number(v || 0) })} />
              </label>
            </>
          ) : (
            <label>支出类型
              <Select
                value={ruleForm.costTypeId || undefined}
                placeholder="请选择"
                style={{ width: '100%' }}
                onChange={(v) => setRuleForm({ ...ruleForm, costTypeId: v })}
                options={costTypes.filter((t) => !t.hidden).map((t) => ({ value: t.id, label: t.name }))}
              />
            </label>
          )}
        </div>
      </Modal>

      <Modal
        title={`${yearlyRule?.name || ''} - 年度天数与归属人配置`}
        open={yearlyOpen}
        onCancel={() => setYearlyOpen(false)}
        footer={<Button onClick={() => setYearlyOpen(false)}>关闭</Button>}
        width={680}
        destroyOnHidden
      >
        <div className="yearly-config-tip">
          配置各年份的实际数量（如香港天数）与扣减归属人。年度收支对账与概览分账将按年份自动读取对应数据。
        </div>
        <div className="yearly-inline-form">
          <label>年份
            <InputNumber min={2000} max={2100} controls={false} value={yearlyForm.year} onChange={(v) => setYearlyForm({ ...yearlyForm, year: Number(v || 0) })} />
          </label>
          <label>{yearlyRule?.unitName ? `数量(${yearlyRule.unitName})` : '数量'}
            <InputNumber min={0} precision={2} value={yearlyForm.quantity} onChange={(v) => setYearlyForm({ ...yearlyForm, quantity: Number(v || 0) })} />
          </label>
          <label>归属人
            <Select
              allowClear
              placeholder="选择归属人"
              style={{ width: 120 }}
              value={yearlyForm.belongUserId || undefined}
              onChange={(v) => setYearlyForm({ ...yearlyForm, belongUserId: v || '' })}
              options={members.map((m) => ({ value: m.id, label: m.nickName || m.name }))}
            />
          </label>
          <Button type="primary" loading={yearlySaving} onClick={() => void saveYearly()}>保存配置</Button>
        </div>
        <Table
          size="small"
          bordered
          rowKey="id"
          loading={yearlyLoading}
          dataSource={yearlyList}
          pagination={false}
          locale={{ emptyText: '暂无年度配置数据，请在上方添加' }}
          columns={[
            { title: '年份', dataIndex: 'year', width: 90, align: 'center', render: (v: number) => `${v} 年` },
            {
              title: yearlyRule?.unitName ? `实际数量 (${yearlyRule.unitName})` : '实际数量',
              dataIndex: 'quantity',
              width: 120,
              align: 'center',
              render: (v: number) => `${v} ${yearlyRule?.unitName || ''}`,
            },
            { title: '扣减归属人', dataIndex: 'belongUserName', width: 120, align: 'center', render: (v: string) => v || '未指定' },
            {
              title: '扣减金额预估',
              align: 'right',
              render: (_: unknown, row: YearlyRow) => `${(Number(row.quantity) * Number(yearlyRule?.unitPrice || 0)).toFixed(2)} 元`,
            },
            {
              title: '操作',
              width: 110,
              align: 'center',
              render: (_: unknown, row: YearlyRow) => (
                <>
                  <Button type="link" size="small" onClick={() => setYearlyForm({ year: row.year, quantity: row.quantity, belongUserId: row.belongUserId || '' })}>编辑</Button>
                  <Button
                    type="link"
                    size="small"
                    danger
                    onClick={() => {
                      Modal.confirm({
                        title: '确认删除',
                        content: `确定删除 ${row.year} 年的配置吗？`,
                        okText: '确定',
                        cancelText: '取消',
                        onOk: async () => {
                          const res = await billtype.deleteOverviewRuleYearly({ id: row.id, billId })
                          if (res.retCode !== 0) toast.error(res.message)
                          else {
                            toast.success('删除成功')
                            if (yearlyRule) await loadYearly(yearlyRule)
                          }
                        },
                      })
                    }}
                  >
                    删除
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
