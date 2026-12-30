import AssetDatePicker from './AssetDatePicker'
import { useTranslation } from 'react-i18next'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { NavBar } from 'antd-mobile'
import TrendLineChart from './TrendLineChart'
import { useAssetViewStore } from '@/stores/asset-view'
import { useAssetMembersQuery, useAssetOverviewQuery, useAssetTrendQuery } from '@/queries/asset'
import { changeClass, changeShort, moneyText, monthText, signedText } from '@/utils/asset-format'
import './asset.css'

const RANGE_VALUES = ['since', 'thisYear', 'y1', 'y3', 'y5', 'custom'] as const
const colors: Record<string, string> = {
  liquid: '#1f6f5b',
  invest: '#c4893a',
  fixed: '#8a6a3b',
  receivable: '#4d6b62',
  liability: '#c2413a',
  net: '#1f7a4d',
}

export default function TrendView() {
  const { t } = useTranslation('asset')
  const ranges = RANGE_VALUES.map((value) => ({ value, label: t(`trend.ranges.${value}`) }))
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const billId = id
  const view = useAssetViewStore()
  const [range, setRange] = useState('since')
  const [grain, setGrain] = useState<'month' | 'year'>('month')
  const [metric, setMetric] = useState<'all' | 'net'>('all')
  const [start, setStart] = useState(monthText())
  const [end, setEnd] = useState(monthText())
  const [pick, setPick] = useState(0)
  const membersQuery = useAssetMembersQuery(billId)
  const overviewQuery = useAssetOverviewQuery(billId, view.memberId || undefined)
  const members = membersQuery.data || []

  useEffect(() => {
    view.bindBill(billId)
  }, [billId, view.bindBill])

  useEffect(() => {
    if (view.memberId && members.length && !members.some((item) => item.id === view.memberId)) {
      view.setMemberId('')
    }
  }, [members, view.memberId, view.setMemberId])

  const windowBounds = useMemo(() => {
    const now = new Date()
    const endMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    if (range === 'custom') {
      if (start > end) return { error: t('trend.startAfterEnd'), startMonth: start, endMonth: end, note: '' }
      const capped = end > endMonth
      return { error: '', startMonth: start, endMonth: capped ? endMonth : end, note: capped ? t('trend.endCapped') : '' }
    }
    const shift = range === 'y1' ? 11 : range === 'y3' ? 35 : range === 'y5' ? 59 : 0
    const from = new Date(now.getFullYear(), now.getMonth() - shift, 1)
    const startMonth = range === 'thisYear' ? `${now.getFullYear()}-01` : range === 'since' ? '1970-01' : monthText(from)
    return { error: '', startMonth, endMonth, note: '' }
  }, [range, start, end])

  const sinceReady = range !== 'since' || overviewQuery.isFetched
  const startMonth = windowBounds.error
    ? ''
    : range === 'since'
      ? sinceReady
        ? overviewQuery.data?.earliestRecordMonth || windowBounds.endMonth
        : ''
      : windowBounds.startMonth

  const trendQuery = useAssetTrendQuery({
    billId,
    memberId: view.memberId || undefined,
    startMonth,
    endMonth: windowBounds.endMonth,
    grain,
    metric,
  })
  const result = windowBounds.error ? null : trendQuery.data || null
  const labels = result?.labels || []
  const lines = (result?.series || []).map((s) => ({ ...s, name: t(`trendSeries.${s.key}`, { defaultValue: s.name }) }))
  const hasValue = (result?.series || []).some((item) => item.values.some((value) => value != null))
  const note = windowBounds.error
    ? windowBounds.error
    : trendQuery.isError
      ? (trendQuery.error as Error).message || t('trend.loadFailed')
      : result && !hasValue
        ? t('trend.noCheckins')
        : windowBounds.note

  useEffect(() => {
    setPick(Math.max((result?.labels || []).length - 1, 0))
  }, [result])

  const legend = (result?.legend || []).map((item) => ({
    ...item,
    name: t(`trendSeries.${item.key}`, { defaultValue: result?.series.find((series) => series.key === item.key)?.name || item.key }),
    color: colors[item.key] || '#1f7a4d',
    lastText: item.last == null ? '—' : moneyText(item.last, view.hideAmount),
    deltaText: changeShort(item.delta, view.hideAmount),
    cls: changeClass(item.delta),
  }))

  function pointName(label: string) {
    const month = /^(\d{4})-(\d{2})$/.exec(label)
    if (month) return t('trend.monthLabel', { year: month[1], month: String(Number(month[2])).padStart(2, '0') })
    return label || t('trend.rangeStart')
  }

  const pickedStats = (() => {
    const points = result?.labels || []
    const series = result?.series || []
    const index = Math.min(pick, Math.max(points.length - 1, 0))
    const label = points[index] || ''
    const valueOf = (key: string, at: number) => series.find((item) => item.key === key)?.values[at]
    const netAt = (at: number) => {
      if (metric === 'net') return valueOf('net', at) ?? null
      const keys = ['liquid', 'invest', 'fixed', 'receivable', 'liability']
      const nums = keys.map((key) => valueOf(key, at)).filter((value): value is number => value != null)
      if (!nums.length) return null
      return Math.round(nums.reduce((sum, value) => sum + value, 0) * 100) / 100
    }
    const baseIndex = Math.max(points.findIndex((_, at) => netAt(at) != null), 0)
    const net = netAt(index)
    const baseNet = netAt(baseIndex)
    const delta = net == null || baseNet == null ? null : Math.round((net - baseNet) * 100) / 100
    const compared = t('trend.comparedTo', { point: pointName(points[baseIndex] || '') })
    if (metric === 'net') {
      return [
        { k: t('trend.pointNetWorth', { label }), n: net == null ? '—' : signedText(net, view.hideAmount), cls: '' },
        { k: compared, n: changeShort(delta, view.hideAmount), cls: changeClass(delta) },
      ]
    }
    const assetNums = ['liquid', 'invest', 'fixed', 'receivable']
      .map((key) => valueOf(key, index))
      .filter((value): value is number => value != null)
    const asset = assetNums.length ? Math.round(assetNums.reduce((sum, value) => sum + value, 0) * 100) / 100 : null
    const debt = valueOf('liability', index)
    return [
      { k: t('trend.pointTotalAssets', { label }), n: asset == null ? '—' : moneyText(asset, view.hideAmount), cls: '' },
      { k: t('overview.totalLiabilities'), n: debt == null ? '—' : moneyText(Math.abs(debt), view.hideAmount), cls: '' },
      { k: t('overview.netWorth'), n: net == null ? '—' : signedText(net, view.hideAmount), cls: '' },
      { k: t('trend.netWorthCompared', { compared }), n: changeShort(delta, view.hideAmount), cls: changeClass(delta) },
    ]
  })()

  return (
    <div className="asset-screen sub">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>{t('trend.title')}</NavBar>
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
      </div>
      <section className="a-card">
        <div className="a-seg">
          <button type="button" className={grain === 'month' ? 'on' : ''} onClick={() => setGrain('month')}>
            {t('trend.grainMonth')}
          </button>
          <button type="button" className={grain === 'year' ? 'on' : ''} onClick={() => setGrain('year')}>
            {t('trend.grainYear')}
          </button>
        </div>
        <div style={{ height: 8 }} />
        <div className="a-range">
          {ranges.map((item) => (
            <button key={item.value} type="button" className={range === item.value ? 'on' : ''} onClick={() => setRange(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
        {range === 'custom' ? (
          <div className="a-custom">
            <label>
              {t('trend.startLabel')} <AssetDatePicker value={start} precision="month" variant="chip" title={t('trend.startLabel')} onChange={setStart} />
            </label>
            <label>
              {t('trend.endLabel')} <AssetDatePicker value={end} precision="month" variant="chip" title={t('trend.endLabel')} onChange={setEnd} />
            </label>
          </div>
        ) : null}
        <div className="a-seg" style={{ marginTop: 8 }}>
          <button type="button" className={metric === 'all' ? 'on' : ''} onClick={() => setMetric('all')}>
            {t('trend.modeAll')}
          </button>
          <button type="button" className={metric === 'net' ? 'on' : ''} onClick={() => setMetric('net')}>
            {t('trend.modeNet')}
          </button>
        </div>
        {note && !labels.length ? (
          <div className="empty">
            <div className="illus" />
            {note}
          </div>
        ) : (
          <>
            <div className="a-note">
              {grain === 'year' ? t('trend.yearNote') : t('trend.monthNote')}
              {note}{grain === 'year' ? t('trend.fixedNoteYear') : t('trend.fixedNoteMonth')}
            </div>
            <TrendLineChart labels={labels} series={lines} colors={colors} hidden={view.hideAmount} pick={pick} onPick={setPick} />
            <div className="a-stats">
              {pickedStats.map((item) => (
                <div key={item.k} className="a-stat">
                  <div className="k">{item.k}</div>
                  <div className={`n ${item.cls}`}>{item.n}</div>
                </div>
              ))}
            </div>
            <div className="a-legend" style={{ marginTop: 8 }}>
              {legend.map((item) => (
                <Fragment key={item.key}>
                  <div>
                    <i style={{ background: item.color }} />
                    <span>{item.name}</span>
                    <b>{item.lastText}</b>
                  </div>
                  <div className="a-note" style={{ margin: '0 0 6px 14px' }}>
                    {t('trend.rangeChange')} <span className={item.cls}>{item.deltaText}</span>
                  </div>
                </Fragment>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
