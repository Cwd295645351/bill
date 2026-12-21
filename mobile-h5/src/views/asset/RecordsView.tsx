import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Dialog, InfiniteScroll, NavBar, Popup } from 'antd-mobile'
import { useQueryClient } from '@tanstack/react-query'
import type { AssetRecordItem, AssetRow } from '@/api/asset'
import { assetApi } from '@/api/asset'
import { useAssetViewStore } from '@/stores/asset-view'
import { assetKeys, useAssetMutations, useAssetRecordsQuery, useAssetStatsQuery } from '@/queries/asset'
import { ASSET_TYPES, CURRENCIES, FOUR_TYPES, dayStamp, labelOf, moneyText, stampDay, todayText } from '@/utils/asset-format'
import './asset.css'

export default function RecordsView() {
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
          if (res.retCode !== 0) throw new Error(res.message || '盘点没有加载出来')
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
      setError(e instanceof Error ? e.message : '盘点没有加载出来')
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
    if (amount.trim() === '' || Number(amount) < 0 || !Number.isFinite(Number(amount))) return setError('盘点金额不能小于 0')
    if (!date) return setError('请填写盘点日')
    setError('')
    const res = await mutations.saveRecord.mutateAsync({
      data: { id: editingId || undefined, assetId, amount: Number(amount), date: dayStamp(date) },
      editing: !!editingId,
    })
    if (res.retCode !== 0) return setError(res.message || '没有保存')
    setEditingId('')
    setAmount('')
    setDate(todayText())
    setDraftOpen(false)
    reload()
  }

  async function remove(item: AssetRecordItem) {
    try {
      await Dialog.confirm({ title: '删除盘点', content: '删除后不能恢复。' })
    } catch {
      return
    }
    if (total <= 1) return setError('只剩一条盘点，不能删除')
    const res = await mutations.deleteRecord.mutateAsync(item.id)
    if (res.retCode !== 0) setError(res.message || '没有删除')
    else reload()
  }

  return (
    <div className="asset-screen">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>盘点</NavBar>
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
              编辑资料
            </button>
          </div>
          <div className="a-note">
            {asset.memberName} · {labelOf(ASSET_TYPES, asset.type)}
            {asset.fourMoneyType ? ' · ' + labelOf(FOUR_TYPES, asset.fourMoneyType) : ''} · {labelOf(CURRENCIES, asset.currency)}
          </div>
          <div className="a-note">
            只列出实际盘点。当前 {money(asset.latestAmount)}，取日期最新的一条。改盘点日或金额都写回这一条，不会另添。只剩一条时不能删除。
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
                {item.id === latestId ? ' · 当前' : ''}
              </div>
              <div className="a-sub">{money(item.amount)}</div>
            </div>
            <button type="button" className="a-link" style={{ margin: '0 8px 0 0' }} onClick={() => beginEdit(item)}>
              修改
            </button>
            {total > 1 ? (
              <button type="button" className="a-link" style={{ margin: 0, color: '#c2413a' }} onClick={() => void remove(item)}>
                删除
              </button>
            ) : null}
          </div>
        ))}
        <InfiniteScroll key={`${assetId}-${boot}`} loadMore={loadMore} hasMore={hasMore} />
      </div>
      <div className="a-foot">
        <button type="button" className="primary" onClick={beginAdd}>
          记一笔盘点
        </button>
      </div>
      <Popup
        visible={draftOpen}
        onMaskClick={() => setDraftOpen(false)}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setDraftOpen(false)}>
            取消
          </button>
          <div className="sheet-title">{editingId ? '修改这一条' : '记一笔盘点'}</div>
          <button type="button" className="confirm" onClick={() => void save()}>
            保存
          </button>
        </div>
        <div className="field">
          <label>金额</label>
          <input value={amount} inputMode="decimal" onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="field">
          <label>盘点日</label>
          <input value={date} type="date" onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="a-hint">改的是选中的这一条，不会另添。</div>
      </Popup>
    </div>
  )
}
