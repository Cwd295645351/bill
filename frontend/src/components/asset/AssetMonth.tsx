import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n, { useLocale } from '@/i18n'
import { assetTypeLabel, changeClass, changeText, formatMoney, roundMoney } from '@/components/asset/shared'
import type { MonthSeries } from '@/components/asset/types'
import { useEChart } from '@/components/asset/use-echart'
import { useMonthlyReport } from '@/queries/asset'

/** 月历每张图单独一个坐标系，颜色和原型一致 */
const MONTH_ROWS = [
  { key: '总资产', wide: true, color: '#3d8b74' },
  { key: '总净资产', wide: true, color: '#1f7a4d' },
  { key: '流动资金', wide: false, color: '#1f6f5b' },
  { key: '投资理财', wide: false, color: '#c4893a' },
  { key: '固定资产', wide: false, color: '#8a6a3b' },
  { key: '应收款', wide: false, color: '#4d6b62' },
  { key: '总负债', wide: true, color: '#c2413a' },
]

/** 没有盘点的月份留空，今年高亮本月，往年高亮 12 月 */
function buildOption(series: MonthSeries | undefined, color: string, highlight: number) {
  const monthlyData = series?.monthlyData || Array.from({ length: 12 }, () => null)
  const hasNegative = monthlyData.some((value) => value != null && value < 0)
  return {
    grid: { left: 88, right: 12, top: 16, bottom: 28 },
    tooltip: { trigger: 'axis', valueFormatter: (value: unknown) => formatMoney(value == null ? null : Number(value)) },
    xAxis: {
      type: 'category',
      data: Array.from({ length: 12 }, (_, month) => i18n.t('asset:month.monthAxis', { month: month + 1 })),
      axisLabel: {
        color: '#9aa193',
        fontSize: 11,
        formatter: (label: string, month: number) => (month === highlight ? `{now|${label}}` : label),
        rich: { now: { color: '#1f6f5b', fontWeight: 600, fontSize: 11 } },
      },
    },
    yAxis: {
      type: 'value',
      min: hasNegative ? undefined : 0,
      axisLabel: { color: '#9aa193', fontSize: 11, formatter: (value: number) => formatMoney(value) },
    },
    series: [
      {
        type: 'bar',
        barMaxWidth: 28,
        data: monthlyData.map((value, month) => ({
          value: roundMoney(value),
          itemStyle: {
            color,
            borderColor: month === highlight && value != null ? '#1f6f5b' : 'transparent',
            borderWidth: month === highlight && value != null ? 2 : 0,
          },
        })),
      },
    ],
  }
}

type CardProps = {
  row: (typeof MONTH_ROWS)[number]
  series: MonthSeries | undefined
  highlight: number
  active: boolean
}

function MonthCard({ row, series, highlight, active }: CardProps) {
  const { t } = useTranslation('asset')
  const locale = useLocale()
  const option = useMemo(() => buildOption(series, row.color, highlight), [series, row.color, highlight, locale])
  const host = useEChart(option, active)
  return (
    <article className={`month-card${row.wide ? ' wide' : ''}`}>
      <header>
        <div>
          <h3>{assetTypeLabel(row.key)}</h3>
          <div className="meta">
            {t('month.vsYearStart')} <span className={changeClass(series?.yearChange)}>{changeText(series?.yearChange)}</span> · {t('month.lastSnapshot')}{' '}
            {series?.lastUpdate || t('month.none')}
          </div>
        </div>
        <div className="num">{formatMoney(series?.current)}</div>
      </header>
      <div ref={host} className="month-chart" />
    </article>
  )
}

export function AssetMonth({ active, billId, memberId }: { active: boolean; billId: string; memberId: string }) {
  const { t } = useTranslation('asset')
  const currentYear = dayjs().year()
  const [year, setYear] = useState(currentYear)
  const years = Array.from({ length: 6 }, (_, index) => currentYear - index)
  const result = useMonthlyReport(billId, memberId, year, active).data
  // 高亮跟随已返回数据的年份，避免切换瞬间错位
  const highlight = (result?.year ?? year) === currentYear ? dayjs().month() : 11

  return (
    <section className="month-panel" style={active ? undefined : { display: 'none' }}>
      <div className="year-bar">
        <span>{t('month.yearLabel')}</span>
        {years.map((item) => (
          <button key={item} type="button" className={`asset-btn${year === item ? ' active' : ''}`} onClick={() => setYear(item)}>
            {item}
          </button>
        ))}
      </div>
      <p className="month-note">
        {year === currentYear ? t('month.currentYearNote', { year }) : t('month.pastYearNote', { year })}
        {t('month.formulaNote')}
      </p>
      <div className="month-grid">
        {MONTH_ROWS.map((row) => (
          <MonthCard key={row.key} row={row} series={result?.report[row.key]} highlight={highlight} active={active} />
        ))}
      </div>
    </section>
  )
}
