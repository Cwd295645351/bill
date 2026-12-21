import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Dialog, NavBar, Popup } from 'antd-mobile'
import { assetApi, type AssetPayload, type AssetRow } from '@/api/asset'
import { useAssetViewStore } from '@/stores/asset-view'
import { useAssetMembersQuery, useAssetMutations, useAssetStatsQuery } from '@/queries/asset'
import { ASSET_TYPES, CURRENCIES, FOUR_TYPES, dayStamp, labelOf, todayText } from '@/utils/asset-format'
import './asset.css'

type PickKind = 'member' | 'type' | 'four' | 'currency'

const emptyForm = {
  id: '',
  name: '',
  memberId: '',
  type: 'living',
  fourMoneyType: 'living',
  currency: 'CNY',
  latestAmount: '',
  date: todayText(),
  insuranceCategory: '',
  annualPremium: '',
}

export default function FormView() {
  const { id = '' } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const billId = id
  const assetId = searchParams.get('assetId') || ''
  const view = useAssetViewStore()
  const membersQuery = useAssetMembersQuery(billId)
  const statsQuery = useAssetStatsQuery(billId)
  const mutations = useAssetMutations(billId)
  const members = membersQuery.data || []
  const [error, setError] = useState('')
  const [origin, setOrigin] = useState<number | null>(null)
  const [kept, setKept] = useState({ channel: '', turnaroundCycle: 'T+0' })
  const [form, setForm] = useState(emptyForm)
  const [amountOpen, setAmountOpen] = useState(false)
  const [premiumOpen, setPremiumOpen] = useState(false)
  const [picking, setPicking] = useState(false)
  const [pickKind, setPickKind] = useState<PickKind>('member')
  const filledRef = useRef('')
  const today = todayText()

  useEffect(() => {
    view.bindBill(billId)
  }, [billId, view.bindBill])

  useEffect(() => {
    if (view.memberId && members.length && !members.some((item) => item.id === view.memberId)) {
      view.setMemberId('')
    }
    setForm((prev) => {
      if (!prev.memberId || !members.some((item) => item.id === prev.memberId)) {
        return { ...prev, memberId: view.memberId || members[0]?.id || '' }
      }
      return prev
    })
  }, [members, view.memberId, view.setMemberId])

  useEffect(() => {
    if (!assetId || !statsQuery.data || filledRef.current === assetId) return
    const rows = [...(statsQuery.data.assetGroups || []), ...(statsQuery.data.debtGroups || [])].flatMap((group) => group.assets)
    const row = rows.find((item) => item.id === assetId)
    if (row) {
      fill(row)
      filledRef.current = assetId
    }
  }, [assetId, statsQuery.data])

  const maskSaved = view.hideAmount && !!form.id
  const amountShown = maskSaved && !amountOpen ? '****' : form.latestAmount
  const premiumShown = maskSaved && form.annualPremium !== '' && !premiumOpen ? '****' : form.annualPremium
  const unchanged = !!form.id && origin != null && Number(form.latestAmount) === origin
  const insured = form.type !== 'debt' && form.fourMoneyType === 'insurance'
  const memberName = members.find((item) => item.id === form.memberId)?.name || '请选择'
  const hint = form.id && unchanged
    ? '金额没有变化，这次不会新增盘点。币种登记后不能修改。'
    : form.id
      ? '金额有变化时，会在今天追加一条盘点，原来的盘点不动。币种登记后不能修改。'
      : form.type === 'debt'
        ? '类型为负债时计入总负债，不计入总资产，也不选四笔钱。盘点日可以改成补记的那一天。'
        : insured
          ? '现金价值不要填保额。保障计入总资产。盘点日可以改成补记的那一天。'
          : '金额不能小于 0。盘点日可以改成补记的那一天，保存后留下这一条。'
  const pickTitle = { member: '成员', type: '资产属性', four: '四笔钱', currency: '币种' }[pickKind]
  const pickOptions = useMemo(() => {
    if (pickKind === 'member') return members.map((item) => ({ value: item.id, label: item.name }))
    if (pickKind === 'type') return ASSET_TYPES
    if (pickKind === 'four') return FOUR_TYPES
    return CURRENCIES
  }, [pickKind, members])
  const pickCurrent =
    pickKind === 'member' ? form.memberId : pickKind === 'type' ? form.type : pickKind === 'four' ? form.fourMoneyType : form.currency

  function fill(row: AssetRow) {
    setForm({
      id: row.id,
      name: row.name,
      memberId: row.memberId,
      type: row.type,
      fourMoneyType: row.fourMoneyType || 'living',
      currency: row.currency || 'CNY',
      latestAmount: String(row.rawAmount ?? row.latestAmount ?? ''),
      date: today,
      insuranceCategory: row.insuranceCategory || '',
      annualPremium: row.annualPremium == null ? '' : String(row.annualPremium),
    })
    setOrigin(Number(row.rawAmount ?? row.latestAmount))
    setKept({ channel: row.channel || '', turnaroundCycle: row.turnaroundCycle || 'T+0' })
  }

  function openPick(kind: PickKind) {
    setPickKind(kind)
    setPicking(true)
  }

  function choosePick(value: string) {
    setForm((prev) => {
      if (pickKind === 'member') return { ...prev, memberId: value }
      if (pickKind === 'type') return { ...prev, type: value }
      if (pickKind === 'four') return { ...prev, fourMoneyType: value }
      return { ...prev, currency: value }
    })
    setPicking(false)
  }

  async function save() {
    if (!members.length) return setError('请先添加资产成员')
    if (!form.name.trim()) return setError('名称不能为空')
    if (!form.memberId) return setError('请选择成员')
    if (form.latestAmount.trim() === '' || !Number.isFinite(Number(form.latestAmount)) || Number(form.latestAmount) < 0) {
      return setError('当前金额不能小于 0，也不能留空')
    }
    if (form.type !== 'debt' && !form.fourMoneyType) return setError('请选择四笔钱')
    if (form.fourMoneyType === 'insurance' && form.annualPremium !== '' && Number(form.annualPremium) < 0) {
      return setError('年交保费不能小于 0')
    }
    if (!form.id && !form.date) return setError('请填写盘点日')
    setError('')
    const payload: AssetPayload = {
      id: form.id || undefined,
      name: form.name.trim(),
      billId,
      memberId: form.memberId,
      type: form.type,
      fourMoneyType: form.type === 'debt' ? '' : form.fourMoneyType,
      latestAmount: Number(form.latestAmount),
      currency: form.currency,
      insuranceCategory: form.fourMoneyType === 'insurance' && form.type !== 'debt' ? form.insuranceCategory : '',
      annualPremium: form.fourMoneyType === 'insurance' && form.type !== 'debt' ? form.annualPremium : '',
    }
    if (form.id) {
      payload.channel = kept.channel
      payload.turnaroundCycle = kept.turnaroundCycle
    }
    // 仅当前金额变化才新增盘点；币种保存后不能再改（编辑态不传改币种入口）
    const res = form.id ? await mutations.editAsset.mutateAsync(payload) : await mutations.addAsset.mutateAsync(payload)
    if (res.retCode !== 0) return setError(res.message || '没有保存')
    if (!form.id && form.date !== today) {
      const created = res.data as { id?: string } | null
      const createdId = created?.id || ''
      if (createdId) {
        const page = await assetApi.records(createdId, 1)
        const first = page.data?.list?.[0]
        if (first) {
          await mutations.saveRecord.mutateAsync({
            data: { id: first.id, assetId: createdId, amount: Number(form.latestAmount), date: dayStamp(form.date) },
            editing: true,
          })
        }
      }
    }
    navigate(-1)
  }

  async function remove() {
    const res = await mutations.deleteAsset.mutateAsync(form.id)
    if (res.retCode !== 0) setError(res.message || '没有删除')
    else navigate(-1)
  }

  async function askDelete() {
    try {
      await Dialog.confirm({
        title: '删除这笔资产',
        content: '删除后，这笔资产和全部盘点不再出现。',
      })
    } catch {
      return
    }
    await remove()
  }

  const memberError = membersQuery.isError ? (membersQuery.error as Error).message || '无权查看该账本' : ''

  return (
    <div className="asset-screen">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>{form.id ? '编辑资产' : '登记资产'}</NavBar>
      </div>
      {memberError ? <p className="a-hint warn">{memberError}</p> : null}
      {membersQuery.isLoading ? <p className="a-hint">加载中</p> : null}
      {!membersQuery.isLoading && !members.length ? (
        <p className="a-hint">
          还没有资产成员。请先添加成员，不能保存没有归属的资产。
          <button type="button" className="a-link" onClick={() => navigate(`/bill/${billId}/asset/members`)}>
            去添加
          </button>
        </p>
      ) : !membersQuery.isLoading ? (
        <>
          <div className="panel">
            <div className="field">
              <label>名称</label>
              <input value={form.name} placeholder="例如工资卡" onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} />
            </div>
            <button type="button" className="cell" onClick={() => openPick('member')}>
              <span className="grow">成员</span>
              <span className="val">{memberName}</span>
              <span className="arrow">›</span>
            </button>
            <button type="button" className="cell" onClick={() => openPick('type')}>
              <span className="grow">资产属性</span>
              <span className="val">{labelOf(ASSET_TYPES, form.type)}</span>
              <span className="arrow">›</span>
            </button>
            {form.type !== 'debt' ? (
              <button type="button" className="cell" onClick={() => openPick('four')}>
                <span className="grow">四笔钱</span>
                <span className="val">{labelOf(FOUR_TYPES, form.fourMoneyType)}</span>
                <span className="arrow">›</span>
              </button>
            ) : null}
            {form.id ? (
              <div className="cell">
                <span className="grow">币种</span>
                <span className="val">{labelOf(CURRENCIES, form.currency)}</span>
              </div>
            ) : (
              <button type="button" className="cell" onClick={() => openPick('currency')}>
                <span className="grow">币种</span>
                <span className="val">{labelOf(CURRENCIES, form.currency)}</span>
                <span className="arrow">›</span>
              </button>
            )}
            <div className="field">
              <label>{insured ? '现金价值' : '当前金额'}</label>
              <input
                value={amountShown}
                inputMode="decimal"
                placeholder={insured ? '不要填保额' : '不能小于 0'}
                onFocus={() => setAmountOpen(true)}
                onBlur={() => setAmountOpen(false)}
                onChange={(e) => {
                  if (e.target.value === '****') return
                  setForm((prev) => ({ ...prev, latestAmount: e.target.value }))
                }}
              />
            </div>
            {!form.id ? (
              <div className="field">
                <label>盘点日</label>
                <input value={form.date} type="date" max={today} onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))} />
              </div>
            ) : null}
            {insured ? (
              <>
                <div className="field">
                  <label>险种</label>
                  <input
                    value={form.insuranceCategory}
                    placeholder="不填则归入其他"
                    onChange={(e) => setForm((prev) => ({ ...prev, insuranceCategory: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label>年交保费</label>
                  <input
                    value={premiumShown}
                    inputMode="decimal"
                    placeholder="可选"
                    onFocus={() => setPremiumOpen(true)}
                    onBlur={() => setPremiumOpen(false)}
                    onChange={(e) => {
                      if (e.target.value === '****') return
                      setForm((prev) => ({ ...prev, annualPremium: e.target.value }))
                    }}
                  />
                </div>
              </>
            ) : null}
          </div>
          <div className={`a-hint${form.type === 'debt' ? ' warn' : ''}`}>{hint}</div>
          {error ? <p className="a-hint warn">{error}</p> : null}
          {form.id ? (
            <button type="button" className="danger" onClick={() => void askDelete()}>
              删除这笔资产
            </button>
          ) : null}
          <div className="submit-bar">
            <button type="button" className="ok" onClick={() => void save()}>
              保存
            </button>
          </div>
        </>
      ) : null}
      <Popup visible={picking} onMaskClick={() => setPicking(false)} position="bottom" bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setPicking(false)}>
            取消
          </button>
          <div className="sheet-title">{pickTitle}</div>
          <span />
        </div>
        <div className="sheet-list">
          {pickOptions.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`sheet-item${item.value === pickCurrent ? ' on' : ''}`}
              onClick={() => choosePick(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </Popup>
    </div>
  )
}
