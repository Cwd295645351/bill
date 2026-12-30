import AssetDatePicker from './AssetDatePicker'
import { useTranslation } from 'react-i18next'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { AssistantNavAction } from '@/components/assistant/AssistantNavAction'
import { NavBar, Popup } from 'antd-mobile'
import BookTabBar from '@/components/BookTabBar'
import type { AssetGroup, AssetRow } from '@/api/asset'
import { useAssetViewStore } from '@/stores/asset-view'
import {
  useAssetMembersQuery,
  useAssetOverviewQuery,
  useAssetStatsQuery,
  useRetirePlanQuery,
} from '@/queries/asset'
import {
  ASSET_COLORS,
  changeClass,
  currencySymbol,
  dayLabel,
  deltaText,
  fixedAmount,
  memberBlocks,
  assetTypeLabel,
  moneyText,
  orderedGroups,
  percentText,
  shortText,
  signedText,
  todayText,
} from '@/utils/asset-format'
import LedgerCard from './LedgerCard'
import './asset.css'

export default function OverviewView() {
  const { t } = useTranslation('asset')
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const billId = id
  const view = useAssetViewStore()
  const memberId = view.memberId || undefined
  const membersQuery = useAssetMembersQuery(billId)
  const statsQuery = useAssetStatsQuery(billId, memberId)
  const overviewQuery = useAssetOverviewQuery(billId, memberId, view.compareDay || undefined)
  const retireQuery = useRetirePlanQuery({
    billId,
    memberId,
    incomeYears: 3,
    expenseYears: 3,
    skipIdle: '1',
  })
  const members = membersQuery.data || []
  const stats = statsQuery.data || null
  const overview = overviewQuery.data || null
  const retire = retireQuery.data || null
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [compareInput, setCompareInput] = useState('')
  const [compareOpen, setCompareOpen] = useState(false)
  const [compareError, setCompareError] = useState('')
  const today = todayText()

  useEffect(() => {
    // 进入资产时绑定账本；离开 /asset 后的 reset 由路由层 AssetResetWatcher 处理
    view.bindBill(billId)
  }, [billId, view.bindBill])

  useEffect(() => {
    if (view.memberId && members.length && !members.some((item) => item.id === view.memberId)) {
      view.setMemberId('')
    }
  }, [members, view.memberId, view.setMemberId])

  useEffect(() => {
    if (!view.compareDay) setCompareInput(overview?.defaultAsOf || '')
  }, [view.compareDay, overview?.defaultAsOf])

  const groups = useMemo(() => orderedGroups(stats), [stats])
  const empty = !groups.length
  const fixed = useMemo(() => fixedAmount(stats), [stats])
  const cardAsset = Math.max((overview?.assetAmount || 0) - (view.excludeFixed ? fixed : 0), 0)
  const cardNet = (overview?.netAmount || 0) - (view.excludeFixed ? fixed : 0)
  const assetBase = overview?.assetAmount || 0
  const debtBase = overview?.debtAmount || 0
  const hasBaseline = !!(view.compareDay || overview?.defaultAsOf)
  const compareDay = view.compareDay || overview?.defaultAsOf || ''
  const who = (() => {
    const name = members.find((item) => item.id === view.memberId)?.name
    return name ? t('overview.memberNetWorth', { name }) : t('overview.familyNetWorth')
  })()
  const compareNote = hasBaseline ? '' : t('overview.noBaselineNote')
  const rateLine = overview
    ? t('overview.rateLine', { hkd: moneyText(overview.hkdRate), usd: moneyText(overview.usdRate), unsaved: overview.ratesSaved ? '' : t('overview.rateUnsaved') })
    : ''
  const fourSlices = useMemo(() => {
    const rows = groups.flatMap((group) => group.assets).filter((row) => row.type !== 'debt')
    const names = [
      { key: 'living', name: t('fourTypes.living') },
      { key: 'steady', name: t('fourTypes.steady') },
      { key: 'longterm', name: t('fourTypes.longterm') },
    ]
    const slices = names.map((item) => ({
      ...item,
      color: ASSET_COLORS[item.name],
      amount: rows.filter((row) => row.fourMoneyType === item.key).reduce((sum, row) => sum + Number(row.latestAmount || 0), 0),
    }))
    const total = slices.reduce((sum, item) => sum + item.amount, 0)
    return slices.map((item) => ({ ...item, share: total ? `${(item.amount / total) * 100}%` : '0%', percent: percentText(item.amount, total) }))
  }, [groups])
  const fourTotal = fourSlices.reduce((sum, item) => sum + item.amount, 0)
  const retireBrief = (() => {
    const plan = retire?.plan
    const current = retire?.netWorth
    if (!plan) return t('overview.retireNoPlan')
    return t('overview.retireSummary', { target: shortText(plan.amount, view.hideAmount), current: shortText(current, view.hideAmount) })
  })()

  const loading = membersQuery.isLoading || statsQuery.isLoading || overviewQuery.isLoading
  const error = compareError
    ? compareError
    : membersQuery.isError
      ? (membersQuery.error as Error).message || t('overview.noAccess')
      : statsQuery.isError || overviewQuery.isError
        ? (statsQuery.error as Error)?.message || (overviewQuery.error as Error)?.message || t('overview.loadFailed')
        : ''

  function groupChange(group: AssetGroup) {
    return group.assets.reduce((sum, row) => sum + (Number(row.change) || 0), 0)
  }
  function fx(row: AssetRow) {
    if (!row.currency || row.currency === 'CNY' || row.rawAmount == null) return ''
    return currencySymbol(row.currency) + moneyText(row.rawAmount, view.hideAmount)
  }
  function go(path: string) {
    navigate(`/bill/${billId}/asset/${path}`)
  }
  function openRecords(assetId: string) {
    navigate(`/bill/${billId}/asset/records?assetId=${encodeURIComponent(assetId)}`)
  }
  function pickMember(idValue: string) {
    view.setMemberId(idValue)
    view.setCompareDay('')
  }
  function toggle(name: string) {
    setOpen((prev) => ({ ...prev, [name]: !prev[name] }))
  }
  function applyCompare() {
    if (compareInput && compareInput > today) {
      setCompareError(t('overview.compareAfterToday'))
      return
    }
    setCompareError('')
    view.setCompareDay(compareInput)
    setCompareOpen(false)
  }

  return (
    <div className="asset-screen">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate('/bills', { replace: true })} right={<AssistantNavAction billId={billId} />}>{t('title')}</NavBar>
      </div>
      <div className="a-members">
        <button type="button" className={!view.memberId ? 'on' : ''} onClick={() => pickMember('')}>
          {t('common:all')}
        </button>
        {members.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view.memberId === item.id ? 'on' : ''}
            onClick={() => pickMember(item.id)}
          >
            {item.name}
          </button>
        ))}
        <button type="button" className="a-manage" onClick={() => go('members')}>
          {t('manage')}
        </button>
      </div>
      {error ? <p className="a-hint warn">{error}</p> : null}
      {!error && loading ? <p className="a-hint">{t('loading')}</p> : null}
      {!error && !loading && empty ? (
        <>
          <div className="empty">
            <div className="illus" />
            {t('overview.emptyTitle')}
          </div>
          <div className="a-hint">{t('overview.emptyHint')}</div>
          <LedgerCard billId={billId} memberId={view.memberId} hidden={view.hideAmount} />
        </>
      ) : null}
      {!error && !loading && !empty ? (
        <>
          <section className="a-hero">
            <div className="a-hero-top">
              <div className="label">
                {who} · {view.excludeFixed ? t('overview.excludedFixed') : t('overview.includedFixed')}
              </div>
              <span className="a-hero-actions">
                <button
                  type="button"
                  className={`a-switch${view.hideAmount ? ' on' : ''}`}
                  onClick={() => view.setHideAmount(!view.hideAmount)}
                >
                  {view.hideAmount ? t('overview.showAmount') : t('overview.hideAmount')}
                </button>
                <button
                  type="button"
                  className={`a-switch${view.excludeFixed ? ' on' : ''}`}
                  onClick={() => view.setExcludeFixed(!view.excludeFixed)}
                >
                  {t('overview.excludeFixed')}
                </button>
              </span>
            </div>
            <div className="num">{signedText(cardNet, view.hideAmount)}</div>
            <div className="split">
              <div>
                <div className="k">{t('overview.totalAssets')}</div>
                <div className="v">{shortText(cardAsset, view.hideAmount)}</div>
              </div>
              <div>
                <div className="k">{t('overview.totalLiabilities')}</div>
                <div className="v">{shortText(overview?.debtAmount, view.hideAmount)}</div>
              </div>
            </div>
            <div className="a-fx">
              {t('overview.currencyNote', { rateLine })}
              {view.excludeFixed ? ' ' + t('overview.excludeFixedNote') : ''}
            </div>
          </section>
          <section className="a-card">
            <div className="a-top">
              <span className="a-title">{t('overview.vsDay', { day: dayLabel(compareDay) })}</span>
              <button type="button" className="a-link" style={{ margin: 0 }} onClick={() => setCompareOpen(true)}>
                {t('overview.changeCompareDay')}
              </button>
            </div>
            <div className="a-note">
              {t('overview.totalAssets')}{' '}
              <span className={`a-change ${changeClass(hasBaseline ? overview?.totalChange : 0)}`}>
                {deltaText(hasBaseline ? overview?.totalChange : 0, view.hideAmount)}
              </span>
              {'  '}{t('overview.totalLiabilities')}{' '}
              <span className={`a-change ${changeClass(hasBaseline ? overview?.debtChange : 0, true)}`}>
                {deltaText(hasBaseline ? overview?.debtChange : 0, view.hideAmount)}
              </span>
            </div>
            <div className="a-note">{compareNote}{t('overview.compareNoteSuffix')}</div>
          </section>
          <button type="button" className="a-card" onClick={() => go('four')}>
            <div className="a-top">
              <span className="a-title">{t('overview.fourTitle')}</span>
              <span className="a-link" style={{ margin: 0 }}>
                {t('view')}
              </span>
            </div>
            <div className="a-note">{t('overview.fourDesc')}</div>
            {fourTotal ? (
              <div className="a-mix">
                {fourSlices.map((item) => (
                  <i key={item.name} style={{ width: item.share, background: item.color }} />
                ))}
              </div>
            ) : (
              <div className="a-note">{t('overview.fourEmpty')}</div>
            )}
            <div className="a-mix-legend">
              {fourSlices.map((item) => (
                <span key={item.name}>
                  <i style={{ background: item.color }} />
                  {item.name} {item.percent}
                </span>
              ))}
            </div>
          </button>
          <button type="button" className="a-card" onClick={() => go('month')}>
            <div className="a-top">
              <span className="a-title">{t('overview.monthTitle')}</span>
              <span className="a-link" style={{ margin: 0 }}>
                {t('view')}
              </span>
            </div>
            <div className="a-note">{t('overview.monthDesc')}</div>
          </button>
          <button type="button" className="a-card" onClick={() => go('trend')}>
            <div className="a-top">
              <span className="a-title">{t('overview.trendTitle')}</span>
              <span className="a-link" style={{ margin: 0 }}>
                {t('view')}
              </span>
            </div>
            <div className="a-note">
              {t('overview.trendDescPrefix')}{view.excludeFixed ? t('overview.trendExcluded') : t('overview.trendIncluded')}.
            </div>
          </button>
          <button type="button" className="a-card" onClick={() => go('retire')}>
            <div className="a-top">
              <span className="a-title">{t('overview.retireTitle')}</span>
              <span className="a-link" style={{ margin: 0 }}>
                {t('view')}
              </span>
            </div>
            <div className="a-note">{t('overview.retireDesc')}</div>
            <div className="a-sub">{retireBrief}</div>
          </button>
          {groups.map((group) => (
            <section key={group.type} className="a-group">
              <button
                type="button"
                className={`a-ghead${group.type === 'debt' ? ' debt' : ''}`}
                onClick={() => toggle(group.type)}
              >
                <span className="grow">
                  {open[group.type] ? '▾ ' : '▸ '}
                  {assetTypeLabel(group.type, group.typeName)}
                  <small>
                    {group.type === 'debt' ? t('overview.shareOfDebt') : t('overview.shareOfAsset')}
                    {percentText(group.amount, group.type === 'debt' ? debtBase : assetBase)}{t('overview.vsPrev')}
                    <span className={changeClass(groupChange(group), group.type === 'debt')}>
                      {deltaText(groupChange(group), view.hideAmount)}
                    </span>
                  </small>
                </span>
                <span>{shortText(group.amount, view.hideAmount)}</span>
              </button>
              {open[group.type]
                ? memberBlocks(group.assets).map((block) => (
                    <div key={block.name}>
                      <div className="a-mhead">
                        <span className="grow">{block.name}</span>
                        <span>{moneyText(block.amount, view.hideAmount)}</span>
                      </div>
                      {block.rows.map((row) => (
                        <div key={row.id} className="a-arow">
                          <button type="button" className="grow" onClick={() => openRecords(row.id)}>
                            <div className="title">{row.name}</div>
                          </button>
                          <div className="a-amt">
                            {moneyText(row.latestAmount, view.hideAmount)}
                            {fx(row) ? <em>{fx(row)}</em> : null}
                            <em className={changeClass(row.change, !!row.isDebt || row.type === 'debt')}>
                              {deltaText(row.change, view.hideAmount)}
                            </em>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))
                : null}
            </section>
          ))}
          <LedgerCard billId={billId} memberId={view.memberId} hidden={view.hideAmount} />
        </>
      ) : null}
      <div className="a-foot">
        <button type="button" className="primary" onClick={() => go('form')}>
          {t('overview.addAsset')}
        </button>
      </div>
      <BookTabBar billId={billId} active="asset" />
      <Popup bodyClassName="asset-sheet"
        visible={compareOpen}
        onMaskClick={() => setCompareOpen(false)}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setCompareOpen(false)}>
            {t('common:cancel')}
          </button>
          <div className="sheet-title">{t('overview.changeCompareDay')}</div>
          <button type="button" className="confirm" onClick={applyCompare}>
            {t('common:confirm')}
          </button>
        </div>
        <div className="field">
          <label>{t('overview.compareDayLabel')}</label>
          <AssetDatePicker value={compareInput} max={today} allowClear title={t('overview.compareDayLabel')} onChange={setCompareInput} />
        </div>
        <div className="a-hint">{t('overview.compareDayHint')}</div>
      </Popup>
    </div>
  )
}
