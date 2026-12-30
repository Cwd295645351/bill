import AssetDatePicker from './AssetDatePicker'
import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Dialog, InfiniteScroll, NavBar, Popup } from 'antd-mobile'
import { useQueryClient } from '@tanstack/react-query'
import type { AssetRecordItem, AssetRow } from '@/api/asset'
import { assetApi } from '@/api/asset'
import { useAssetViewStore } from '@/stores/asset-view'
import { assetKeys, useAssetMutations, useAssetRecordsQuery, useAssetStatsQuery } from '@/queries/asset'
import { dayStamp, getAssetTypes, getCurrencies, getFourTypes, labelOf, moneyText, stampDay, todayText } from '@/utils/asset-format'
import './asset.css'

export default function RecordsView() {
  const { t } = useTranslation('asset')
  const assetTypes = getAssetTypes()
  const fourTypes = getFourTypes()
  const currencies = getCurrencies()
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const billId = id
  const assetId = searchParams.get('assetId') || ''
  const view = useAssetViewStore()
  const statsQuery = useAssetStatsQuery(billId)
  const mutations = useAssetMutations(billId)
  useAssetRecordsQuery(assetId, 1)

  const asset: AssetRow | null = (() => {
    const stats = statsQuery.data
    if (!stats) return null
    const rows = [...(stats.assetGroups || []), ...(stats.debtGroups || [])].flatMap((group) => group.assets)
    return rows.find((item) => item.id === assetId) || null
  })()

  const [list, setList] = useState<AssetRecordItem[]>([])
  const [total, setTotal] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [boot, setBoot] = useState(0)
  const [error, setError] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayText())
  const [editingId, setEditingId] = useState('')
  const [draftOpen, setDraftOpen] = useState(false)
  const pageRef = useRef(1)
  const latestId = list[0]?.id || ''

  useEffect(() => {
    view.bindBill(billId)
  }, [billId, view.bindBill])

  useEffect(() => {
    pageRef.current = 1
    setList([])
    setTotal(0)
    setHasMore(!!assetId)
    setError('')
    setBoot((n) => n + 1)
  }, [assetId])

  function money(value: number) {
    return moneyText(value, view.hideAmount)
  }

  function beginAdd() {
    setEditingId('')
    setAmount('')
    setDate(todayText())
    setDraftOpen(true)
  }

  function beginEdit(item: AssetRecordItem) {
    setEditingId(item.id)
    setAmount(String(item.amount))
    setDate(stampDay(item.date))
    setDraftOpen(true)
  }

  async function loadMore() {
    if (!assetId) {
      setHasMore(false)
      return
    }
    const page = pageRef.current
    try {
      const data = await qc.fetchQuery({
        queryKey: [...assetKeys.all, 'records', assetId, page],
        queryFn: async () => {
          const res = await assetApi.records(assetId, page)
          if (res.retCode !== 0) throw new Error(res.message || t('records.loadFailed'))
          return res.data
        },
      })
      const incoming = data?.list || []
      const nextTotal = data?.total || 0
      setTotal(nextTotal)
      setList((prev) => {
        const next = page === 1 ? incoming : prev.concat(incoming)
        setHasMore(next.length < nextTotal)
        return next
      })
      pageRef.current = page + 1
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t('records.loadFailed'))
      setHasMore(false)
    }
  }

  function reload() {
    pageRef.current = 1
    setList([])
    setTotal(0)
    setHasMore(!!assetId)
    setError('')
    setBoot((n) => n + 1)
    void qc.removeQueries({ queryKey: [...assetKeys.all, 'records', assetId] })
  }

  async function save() {
    if (amount.trim() === '' || Number(amount) < 0 || !Number.isFinite(Number(amount))) return setError(t('records.errors.amountInvalid'))
    if (!date) return setError(t('records.errors.dateRequired'))
    setError('')
    const res = await mutations.saveRecord.mutateAsync({
      data: { id: editingId || undefined, assetId, amount: Number(amount), date: dayStamp(date) },
      editing: !!editingId,
    })
    if (res.retCode !== 0) return setError(res.message || t('records.errors.saveFailed'))
    setEditingId('')
    setAmount('')
    setDate(todayText())
    setDraftOpen(false)
    reload()
  }

  async function remove(item: AssetRecordItem) {
    const ok = await Dialog.confirm({
      title: t('records.deleteTitle'),
      content: t('records.deleteContent'),
      confirmText: t('common:confirm'),
      cancelText: t('common:cancel'),
    })
    if (!ok) return
    if (total <= 1) return setError(t('records.errors.lastOneNoDelete'))
    const res = await mutations.deleteRecord.mutateAsync(item.id)
    if (res.retCode !== 0) setError(res.message || t('records.errors.deleteFailed'))
    else reload()
  }

  return (
    <div className="asset-screen sub">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>{t('records.title')}</NavBar>
      </div>
      {asset ? (
        <section className="a-card records-head">
          <div className="a-top">
            <span className="a-title">{asset.name}</span>
            <button
              type="button"
              className="a-link"
              style={{ margin: 0 }}
              onClick={() => navigate(`/bill/${billId}/asset/form?assetId=${encodeURIComponent(asset.id)}`)}
            >
              {t('records.editInfo')}
            </button>
          </div>
          <div className="a-note">
            {asset.memberName} · {labelOf(assetTypes, asset.type)}
            {asset.fourMoneyType ? ' · ' + labelOf(fourTypes, asset.fourMoneyType) : ''} · {labelOf(currencies, asset.currency)}
          </div>
          <div className="a-note">
            {t('records.summaryHint', { amount: money(asset.latestAmount) })}
          </div>
        </section>
      ) : null}
      {error ? <p className="a-hint warn">{error}</p> : null}
      <div className="a-group">
        {list.map((item) => (
          <div key={item.id} className="a-arow">
            <div className="grow">
              <div className="title">
                {stampDay(item.date)}
                {item.id === latestId ? t('records.currentTag') : ''}
              </div>
              <div className="a-sub">{money(item.amount)}</div>
            </div>
            <button type="button" className="a-link" style={{ margin: '0 8px 0 0' }} onClick={() => beginEdit(item)}>
              {t('records.modify')}
            </button>
            {total > 1 ? (
              <button type="button" className="a-link" style={{ margin: 0, color: '#c2413a' }} onClick={() => void remove(item)}>
                {t('common:delete')}
              </button>
            ) : null}
          </div>
        ))}
        <InfiniteScroll key={`${assetId}-${boot}`} loadMore={loadMore} hasMore={hasMore} />
      </div>
      <div className="a-foot">
        <button type="button" className="primary" onClick={beginAdd}>
          {t('records.addBtn')}
        </button>
      </div>
      <Popup bodyClassName="asset-sheet"
        visible={draftOpen}
        onMaskClick={() => setDraftOpen(false)}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setDraftOpen(false)}>
            {t('common:cancel')}
          </button>
          <div className="sheet-title">{editingId ? t('records.editSheetTitle') : t('records.addBtn')}</div>
          <button type="button" className="confirm" onClick={() => void save()}>
            {t('common:save')}
          </button>
        </div>
        <div className="field">
          <label>{t('records.amountLabel')}</label>
          <input value={amount} inputMode="decimal" onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="field">
          <label>{t('records.dateLabel')}</label>
          <AssetDatePicker value={date} title={t('records.dateLabel')} onChange={setDate} />
        </div>
        <div className="a-hint">{t('records.editHint')}</div>
      </Popup>
    </div>
  )
}
