import { useTranslation } from 'react-i18next'
import { useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router'
import { NavBar } from 'antd-mobile'
import type { AssetRow } from '@/api/asset'
import { useAssetViewStore } from '@/stores/asset-view'
import { useAssetMembersQuery, useFourMoneyQuery } from '@/queries/asset'
import { ASSET_COLORS, currencySymbol, memberBlocks, moneyText, percentText } from '@/utils/asset-format'
import './asset.css'

const keys = [
  { key: 'living', insurance: false },
  { key: 'steady', insurance: false },
  { key: 'longterm', insurance: false },
  { key: 'insurance', insurance: true },
]

export default function FourView() {
  const { t } = useTranslation('asset')
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const billId = id
  const view = useAssetViewStore()
  const membersQuery = useAssetMembersQuery(billId)
  const fourQuery = useFourMoneyQuery(billId, view.memberId || undefined)
  const members = membersQuery.data || []
  const data = fourQuery.data || null
  const hidden = view.hideAmount

  useEffect(() => {
    view.bindBill(billId)
  }, [billId, view.bindBill])

  useEffect(() => {
    if (view.memberId && members.length && !members.some((item) => item.id === view.memberId)) {
      view.setMemberId('')
    }
  }, [members, view.memberId, view.setMemberId])

  const base = keys.slice(0, 3).reduce((sum, item) => sum + (data?.[item.key]?.amount || 0), 0)
  const flex = keys.slice(0, 3).map((item) => {
    const amount = data?.[item.key]?.amount || 0
    return { ...item, name: t(`fourTypes.${item.key}`), color: ASSET_COLORS[item.key], amount, percent: percentText(amount, base) }
  })
  const pie = flex.filter((item) => item.amount > 0)
  const pieGradient = useMemo(() => {
    let cursor = 0
    const total = pie.reduce((sum, item) => sum + item.amount, 0) || 1
    return `conic-gradient(${pie
      .map((item) => {
        const start = cursor
        cursor += (item.amount / total) * 100
        return `${item.color} ${start}% ${cursor}%`
      })
      .join(',')})`
  }, [pie])
  const rows = keys.map((item) => {
    const bucket = data?.[item.key]
    const assets = bucket?.assets || []
    const amount = bucket?.amount || 0
    return {
      ...item,
      title: item.insurance ? t('fourTypes.protection') : t(`fourTypes.${item.key}`),
      amount,
      count: bucket?.count || 0,
      empty: !bucket?.count,
      share: item.insurance ? t('four.notInThreeShare') : t('four.shareOfThree', { pct: percentText(amount, base) }),
      extra: item.insurance ? t('four.annualPremium', { amount: moneyText(bucket?.totalPremium || 0, hidden) }) : '',
      blocks: memberBlocks(assets),
    }
  })
  const error = fourQuery.isError ? (fourQuery.error as Error).message || t('four.loadFailed') : ''

  function money(value?: number | null) {
    return moneyText(value, hidden)
  }
  function fx(asset: AssetRow) {
    if (!asset.currency || asset.currency === 'CNY' || asset.rawAmount == null) return ''
    return currencySymbol(asset.currency) + money(asset.rawAmount)
  }
  function openRecords(assetRowId: string) {
    navigate(`/bill/${billId}/asset/records?assetId=${encodeURIComponent(assetRowId)}`)
  }

  return (
    <div className="asset-screen sub">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>{t('four.title')}</NavBar>
      </div>
      <div className="a-members">
        <button type="button" className={!view.memberId ? 'on' : ''} onClick={() => view.setMemberId('')}>
          {t('common:all')}
        </button>
        {members.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view.memberId === item.id ? 'on' : ''}
            onClick={() => view.setMemberId(item.id)}
          >
            {item.name}
          </button>
        ))}
        <button type="button" className="a-manage" onClick={() => navigate(`/bill/${billId}/asset/members`)}>
          {t('manage')}
        </button>
      </div>
      {error ? <p className="a-hint warn">{error}</p> : null}
      <section className="a-card">
        <span className="a-title">{t('four.compareTitle')}</span>
        <div className="a-note">{t('four.compareNote')}</div>
        {pie.length ? (
          <div className="a-pie">
            <div className="a-disk" style={{ background: pieGradient }} />
            <div className="a-legend">
              {flex.map((item) => (
                <div key={item.key}>
                  <i style={{ background: item.color }} />
                  <span>{item.name}</span>
                  <b>{item.percent}</b>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="a-note">{t('noData')}</div>
        )}
      </section>
      {rows.map((item) => (
        <section key={item.key} className="a-card">
          <div className="a-top">
            <span className="a-title">{item.title}</span>
            <b>{item.empty ? t('noData') : money(item.amount)}</b>
          </div>
          <div className="a-note">
            {t('four.countItems', { count: item.count })} · {item.share}
            {item.extra}
          </div>
          {item.blocks.length ? (
            item.blocks.map((block) => (
              <div key={block.name}>
                <div className="a-mhead">
                  <span className="grow">{block.name}</span>
                  <span>{money(block.amount)}</span>
                </div>
                {block.rows.map((assetRow) => (
                  <button key={assetRow.id} type="button" className="a-arow" onClick={() => openRecords(assetRow.id)}>
                    <span className="grow">
                      <span className="title">
                        {assetRow.name}
                        {item.insurance ? ' · ' + (assetRow.insuranceCategory || t('other')) : ''}
                      </span>
                    </span>
                    <span className="a-amt">
                      {money(assetRow.latestAmount)}
                      {fx(assetRow) ? <em>{fx(assetRow)}</em> : null}
                    </span>
                  </button>
                ))}
              </div>
            ))
          ) : (
            <div className="a-note">{t('noData')}</div>
          )}
        </section>
      ))}
    </div>
  )
}
