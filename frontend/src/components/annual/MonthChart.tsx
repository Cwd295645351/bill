import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { moduleTitle, topLegend } from '@/components/charts/chart-theme'

const COLORS = ['#1f6f5b', '#c4893a', '#3a6ea8']

type MonthRow = { month: number; totalConsumption: number; investCost: number; totalIncome: number }

/** 十二个月消费 / 投资 / 收入分组柱 */
export function MonthChart({ year, months }: { year: number; months: MonthRow[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current)
    if (!months?.length) {
      chart.clear()
      return () => chart.dispose()
    }
    const rows = months
    chart.setOption({
      title: moduleTitle(`${year} 年各月收支`),
      color: COLORS,
      tooltip: { trigger: 'axis' },
      legend: topLegend({ data: ['总消费', '总投资', '总收入'] }),
      grid: { top: 56, left: '1%', right: '1%', bottom: '0%', containLabel: true },
      xAxis: { type: 'category', data: rows.map((item) => `${item.month} 月`), axisLabel: { color: '#6b7280' } },
      yAxis: { type: 'value', axisLabel: { color: '#6b7280' } },
      series: [
        { name: '总消费', type: 'bar', data: rows.map((item) => item.totalConsumption) },
        { name: '总投资', type: 'bar', data: rows.map((item) => item.investCost) },
        { name: '总收入', type: 'bar', data: rows.map((item) => item.totalIncome) },
      ],
    }, true)
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart.dispose()
    }
  }, [year, months])
  return <div ref={ref} className="month-chart" />
}
