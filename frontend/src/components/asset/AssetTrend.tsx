import { DatePicker } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n, { useLocale } from '@/i18n'
import { assetTypeLabel, formatMoney, shortAmount } from '@/components/asset/shared'
import { useEChart } from '@/components/asset/use-echart'
import { type TrendParams, type TrendResult, useAssetTrendData } from '@/queries/asset'

type TrendRange = 'since' | 'thisYear' | 'y1' | 'y3' | 'y5' | 'custom'
type TrendGrain = 'month' | 'year'
type TrendMetric = 'all' | 'net'

const COLORS: Record<string, string> = {
  liquid: '#1f6f5b',
  invest: '#c4893a',
  fixed: '#8a6a3b',
  receivable: '#4d6b62',
  liability: '#c2413a',
  net: '#1f7a4d',
}

const GRAIN_KEYS: { value: TrendGrain; key: string }[] = [
  { value: 'month', key: 'trend.grainMonth' },
  { value: 'year', key: 'trend.grainYear' },
]
const RANGE_KEYS: { value: TrendRange; key: string }[] = [
  { value: 'since', key: 'trend.rangeSince' },
  { value: 'thisYear', key: 'trend.rangeThisYear' },
  { value: 'y1', key: 'trend.rangeY1' },
  { value: 'y3', key: 'trend.rangeY3' },
  { value: 'y5', key: 'trend.rangeY5' },
  { value: 'custom', key: 'trend.rangeCustom' },
]
const METRIC_KEYS: { value: TrendMetric; key: string }[] = [
  { value: 'all', key: 'trend.metricAll' },
  { value: 'net', key: 'trend.metricNet' },
]

/** 把区间按钮换算成起止月份 */
function buildParams(
  range: TrendRange,
  custom: { start: string; end: string },
  grain: TrendGrain,
  metric: TrendMetric,
): TrendParams {
  const now = dayjs().startOf('month')
  const month = (value: Dayjs) => value.format('YYYY-MM')
  const base = { startMonth: month(now), endMonth: month(now), capped: false, invalid: false, since: false, grain, metric }
  if (range === 'since') return { ...base, since: true }
  if (range === 'thisYear') return { ...base, startMonth: month(now.startOf('year')) }
  if (range === 'y1') return { ...base, startMonth: month(now.subtract(11, 'month')) }
  if (range === 'y3') return { ...base, startMonth: month(now.subtract(35, 'month')) }
  if (range === 'y5') return { ...base, startMonth: month(now.subtract(59, 'month')) }
  const from = dayjs(custom.start).startOf('month')
  let to = dayjs(custom.end).startOf('month')
  const capped = to.isAfter(now)
  if (capped) to = now
  if (from.isAfter(to)) return { ...base, invalid: true }
  return { ...base, startMonth: month(from), endMonth: month(to), capped }
}

const signedShort = (value: number | null, withPlus = false) => {
  if (value == null || Number.isNaN(value)) return '—'
  const text = shortAmount(Math.abs(value))
  if (value < -0.004) return `-${text}`
  if (withPlus && value > 0.004) return `+${text}`
  return text
}

/**
 * 生成堆叠面积图与提示语。
 * option 为 null 表示清空画面，undefined 表示保留上一张图
 */
function buildView(result: TrendResult | undefined): { option: object | null | undefined; error: string } {
  if (!result) return { option: undefined, error: '' }
  if (result.kind === 'invalid') return { option: null, error: i18n.t('asset:trend.invalidRange') }
  if (result.kind === 'fail') return { option: undefined, error: result.message }

  const { data, grain, metric } = result
  const labels = data.labels.map((label) => (grain === 'year' && /^\d{4}$/.test(label) ? i18n.t('asset:trend.yearAxis', { year: label }) : label))
  const series = (data.series || []).map((item) => ({
    name: assetTypeLabel(item.key || item.name),
    type: 'line',
    stack: metric === 'net' ? 'net' : 'asset',
    stackStrategy: metric === 'net' ? undefined : 'samesign',
    areaStyle: {},
    showSymbol: grain === 'year',
    color: COLORS[item.key] || '#1f7a4d',
    data: item.values,
  }))
  if (!series.some((item) => item.data.some((value) => value != null))) {
    return { option: null, error: i18n.t('asset:trend.noSnapshot') }
  }

  const legend = series.map((item, index) => {
    const meta = data.legend?.[index]
    if (meta && (meta.last != null || meta.first != null)) return { name: item.name, last: meta.last, change: meta.delta }
    const numbers = item.data.filter((value) => value != null)
    if (!numbers.length) return { name: item.name, last: null, change: null }
    return { name: item.name, last: numbers[numbers.length - 1], change: numbers[numbers.length - 1] - numbers[0] }
  })
  const hasNegative = series.some((item) => item.data.some((value) => value != null && value < 0))
  const text = { fontSize: 16, lineHeight: 28 }

  const option = {
    tooltip: { trigger: 'axis', valueFormatter: (value: unknown) => formatMoney(value == null ? null : Number(value)) },
    legend: {
      top: 4,
      left: 0,
      right: 0,
      itemWidth: 14,
      itemHeight: 12,
      itemGap: 22,
      textStyle: {
        ...text,
        color: '#6b7280',
        rich: {
          tag: { ...text, color: '#9aa193', padding: [0, 4, 0, 8] },
          num: { ...text, color: '#6b7280' },
          up: { ...text, color: '#1f7a4d' },
          down: { ...text, color: '#c2413a' },
          flat: { ...text, color: '#6b7280' },
        },
      },
      formatter: (name: string) => {
        const item = legend.find((row) => row.name === name)
        if (!item || item.last == null) return i18n.t('asset:trend.legendNone', { name })
        const tone = item.change == null || Math.abs(item.change) < 0.005 ? 'flat' : item.change > 0 ? 'up' : 'down'
        return `${name}{tag|${i18n.t('asset:trend.legendEnd')}}{num|${signedShort(item.last)}}{tag|${i18n.t('asset:trend.legendChange')}}{${tone}|${signedShort(item.change, true)}}`
      },
    },
    grid: { left: 88, right: 16, top: series.length > 2 ? 88 : 52, bottom: labels.length > 18 ? 64 : 32 },
    xAxis: {
      type: 'category',
      data: labels,
      axisLabel: labels.length > 18 ? { rotate: 45, fontSize: 11 } : {},
    },
    yAxis: {
      type: 'value',
      min: hasNegative ? undefined : 0,
      axisLabel: { formatter: (value: number) => signedShort(value) },
    },
    series,
  }
  return { option, error: result.capped || data.capped ? i18n.t('asset:trend.cappedNotice') : '' }
}

