import AssetDatePicker from './AssetDatePicker'
import { useTranslation } from 'react-i18next'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Dialog, NavBar, Popup } from 'antd-mobile'
import { assetApi, type AssetPayload, type AssetRow } from '@/api/asset'
import { useAssetViewStore } from '@/stores/asset-view'
import { useAssetMembersQuery, useAssetMutations, useAssetStatsQuery } from '@/queries/asset'
import { dayStamp, getAssetTypes, getCurrencies, getFourTypes, labelOf, todayText } from '@/utils/asset-format'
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
  const { t } = useTranslation('asset')
  const assetTypes = getAssetTypes()
  const fourTypes = getFourTypes()
  const currencies = getCurrencies()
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
  const memberName = members.find((item) => item.id === form.memberId)?.name || t('selectPlaceholder')
  const hint = form.id && unchanged
    ? t('form.hintUnchanged')
    : form.id
      ? t('form.hintChanged')
      : form.type === 'debt'
        ? t('form.hintDebt')
        : insured
          ? t('form.hintInsurance')
          : t('form.hintDefault')
  const pickTitle = { member: t('form.memberLabel'), type: t('form.typeLabel'), four: t('form.fourLabel'), currency: t('form.currencyLabel') }[pickKind]
  const pickOptions = useMemo(() => {
    if (pickKind === 'member') return members.map((item) => ({ value: item.id, label: item.name }))
    if (pickKind === 'type') return assetTypes
    if (pickKind === 'four') return fourTypes
    return currencies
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
    if (!members.length) return setError(t('form.errors.addMemberFirst'))
    if (!form.name.trim()) return setError(t('form.errors.nameRequired'))
    if (!form.memberId) return setError(t('form.errors.memberRequired'))
    if (form.latestAmount.trim() === '' || !Number.isFinite(Number(form.latestAmount)) || Number(form.latestAmount) < 0) {
      return setError(t('form.errors.amountInvalid'))
    }
    if (form.type !== 'debt' && !form.fourMoneyType) return setError(t('form.errors.fourRequired'))
    if (form.fourMoneyType === 'insurance' && form.annualPremium !== '' && Number(form.annualPremium) < 0) {
      return setError(t('form.errors.premiumInvalid'))
    }
    if (!form.id && !form.date) return setError(t('form.errors.dateRequired'))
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
    if (res.retCode !== 0) return setError(res.message || t('form.errors.saveFailed'))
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
    if (res.retCode !== 0) setError(res.message || t('form.errors.deleteFailed'))
    else navigate(-1)
  }

  async function askDelete() {
    const ok = await Dialog.confirm({
      title: t('form.deleteTitle'),
      content: t('form.deleteContent'),
      confirmText: t('common:confirm'),
      cancelText: t('common:cancel'),
    })
    if (!ok) return
    await remove()
  }

  const memberError = membersQuery.isError ? (membersQuery.error as Error).message || t('overview.noAccess') : ''

  return (
    <div className="asset-screen">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>{form.id ? t('form.editTitle') : t('form.addTitle')}</NavBar>
      </div>
      {memberError ? <p className="a-hint warn">{memberError}</p> : null}
      {membersQuery.isLoading ? <p className="a-hint">{t('loading')}</p> : null}
      {!membersQuery.isLoading && !members.length ? (
        <p className="a-hint">
          {t('form.noMembersHint')}
          <button type="button" className="a-link" onClick={() => navigate(`/bill/${billId}/asset/members`)}>
            {t('form.goAddMember')}
          </button>
        </p>
      ) : !membersQuery.isLoading ? (
        <>
          <div className="panel">
            <div className="field">
              <label>{t('form.nameLabel')}</label>
              <input value={form.name} placeholder={t('form.namePlaceholder')} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} />
            </div>
            <button type="button" className="cell" onClick={() => openPick('member')}>
              <span className="grow">{t('form.memberLabel')}</span>
              <span className="val">{memberName}</span>
              <span className="arrow">›</span>
            </button>
            <button type="button" className="cell" onClick={() => openPick('type')}>
              <span className="grow">{t('form.typeLabel')}</span>
              <span className="val">{labelOf(assetTypes, form.type)}</span>
              <span className="arrow">›</span>
            </button>
            {form.type !== 'debt' ? (
              <button type="button" className="cell" onClick={() => openPick('four')}>
                <span className="grow">{t('form.fourLabel')}</span>
                <span className="val">{labelOf(fourTypes, form.fourMoneyType)}</span>
                <span className="arrow">›</span>
              </button>
            ) : null}
            {form.id ? (
              <div className="cell">
                <span className="grow">{t('form.currencyLabel')}</span>
                <span className="val">{labelOf(currencies, form.currency)}</span>
              </div>
            ) : (
              <button type="button" className="cell" onClick={() => openPick('currency')}>
                <span className="grow">{t('form.currencyLabel')}</span>
                <span className="val">{labelOf(currencies, form.currency)}</span>
                <span className="arrow">›</span>
              </button>
            )}
            <div className="field">
              <label>{insured ? t('form.cashValueLabel') : t('form.amountLabel')}</label>
              <input
                value={amountShown}
                inputMode="decimal"
                placeholder={insured ? t('form.cashValuePlaceholder') : t('form.amountPlaceholder')}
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
                <label>{t('form.dateLabel')}</label>
                <AssetDatePicker value={form.date} max={today} title={t('form.dateLabel')} onChange={(v) => setForm((prev) => ({ ...prev, date: v }))} />
              </div>
            ) : null}
            {insured ? (
              <>
                <div className="field">
                  <label>{t('form.insuranceCategoryLabel')}</label>
                  <input
                    value={form.insuranceCategory}
                    placeholder={t('form.insuranceCategoryPlaceholder')}
                    onChange={(e) => setForm((prev) => ({ ...prev, insuranceCategory: e.target.value }))}
                  />
                </div>
                <div className="field">
                  <label>{t('form.annualPremiumLabel')}</label>
                  <input
                    value={premiumShown}
                    inputMode="decimal"
                    placeholder={t('form.optionalPlaceholder')}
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
              {t('form.deleteBtn')}
            </button>
          ) : null}
          <div className="submit-bar">
            <button type="button" className="ok" onClick={() => void save()}>
              {t('common:save')}
            </button>
          </div>
        </>
      ) : null}
      <Popup bodyClassName="asset-sheet" visible={picking} onMaskClick={() => setPicking(false)} position="bottom" bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setPicking(false)}>
            {t('common:cancel')}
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
