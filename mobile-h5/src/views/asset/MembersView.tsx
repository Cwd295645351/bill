import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Dialog, NavBar, Popup } from 'antd-mobile'
import type { AssetMember } from '@/api/asset'
import { useAssetViewStore } from '@/stores/asset-view'
import { useAssetMembersQuery, useAssetMutations, useExchangeRateQuery } from '@/queries/asset'
import './asset.css'

export default function MembersView() {
  const { t } = useTranslation('asset')
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const billId = id
  const view = useAssetViewStore()
  const membersQuery = useAssetMembersQuery(billId)
  const rateQuery = useExchangeRateQuery(billId)
  const mutations = useAssetMutations(billId)
  const members = membersQuery.data || []
  const [name, setName] = useState('')
  const [nextName, setNextName] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [renameId, setRenameId] = useState('')
  const [error, setError] = useState('')
  const [hkd, setHkd] = useState('')
  const [usd, setUsd] = useState('')
  const [saved, setSaved] = useState(true)
  const rateNote = saved ? t('members.rateSavedNote') : t('members.rateUnsavedNote')

  useEffect(() => {
    view.bindBill(billId)
  }, [billId, view.bindBill])

  useEffect(() => {
    if (membersQuery.isError) setError((membersQuery.error as Error).message || t('overview.noAccess'))
  }, [membersQuery.isError, membersQuery.error])

  useEffect(() => {
    const rate = rateQuery.data
    if (!rate) return
    setHkd(String(rate.hkdRate ?? ''))
    setUsd(String(rate.usdRate ?? ''))
    setSaved(!!rate.saved)
  }, [rateQuery.data])

  async function add() {
    const text = name.trim()
    if (!text) return setError(t('members.errors.nameRequired'))
    if (members.some((item) => item.name === text)) return setError(t('members.errors.duplicateName'))
    const res = await mutations.addMember.mutateAsync(text)
    if (res.retCode !== 0) return setError(res.message || t('members.errors.addFailed'))
    setName('')
    setError('')
  }

  function openRename(item: AssetMember) {
    setRenameId(item.id)
    setNextName(item.name)
    setRenaming(true)
  }

  async function rename() {
    const text = nextName.trim()
    if (!text || members.some((item) => item.name === text && item.id !== renameId)) {
      setError(t('members.errors.duplicateName'))
      setRenaming(false)
      return
    }
    const res = await mutations.editMember.mutateAsync({ id: renameId, name: text })
    if (res.retCode !== 0) setError(res.message || t('members.errors.renameFailed'))
    setRenaming(false)
  }

  async function hide(item: AssetMember) {
    const ok = await Dialog.confirm({
      title: t('members.hideTitle'),
      content: t('members.hideContent'),
      confirmText: t('common:confirm'),
      cancelText: t('common:cancel'),
    })
    if (!ok) return
    const res = await mutations.hideMember.mutateAsync(item.id)
    if (res.retCode !== 0) return setError(res.message || t('members.errors.hideFailed'))
    if (view.memberId === item.id) view.setMemberId('')
  }

  async function saveRates() {
    if (!(Number(hkd) > 0) || !(Number(usd) > 0)) return setError(t('members.errors.rateInvalid'))
    const res = await mutations.saveExchangeRate.mutateAsync({ hkdRate: hkd, usdRate: usd })
    if (res.retCode !== 0) setError(res.message || t('members.errors.saveFailed'))
    else {
      setSaved(true)
      setError('')
    }
  }

  return (
    <div className="asset-screen">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>{t('members.title')}</NavBar>
      </div>
      <div className="panel">
        <div className="field">
          <label>{t('members.newMember')}</label>
          <input value={name} placeholder={t('members.newMemberPlaceholder')} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      <div style={{ padding: 12 }}>
        <button type="button" className="btn" onClick={() => void add()}>
          {t('members.addBtn')}
        </button>
      </div>
      {error ? <p className="a-hint warn">{error}</p> : null}
      <div className="a-group">
        {!members.length ? <div className="a-note" style={{ padding: 12 }}>{t('members.empty')}</div> : null}
        {members.map((item) => (
          <div key={item.id} className="a-arow">
            <span className="grow">{item.name}</span>
            {!item.linked ? (
              <button type="button" className="a-link" style={{ margin: '0 10px 0 0' }} onClick={() => openRename(item)}>
                {t('members.rename')}
              </button>
            ) : null}
            {!item.linked ? (
              <button type="button" className="a-link" style={{ margin: 0, color: '#c2413a' }} onClick={() => void hide(item)}>
                {t('members.hide')}
              </button>
            ) : null}
          </div>
        ))}
      </div>
      <div className="a-hint">
        {t('members.hint')}
      </div>
      <div className="panel">
        <div className="field">
          <label>{t('members.hkdLabel')}</label>
          <input value={hkd} inputMode="decimal" onChange={(e) => setHkd(e.target.value)} />
        </div>
        <div className="field">
          <label>{t('members.usdLabel')}</label>
          <input value={usd} inputMode="decimal" onChange={(e) => setUsd(e.target.value)} />
        </div>
      </div>
      <div className="a-hint">{rateNote}{t('members.rateHintSuffix')}</div>
      <div className="submit-bar">
        <button type="button" className="ok" onClick={() => void saveRates()}>
          {t('members.saveRates')}
        </button>
      </div>
      <Popup bodyClassName="asset-sheet" visible={renaming} onMaskClick={() => setRenaming(false)} position="bottom" bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setRenaming(false)}>
            {t('common:cancel')}
          </button>
          <div className="sheet-title">{t('members.rename')}</div>
          <button type="button" className="confirm" onClick={() => void rename()}>
            {t('common:confirm')}
          </button>
        </div>
        <div className="field">
          <label>{t('members.nameLabel')}</label>
          <input value={nextName} onChange={(e) => setNextName(e.target.value)} />
        </div>
      </Popup>
    </div>
  )
}
