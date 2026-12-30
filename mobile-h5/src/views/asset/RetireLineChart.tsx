import { useTranslation } from 'react-i18next'
import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { moneyText, shortText } from '@/utils/asset-format'

echarts.use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

function monthIndex(text?: string | null) {
  if (!text || !/^\d{4}-\d{2}$/.test(text)) return null
  const [year, month] = text.split('-').map(Number)
  return year * 12 + month - 1
}

export default function RetireLineChart({
  series,
  amount,
  targetMonth,
  hidden,
}: {
  series: { month: string; value: number | null }[]
  amount: number
  targetMonth?: string | null
  hidden?: boolean
}) {
  const { t } = useTranslation('asset')
  const el = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    if (!el.current || !series.length) return
    if (!chartRef.current) chartRef.current = echarts.init(el.current)
    const chart = chartRef.current
    const values = series.map((item) => item.value).filter((item): item is number => item != null)
    const base = values[0] ?? 0
    const start = monthIndex(series[0]?.month)
    const target = monthIndex(targetMonth)
    const total = target != null && start != null ? Math.max(target - start, 1) : 1
    const goal = series.map((_, index) => {
      if (!targetMonth) return amount
      return Math.round((base + ((amount - base) * index) / total) * 100) / 100
    })
    chart.setOption(
      {
        legend: { top: 0, itemWidth: 12, itemHeight: 8, textStyle: { fontSize: 11, color: '#666' }, data: [t('retire.legendAccount'), t('retire.legendTarget')] },
        grid: { left: 4, right: 12, top: 28, bottom: 4, containLabel: true },
        tooltip: {
          trigger: 'axis',
          confine: true,
          valueFormatter: (value: unknown) => (value == null ? '—' : moneyText(Number(value), hidden)),
        },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: series.map((item) => item.month),
          axisTick: { show: false },
          axisLine: { lineStyle: { color: '#e6e6e6' } },
          axisLabel: {
            color: '#999',
            fontSize: 10,
            hideOverlap: true,
            formatter: (label: string) => {
              const matched = /^(\d{4})-(\d{2})$/.exec(label)
              if (!matched) return label
              return matched[2] === '01' ? `${matched[1].slice(2)}/${Number(matched[2])}` : String(Number(matched[2]))
            },
          },
        },
        yAxis: {
          type: 'value',
          scale: true,
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { lineStyle: { color: '#f2f3f5' } },
          axisLabel: { color: '#999', fontSize: 10, formatter: (value: number) => shortText(value, hidden) },
        },
        series: [
          {
            name: t('retire.legendAccount'),
            type: 'line',
            showSymbol: false,
            connectNulls: false,
            color: '#1f6f5b',
            lineStyle: { width: 2 },
            data: series.map((item) => item.value),
          },
          {
            name: t('retire.legendTarget'),
            type: 'line',
            showSymbol: false,
            color: '#c4893a',
            lineStyle: { type: 'dashed', width: 2 },
            data: goal,
          },
        ],
      },
      true,
    )
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [series, amount, targetMonth, hidden])

  useEffect(() => {
    return () => {
      chartRef.current?.dispose()
      chartRef.current = null
    }
  }, [])

  return <div ref={el} className="a-line" />
}
