import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button, Form, InputNumber, Modal, Select } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/i18n'
import { displayCatalogName } from '@/i18n/preset-catalog'
import * as echarts from 'echarts'
import { toast } from '@/utils/toast'
import { useBillDetail } from '@/queries/bills'
import { useBudgetList, useBudgetMutations } from '@/queries/budget'
import { billTabPath } from '@/session'
import '@/styles/pc-pages.css'

type Search = { year?: number }

export const Route = createFileRoute('/layout/bill/$billId/budget')({
  validateSearch: (s: Record<string, unknown>): Search => {
    const year = Number(s.year)
    return Number.isInteger(year) && year >= 1900 && year <= 2100 ? { year } : {}
  },
  component: BudgetPage,
})

const PIE_COLORS = ['#1f6f5b', '#3d8b74', '#c4893a', '#c2413a', '#6b7280', '#1f7a4d', '#8a6a3b', '#4d6b62']

function costColor(percent: number) {
  if (percent < 0.25) return '#1f7a4d'
  if (percent < 0.5) return '#3d8b74'
  if (percent < 0.75) return '#c4893a'
  if (percent < 0.9) return '#c2413a'
  return '#9b2c22'
}

function BudgetPage() {
  const { t } = useTranslation(['budget', 'common'])
  const locale = useLocale()
  const { billId } = Route.useParams()
  const navigate = useNavigate()
  const search = Route.useSearch()
  const year = search.year || dayjs().year()
  const q = useBudgetList(billId, year)
  const mut = useBudgetMutations(billId)
  const bill = useBillDetail(billId).data as any
  const types = ((bill?.costTypes || []) as { id: string; name: string; nameEn?: string | null; hidden?: boolean }[]).filter((ct) => !ct.hidden)
  const yearRow = (q.data || {}) as { totalBudget?: number; currCost?: number; details?: any[] }
  const list = Array.isArray(yearRow.details) ? yearRow.details : []
  const [addForm] = Form.useForm()
  const [editForm] = Form.useForm()
  const [edit, setEdit] = useState<any>(null)
  const pieRef = useRef<HTMLDivElement>(null)

  const moneyRules = [
    {
      validator(_: unknown, value: unknown) {
        if (value == null || value === '') return Promise.reject(new Error(t('budget:amountRequired')))
        if (!(Number(value) > 0)) return Promise.reject(new Error(t('budget:amountPositive')))
        return Promise.resolve()
      },
    },
  ]

  useEffect(() => {
    if (!pieRef.current) return
    const chart = echarts.init(pieRef.current)
    chart.setOption({
      title: {
        text: t('budget:chartTitle'),
        left: 'center',
        top: 40,
        textStyle: { fontSize: 14, fontWeight: 600, color: '#1f2430' },
      },
      tooltip: { trigger: 'item', formatter: '{b}: {c}({d}%)' },
      legend: {
        orient: 'horizontal',
        type: 'scroll',
        bottom: 100,
        left: 'center',
        textStyle: { color: '#6b7280' },
      },
      color: PIE_COLORS,
      series: [{
        name: t('budget:chartSeriesName'),
        type: 'pie',
        radius: '30%',
        data: list.map((item: any) => ({ value: item.budget, name: displayCatalogName({ name: item.costTypeName, nameEn: item.costTypeNameEn }, locale) })),
        emphasis: { itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.5)' } },
      }],
    }, true)
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart.dispose()
    }
  }, [list, locale, t])

  async function addBudget() {
    try {
      const values = await addForm.validateFields()
      const res = await mut.add.mutateAsync({ costTypeId: values.costTypeId, money: values.money, date: year })
      if (res.retCode !== 0) toast.error(res.message ? t('budget:addFailedWithMsg', { message: res.message }) : t('budget:addFailed'))
      else {
        toast.success(t('budget:addSuccess'))
        addForm.resetFields()
      }
    } catch {
      return
    }
  }

  async function saveEdit() {
    if (!edit) return
    try {
      const values = await editForm.validateFields()
      const res = await mut.edit.mutateAsync({ id: edit.id, money: values.money, date: year })
      if (res.retCode !== 0) toast.error(res.message ? t('budget:editFailedWithMsg', { message: res.message }) : t('budget:editFailed'))
      else {
        toast.success(t('budget:editSuccess'))
        setEdit(null)
      }
    } catch {
      return
    }
  }

  return (
    <div className="pc-budget">
      <aside className="side">
        <div className="total">
          <div className="label">{t('budget:annualBudget')}</div>
          <div className="num">{Number(yearRow.totalBudget || 0).toFixed(2)}</div>
        </div>
        <div className="total is-expense">
          <div className="label">{t('budget:annualExpense')}</div>
          <div className="num">{Number(yearRow.currCost || 0).toFixed(2)}</div>
        </div>
        <div ref={pieRef} className="budget-pie" />
        <div className="add-box">
          <div className="title">{t('budget:addTitle')}</div>
          <Form form={addForm} layout="vertical" size="small" onFinish={() => void addBudget()}>
            <Form.Item name="costTypeId" label={t('budget:costType')} rules={[{ required: true, message: t('budget:costTypeRequired') }]}>
              <Select
                placeholder={t('common:status.selectPlaceholder')}
                allowClear
                showSearch
                optionFilterProp="label"
                options={types.map((ct) => ({ value: ct.id, label: displayCatalogName(ct, locale) }))}
              />
            </Form.Item>
            <Form.Item name="money" label={t('budget:amount')} rules={moneyRules}>
              <InputNumber style={{ width: '100%' }} controls={false} min={0} precision={2} step={0.01} placeholder={t('budget:amountPlaceholder')} />
            </Form.Item>
            <Form.Item className="query-action">
              <Button type="primary" htmlType="submit" loading={mut.add.isPending}>{t('common:actions.save')}</Button>
            </Form.Item>
          </Form>
        </div>
      </aside>
      <div className="cards">
        {list.map((item: any) => {
          const percent = item.budget ? Math.min(1, Number(item.cost || 0) / Number(item.budget)) : 0
          return (
            <div
              key={item.id}
              className="card"
              onClick={() => void navigate({ to: billTabPath(billId, 'record'), search: { costTypeId: item.costTypeId } })}
            >
              <div className="type">{displayCatalogName({ name: item.costTypeName, nameEn: item.costTypeNameEn }, locale)}</div>
              <div className="tips">{t('budget:budgetLabel', { value: Number(item.budget).toFixed(2) })}</div>
              <div className="line budget" />
              <div className="tips">{t('budget:costLabel', { value: Number(item.cost).toFixed(2) })}</div>
              <div className="line cost">
                <div style={{ height: '100%', width: `${percent * 100}%`, background: costColor(percent) }} />
              </div>
              <div className="operate" onClick={(e) => e.stopPropagation()}>
                <Button
                  type="primary"
                  size="small"
                  shape="circle"
                  icon={<EditOutlined />}
                  onClick={() => {
                    setEdit(item)
                    editForm.setFieldsValue({ money: Number(item.budget) })
                  }}
                />
                <Button
                  type="primary"
                  size="small"
                  danger
                  shape="circle"
                  icon={<DeleteOutlined />}
                  onClick={() => {
                    Modal.confirm({
                      title: t('budget:deleteConfirmTitle'),
                      content: t('budget:deleteConfirmContent'),
                      okText: t('common:actions.confirm'),
                      cancelText: t('common:actions.cancel'),
                      width: 380,
                      onOk: async () => {
                        const res = await mut.remove.mutateAsync({ id: item.id, date: year, billId })
                        if (res.retCode !== 0) toast.error(res.message ? t('budget:deleteFailedWithMsg', { message: res.message }) : t('budget:deleteFailed'))
                        else toast.success(t('budget:deleteSuccess'))
                      },
                    })
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
      <Modal
        title={t('budget:editTitle')}
        className="edit-budget-dialog"
        open={Boolean(edit)}
        onCancel={() => setEdit(null)}
        footer={null}
        width={400}
        destroyOnHidden
      >
        <Form form={editForm} layout="vertical" size="small" onFinish={() => void saveEdit()}>
          <Form.Item label={t('budget:costType')} required>
            <Select
              disabled
              value={edit?.costTypeId}
              options={types.map((ct) => ({ value: ct.id, label: displayCatalogName(ct, locale) }))}
            />
          </Form.Item>
          <Form.Item name="money" label={t('budget:amount')} rules={moneyRules}>
            <InputNumber style={{ width: '100%' }} controls={false} min={0} precision={2} step={0.01} placeholder={t('budget:amountPlaceholder')} />
          </Form.Item>
          <Form.Item className="query-action">
            <Button type="primary" htmlType="submit" loading={mut.edit.isPending}>
              {t('common:actions.save')}
            </Button>
            <Button onClick={() => setEdit(null)}>{t('common:actions.cancel')}</Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
