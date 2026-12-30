import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import * as echarts from 'echarts'
import { CHART_COLORS, moduleTitle, topLegend } from '@/components/charts/chart-theme'

export type MonthPoint = { month: number; totalConsumption: number; investCost: number; totalIncome: number }

/** 十二个月消费 / 投资 / 收入分组柱 */
export function MonthChart({ year, months: rows }: { year: number; months: MonthPoint[] }) {
  const { t } = useTranslation('annual')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current)
    const consumptionLabel = t('totalConsumption')
    const investLabel = t('totalInvest')
    const incomeLabel = t('totalIncome')
    chart.setOption({
      color: CHART_COLORS,
      title: moduleTitle(t('monthChartTitle', { year })),
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { top: 48, left: '1%', right: '1%', bottom: 8, containLabel: true },
      legend: topLegend({ data: [consumptionLabel, investLabel, incomeLabel] }),
      xAxis: { type: 'category', data: rows.map((item) => t('monthAxis', { month: item.month })), axisLabel: { color: '#6b7280' } },
      yAxis: { type: 'value', axisLabel: { color: '#6b7280' } },
      series: [
        { name: consumptionLabel, type: 'bar', data: rows.map((item) => item.totalConsumption) },
        { name: investLabel, type: 'bar', data: rows.map((item) => item.investCost) },
        { name: incomeLabel, type: 'bar', data: rows.map((item) => item.totalIncome) },
      ],
    }, true)
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart.dispose()
    }
  }, [year, rows, t])

  return <div ref={ref} className="month-chart" />
}
