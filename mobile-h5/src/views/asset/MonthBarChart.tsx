import i18n from '@/i18n'
import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { moneyText, shortText } from '@/utils/asset-format'

echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])

export default function MonthBarChart({
  values,
  color,
  highlight,
  hidden,
}: {
  values: (number | null)[]
  color: string
  /** 高亮的月份，从 1 开始 */
  highlight: number
  hidden?: boolean
}) {
  const el = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    if (!el.current) return
    if (!chartRef.current) chartRef.current = echarts.init(el.current)
    const chart = chartRef.current
    const hasNegative = values.some((value) => value != null && value < 0)
    chart.setOption(
      {
        grid: { left: 4, right: 8, top: 10, bottom: 4, containLabel: true },
        tooltip: {
          trigger: 'axis',
          confine: true,
          formatter: (params: unknown) => {
            const row = (Array.isArray(params) ? params[0] : params) as { name?: string; value?: number | null }
            const value = row?.value
            const text = value == null ? i18n.t('asset:month.noCheckin') : moneyText(Number(value), hidden)
            return `${i18n.t('asset:month.monthTooltip', { month: row?.name })}<br/>${text}`
          },
        },
        xAxis: {
          type: 'category',
          data: values.map((_, index) => String(index + 1)),
          axisTick: { show: false },
          axisLine: { lineStyle: { color: '#e6e6e6' } },
          axisLabel: {
            color: '#999',
            fontSize: 10,
            interval: 0,
            formatter: (label: string) => (Number(label) === highlight ? `{now|${label}}` : label),
            rich: { now: { color: '#1f6f5b', fontWeight: 600, fontSize: 10 } },
          },
        },
        yAxis: {
          type: 'value',
          min: hasNegative ? undefined : 0,
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { lineStyle: { color: '#f2f3f5' } },
          axisLabel: {
            color: '#999',
            fontSize: 10,
            formatter: (value: number) => shortText(value, hidden),
          },
        },
        series: [
          {
            type: 'bar',
            barMaxWidth: 16,
            data: values.map((value, index) => ({
              value,
              itemStyle: {
                color,
                borderRadius: value != null && value < 0 ? [0, 0, 3, 3] : [3, 3, 0, 0],
                borderColor: index + 1 === highlight && value != null ? '#195949' : 'transparent',
                borderWidth: index + 1 === highlight && value != null ? 1.5 : 0,
              },
            })),
          },
        ],
      },
      true,
    )
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [values, color, highlight, hidden])

  useEffect(() => {
    return () => {
      chartRef.current?.dispose()
      chartRef.current = null
    }
  }, [])

  return (
    <>
      <div ref={el} className="month-bar" />
      <style>{`
        .month-bar { width: 100%; height: 168px; margin-top: 8px; }
      `}</style>
    </>
  )
}
