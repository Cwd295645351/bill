import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { changeClass, changeText, formatMoney, roundMoney } from '@/components/asset/shared'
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
      data: Array.from({ length: 12 }, (_, month) => `${month + 1}月`),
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
  const option = useMemo(() => buildOption(series, row.color, highlight), [series, row.color, highlight])
  const host = useEChart(option, active)
  return (
    <article className={`month-card${row.wide ? ' wide' : ''}`}>
      <header>
        <div>
          <h3>{row.key}</h3>
          <div className="meta">
            较年初 <span className={changeClass(series?.yearChange)}>{changeText(series?.yearChange)}</span> · 最后盘点{' '}
            {series?.lastUpdate || '无'}
          </div>
        </div>
        <div className="num">{formatMoney(series?.current)}</div>
      </header>
      <div ref={host} className="month-chart" />
    </article>
  )
}

export function AssetMonth({ active, billId, memberId }: { active: boolean; billId: string; memberId: string }) {
  const currentYear = dayjs().year()
  const [year, setYear] = useState(currentYear)
  const years = Array.from({ length: 6 }, (_, index) => currentYear - index)
  const result = useMonthlyReport(billId, memberId, year, active).data
  // 高亮跟随已返回数据的年份，避免切换瞬间错位
  const highlight = (result?.year ?? year) === currentYear ? dayjs().month() : 11

  return (
    <section className="month-panel" style={active ? undefined : { display: 'none' }}>
      <div className="year-bar">
        <span>年份</span>
        {years.map((item) => (
          <button key={item} type="button" className={`asset-btn${year === item ? ' active' : ''}`} onClick={() => setYear(item)}>
            {item}
          </button>
        ))}
      </div>
      <p className="month-note">
        {year} 年。{year === currentYear ? '当年只统计到本月，高亮的是本月。' : '历史年统计到 12 月，高亮的是年末。'}
        柱高按各图自己的最大值计算，数字是实际金额。总资产等于非负债之和，总净资产等于总资产减总负债。
      </p>
      <div className="month-grid">
        {MONTH_ROWS.map((row) => (
          <MonthCard key={row.key} row={row} series={result?.report[row.key]} highlight={highlight} active={active} />
        ))}
      </div>
    </section>
  )
}