export function AssetTrend({ active, billId, memberId }: { active: boolean; billId: string; memberId: string }) {
  const { t } = useTranslation(['asset', 'common'])
  const locale = useLocale()
  void locale
  const GRAINS = GRAIN_KEYS.map((g) => ({ value: g.value, label: t('asset:' + g.key) }))
  const RANGES = RANGE_KEYS.map((r) => ({ value: r.value, label: t('asset:' + r.key) }))
  const METRICS = METRIC_KEYS.map((m) => ({ value: m.value, label: t('asset:' + m.key) }))
  const [range, setRange] = useState<TrendRange>('since')
  const [grain, setGrain] = useState<TrendGrain>('month')
  const [metric, setMetric] = useState<TrendMetric>('all')
  const [start, setStart] = useState(() => dayjs().startOf('year').format('YYYY-MM'))
  const [end, setEnd] = useState(() => dayjs().format('YYYY-MM'))
  /** 已提交的自定义区间。改月份后要点确定或切换按钮才生效 */
  const [applied, setApplied] = useState({ start, end })

  const params = buildParams(range, applied, grain, metric)
  const result = useAssetTrendData(billId, memberId, params, active).data
  const view = useMemo(() => buildView(result), [result])
  const host = useEChart(view.option, active)

  const commit = () => setApplied({ start, end })

  return (
    <section className="trend-panel" style={active ? undefined : { display: 'none' }}>
      <div className="trend-card">
        <div className="trend-toolbar">
          <div className="trend-tools">
            <div className="seg">
              <span className="seg-label">{t('asset:trend.grainLabel')}</span>
              {GRAINS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`asset-btn${grain === item.value ? ' active' : ''}`}
                  onClick={() => {
                    setGrain(item.value)
                    commit()
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="seg">
              <span className="seg-label">{t('asset:trend.rangeLabel')}</span>
              {RANGES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`asset-btn${range === item.value ? ' active' : ''}`}
                  onClick={() => {
                    setRange(item.value)
                    commit()
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="seg">
            <span className="seg-label">{t('asset:trend.metricLabel')}</span>
            {METRICS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`asset-btn${metric === item.value ? ' active' : ''}`}
                onClick={() => {
                  setMetric(item.value)
                  commit()
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        {range === 'custom' ? (
          <div className="trend-custom">
            <label>
              {t('asset:trend.startLabel')}{' '}
              <DatePicker
                picker="month"
                value={dayjs(start)}
                allowClear={false}
                placeholder={t('asset:trend.startPlaceholder')}
                style={{ width: 160 }}
                onChange={(value) => value && setStart(value.format('YYYY-MM'))}
              />
            </label>
            <label>
              {t('asset:trend.endLabel')}{' '}
              <DatePicker
                picker="month"
                value={dayjs(end)}
                allowClear={false}
                placeholder={t('asset:trend.endPlaceholder')}
                style={{ width: 160 }}
                onChange={(value) => value && setEnd(value.format('YYYY-MM'))}
              />
            </label>
            <button type="button" className="asset-btn primary" onClick={commit}>
              {t('common:actions.confirm')}
            </button>
          </div>
        ) : null}
        <p className="month-note">
          {metric === 'all' ? t('asset:trend.allDesc') : t('asset:trend.netDesc')}
          {grain === 'year'
            ? t('asset:trend.yearDesc')
            : t('asset:trend.monthDesc')}
          {view.error ? <span className="down"> {view.error}</span> : null}
        </p>
        <div ref={host} className="trend" />
      </div>
    </section>
  )
}
