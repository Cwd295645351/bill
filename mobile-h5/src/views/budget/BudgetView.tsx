import { displayCatalogName, displayCatalogText, getCurrentLocale } from '@/i18n'
import { useTranslation } from 'react-i18next'
import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { AssistantNavAction } from '@/components/assistant/AssistantNavAction'
import { Button, Dialog, Empty, Input, List, NavBar, Picker, Popup, Toast } from 'antd-mobile'
import BookTabBar from '@/components/BookTabBar'
import BudgetPieChart from '@/components/charts/BudgetPieChart'
import { useBillDetailQuery } from '@/queries/bills'
import {
  useBudgetAddMutation,
  useBudgetDeleteMutation,
  useBudgetEditMutation,
  useBudgetListQuery,
} from '@/queries/budget'
import type { BudgetDetail } from '@/api/budget'
import { budgetTone } from '@/utils/budget-tone'

export default function BudgetView() {
  const { t, i18n } = useTranslation('budget')
  const locale = i18n.language === 'en-US' ? 'en-US' : 'zh-CN'
  const { id } = useParams()
  const billId = String(id || '')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [year] = useState(() => {
    const parsed = Number(searchParams.get('year'))
    return Number.isInteger(parsed) && parsed >= 1900 && parsed <= 2100 ? parsed : new Date().getFullYear()
  })

  const { data, error, isFetching, refetch } = useBudgetListQuery(billId, year)
  const addMutation = useBudgetAddMutation(billId, year)
  const editMutation = useBudgetEditMutation(billId, year)
  const deleteMutation = useBudgetDeleteMutation(billId, year)

  const [showAdd, setShowAdd] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [showTypePicker, setShowTypePicker] = useState(false)
  const [addTypeId, setAddTypeId] = useState('')
  const [addTypeName, setAddTypeName] = useState('')
  const [addMoney, setAddMoney] = useState('')
  const [editId, setEditId] = useState('')
  const [editTypeName, setEditTypeName] = useState('')
  const [editMoney, setEditMoney] = useState('')

  const typesQuery = useBillDetailQuery(billId, showAdd)
  const saving = addMutation.isPending || editMutation.isPending
  const loadError = !billId ? t('missingBill') : error ? error.message || t('loadFailed') : ''

  const totalBudget = Number(data?.totalBudget || 0)
  const totalCost = Number(data?.currCost || 0)
  const details = useMemo(() => (Array.isArray(data?.details) ? data.details : []), [data])

  const cards = useMemo(
    () => details.map((item) => ({ ...item, displayName: displayCatalogText(item.costTypeName, item.costTypeNameEn, locale), tone: budgetTone(item.cost, item.budget) })),
    [details, locale],
  )

  const pieSlices = useMemo(
    () => details.map((d) => ({ name: displayCatalogText(d.costTypeName, d.costTypeNameEn, locale), value: Number(d.budget) || 0 })),
    [details, locale],
  )

  const typeColumns = useMemo(() => {
    const used = new Set(details.map((d) => d.costTypeId))
    const costTypes = (typesQuery.data?.costTypes || []) as { id: string; name: string; nameEn?: string | null; hidden?: boolean }[]
    return costTypes
      .filter((ct) => !ct.hidden && !used.has(ct.id))
      .map((ct) => ({ label: displayCatalogName(ct, locale), value: ct.id }))
  }, [details, typesQuery.data, locale])

  function formatMoney(n: number) {
    return Math.abs(Number(n) || 0).toLocaleString(getCurrentLocale(), {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  }

  /** 顶部汇总：过万缩写为「万」，对齐原型 aShort */
  function shortMoney(n: number) {
    const abs = Math.abs(Number(n) || 0)
    if (abs < 10000) return formatMoney(abs)
    const wan = Math.round(abs / 100) / 100
    if (locale === 'en-US') {
      if (abs >= 1_000_000) return (abs / 1_000_000).toFixed(2).replace(/\.00$/, '') + 'M'
      return (abs / 1_000).toFixed(1).replace(/\.0$/, '') + 'k'
    }
    return (Math.abs(wan - Math.round(wan)) < 0.001 ? String(Math.round(wan)) : wan.toFixed(2)) + '万'
  }

  function yearRange() {
    return {
      beginDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
    }
  }

  function onCardClick(item: BudgetDetail) {
    const { beginDate, endDate } = yearRange()
    const query = new URLSearchParams({
      billId,
      type: '1',
      costTypeId: item.costTypeId,
      beginDate,
      endDate,
      autoSearch: '1',
    })
    navigate(`/record/search?${query.toString()}`)
  }

  function openAdd() {
    setAddTypeId('')
    setAddTypeName('')
    setAddMoney('')
    setShowAdd(true)
  }

  function onPickType(value: (string | number | null)[]) {
    const picked = String(value[0] || '')
    const opt = typeColumns.find((t) => String(t.value) === picked)
    if (opt) {
      setAddTypeId(String(opt.value))
      setAddTypeName(String(opt.label))
    }
    setShowTypePicker(false)
  }

  async function saveAdd() {
    if (!addTypeId) {
      Toast.show(t('selectTypeRequired'))
      return
    }
    const money = Number(addMoney)
    if (!(money > 0)) {
      Toast.show(t('amountPositive'))
      return
    }
    const res = await addMutation.mutateAsync({ billId, date: year, costTypeId: addTypeId, money })
    if (res.retCode === 0) {
      Toast.show(t('addSuccess'))
      setShowAdd(false)
    } else {
      Toast.show(res.message || t('addFailed'))
    }
  }

  function openEdit(item: BudgetDetail) {
    setEditId(item.id)
    setEditTypeName(displayCatalogText(item.costTypeName, item.costTypeNameEn, locale))
    setEditMoney(String(item.budget))
    setShowEdit(true)
  }

  async function saveEdit() {
    const money = Number(editMoney)
    if (!(money > 0)) {
      Toast.show(t('amountPositive'))
      return
    }
    const res = await editMutation.mutateAsync({ id: editId, billId, date: year, money })
    if (res.retCode === 0) {
      Toast.show(t('saved'))
      setShowEdit(false)
    } else {
      Toast.show(res.message || t('saveFailed'))
    }
  }

  async function openDelete(item: BudgetDetail) {
    const ok = await Dialog.confirm({
      title: t('deleteTitle'),
      confirmText: t('common:confirm'),
      cancelText: t('common:cancel'),
    })
    if (!ok) return
    const res = await deleteMutation.mutateAsync({ id: item.id, billId, date: year })
    if (res.retCode === 0) {
      Toast.show(t('deleted'))
    } else {
      Toast.show(res.message || t('deleteFailed'))
    }
  }

  return (
    <div className="page budget-page">
      <NavBar onBack={() => navigate(-1)} right={<AssistantNavAction billId={billId} />}>{t('title')}</NavBar>

      {loadError ? (
        <div className="page-pad">
          <Empty description={loadError} />
          <div className="retry">
            <Button size="small" color="primary" onClick={() => void refetch()}>
              {t('common:retry')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="budget-main">
          <div className="budget-head">
            <div className="a-hero">
              <div className="label">{t('yearLabel', { year })}</div>
              <div className="split">
                <div>
                  <div className="k">{t('annualBudget')}</div>
                  <div className="v">{shortMoney(totalBudget)}</div>
                </div>
                <div>
                  <div className="k">{t('annualExpense')}</div>
                  <div className="v">{shortMoney(totalCost)}</div>
                </div>
              </div>
              <div className="a-fx">{t('hint')}</div>
            </div>

            {details.length ? (
              <div className="a-card">
                <h3>{t('ratioTitle')}</h3>
                <BudgetPieChart slices={pieSlices} />
              </div>
            ) : null}
          </div>

          <div className="budget-list">
            {!isFetching && !details.length ? <Empty description={t('emptyYear')} /> : null}

            {cards.map((item) => (
              <div key={item.id} className="b-card" onClick={() => onCardClick(item)}>
                <div className="a-top">
                  <span className="type">{item.displayName}</span>
                  <span className="a-note">{item.tone.label}</span>
                </div>
                <div className="b-meta">
                  <span>{t('budgetLabel')} {formatMoney(item.budget)}</span>
                  <span>
                    {t('spentLabel')}{' '}
                    <span className={item.tone.rate >= 1 ? 'cost' : undefined}>{formatMoney(item.cost)}</span>
                  </span>
                </div>
                <div className="b-line">
                  <i style={{ width: `${item.tone.widthPercent}%`, background: item.tone.color }} />
                </div>
                <div
                  className="b-ops"
                  onClick={(e) => {
                    e.stopPropagation()
                  }}
                >
                  <button type="button" className="edit" onClick={() => openEdit(item)}>
                    {t('common:edit')}
                  </button>
                  <button type="button" className="del" onClick={() => void openDelete(item)}>
                    {t('common:delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="a-foot">
            <button type="button" className="primary" onClick={openAdd}>
              {t('addBudget')}
            </button>
          </div>
        </div>
      )}

      <BookTabBar billId={billId} active="budget" />

      <Popup
        visible={showAdd}
        onMaskClick={() => setShowAdd(false)}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="budget-sheet">
          <div className="sheet-bar">
            <button type="button" className="cancel" onClick={() => setShowAdd(false)}>
              {t('common:cancel')}
            </button>
            <div className="sheet-title">{t('addBudget')}</div>
            <button type="button" className="confirm" disabled={saving} onClick={() => void saveAdd()}>
              {t('common:save')}
            </button>
          </div>
          <List>
            <List.Item
              extra={addTypeName || t('selectPlaceholder')}
              arrow
              onClick={() => setShowTypePicker(true)}
            >
              {t('costType')}
            </List.Item>
            <List.Item extra={<Input type="number" value={addMoney} onChange={setAddMoney} placeholder={t('amountPlaceholder')} clearable />}>
              {t('amount')}
            </List.Item>
          </List>
          <div className="hint">{t('addHint')}</div>
        </div>
      </Popup>

      <Picker
        title={t('costType')}
        columns={[typeColumns]}
        visible={showTypePicker}
        onClose={() => setShowTypePicker(false)}
        onConfirm={onPickType}
        onCancel={() => setShowTypePicker(false)}
      />

      <Popup
        visible={showEdit}
        onMaskClick={() => setShowEdit(false)}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="budget-sheet">
          <div className="sheet-bar">
            <button type="button" className="cancel" onClick={() => setShowEdit(false)}>
              {t('common:cancel')}
            </button>
            <div className="sheet-title">{t('editBudget')}</div>
            <button type="button" className="confirm" disabled={saving} onClick={() => void saveEdit()}>
              {t('common:save')}
            </button>
          </div>
          <List>
            <List.Item extra={editTypeName}>{t('costType')}</List.Item>
            <List.Item extra={<Input type="number" value={editMoney} onChange={setEditMoney} placeholder={t('amountPlaceholder')} clearable />}>
              {t('amount')}
            </List.Item>
          </List>
        </div>
      </Popup>

      <style>{`
        .budget-page {
          display: flex;
          flex-direction: column;
          height: 100vh;
          overflow: hidden;
          background: #f6f5f2;
          box-sizing: border-box;
          padding-bottom: calc(50px + env(safe-area-inset-bottom));
        }
        .budget-page .adm-nav-bar { flex: none; background: #fff; }
        .budget-main { flex: 1; min-height: 0; display: flex; flex-direction: column; }
        .budget-head { flex: none; }
        .budget-list {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
          padding-bottom: 8px;
          box-sizing: border-box;
        }
        .budget-page .a-hero {
          margin: 4px 12px 10px;
          padding: 16px 16px 14px;
          color: #fff;
          background: linear-gradient(135deg, #1f6f5b, #3d8b74);
          border-radius: 12px;
        }
        .budget-page .a-hero .label { font-size: 12px; opacity: 0.85; }
        .budget-page .a-hero .split { display: flex; margin-top: 12px; }
        .budget-page .a-hero .split > div { flex: 1; }
        .budget-page .a-hero .k { font-size: 12px; opacity: 0.8; }
        .budget-page .a-hero .v { margin-top: 2px; font-size: 16px; font-weight: 600; }
        .budget-page .a-fx { margin-top: 10px; font-size: 11px; line-height: 1.4; opacity: 0.85; }
        .budget-page .a-card { margin: 0 12px 10px; padding: 12px; background: #fff; border-radius: 10px; }
        .budget-page .a-card h3 { margin: 0 0 12px; font-size: 15px; font-weight: 600; }
        .budget-page .b-card {
          box-sizing: border-box;
          width: calc(100% - 24px);
          margin: 0 12px 10px;
          padding: 12px;
          background: #fff;
          border-radius: 10px;
          text-align: left;
        }
        .budget-page .a-top {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
          width: 100%;
          text-align: left;
        }
        .budget-page .type { flex: none; color: inherit; font-size: 15px; font-weight: 600; text-align: left; }
        .budget-page .a-note { margin: 0; color: #999; font-size: 12px; line-height: 1.5; }
        .budget-page .b-meta {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
          margin-top: 8px;
          color: #999;
          font-size: 12px;
          line-height: 1.5;
        }
        .budget-page .b-meta .cost { color: #c2413a; }
        .budget-page .b-line {
          height: 8px;
          margin: 6px 0 10px;
          overflow: hidden;
          background: #f2f3f5;
          border-radius: 4px;
        }
        .budget-page .b-line i { display: block; height: 100%; border-radius: 4px; }
        .budget-page .b-ops { display: flex; gap: 8px; justify-content: flex-end; }
        .budget-page .b-ops button {
          flex: 1;
          max-width: 88px;
          height: 28px;
          padding: 0 10px;
          font-size: 12px;
          border: none;
          border-radius: 14px;
        }
        .budget-page .b-ops .edit { color: #1f6f5b; background: #e7f3ef; }
        .budget-page .b-ops .del { width: auto; min-width: 0; color: #c2413a; background: #f8eeec; }
        .budget-page .a-foot {
          flex: none;
          display: flex;
          gap: 8px;
          padding: 8px 12px;
          background: #fff;
          box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.04);
        }
        .budget-page .a-foot .primary {
          flex: 1;
          height: 40px;
          color: #fff;
          font-size: 14px;
          background: #1f6f5b;
          border: none;
          border-radius: 20px;
        }
        .budget-sheet { padding-bottom: 16px; }
        .budget-sheet .sheet-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 16px;
        }
        .budget-sheet .sheet-title { font-weight: 600; }
        .budget-sheet .cancel, .budget-sheet .confirm {
          border: none;
          background: transparent;
          color: #1f6f5b;
          font-size: 15px;
        }
        .budget-sheet .cancel { color: #999; }
        .budget-sheet .hint { padding: 8px 16px 0; color: #999; font-size: 12px; line-height: 1.5; }
        .budget-page .retry { display: flex; justify-content: center; margin-top: 12px; }
      `}</style>
    </div>
  )
}
