import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, MarkLineComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { moneyText, shortText } from '@/utils/asset-format'

echarts.use([LineChart, GridComponent, TooltipComponent, MarkLineComponent, CanvasRenderer])

type TrendSeries = { key: string; name: string; values: (number | null)[] }

export default function TrendLineChart({
  labels,
  series,
  colors,
  hidden,
  pick,
  onPick,
}: {
  labels: string[]
  series: TrendSeries[]
  colors: Record<string, string>
  hidden?: boolean
  pick: number
  onPick: (index: number) => void
}) {
  const el = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const boundRef = useRef(false)
  const latest = useRef({ labels, onPick })
  latest.current = { labels, onPick }

  useEffect(() => {
    if (!el.current || !labels.length) return
    if (!chartRef.current) chartRef.current = echarts.init(el.current)
    const chart = chartRef.current
    if (!boundRef.current) {
      boundRef.current = true
      chart.getZr().on('click', (event: { offsetX: number; offsetY: number }) => {
        if (!chartRef.current || !chartRef.current.containPixel({ gridIndex: 0 }, [event.offsetX, event.offsetY])) return
        const coord = chartRef.current.convertFromPixel({ xAxisIndex: 0 }, [event.offsetX, event.offsetY])
        const raw = Array.isArray(coord) ? coord[0] : coord
        const index = Math.round(Number(raw))
        if (index >= 0 && index < latest.current.labels.length) latest.current.onPick(index)
      })
    }
    const picked = labels[pick]
    const hasNegative = series.some((item) => item.values.some((value) => value != null && value < 0))
    function axisText(value: number) {
      const text = shortText(Math.abs(value), hidden)
      return value < -0.004 ? `-${text}` : text
    }
    function shortAxis(label: string) {
      const matched = /^(\d{4})-(\d{2})/.exec(label)
      if (!matched) return label
      return matched[2] === '01' ? `${matched[1].slice(2)}/${Number(matched[2])}` : String(Number(matched[2]))
    }
    chart.setOption(
      {
        grid: { left: 4, right: 12, top: 16, bottom: 4, containLabel: true },
        tooltip: {
          trigger: 'axis',
          confine: true,
          formatter: (params: unknown) => {
            const rows = (Array.isArray(params) ? params : [params]) as {
              seriesName?: string
              value?: number | null
              axisValue?: string
            }[]
            const title = rows[0]?.axisValue || ''
            const body = rows
              .map((row) => `${row.seriesName}　${row.value == null ? '—' : moneyText(Number(row.value), hidden)}`)
              .join('<br/>')
            return `${title}<br/>${body}`
          },
        },
        xAxis: {
          type: 'category',
          data: labels,
          boundaryGap: false,
          axisTick: { show: false },
          axisLine: { lineStyle: { color: '#e6e6e6' } },
          axisLabel: {
            color: '#999',
            fontSize: 10,
            hideOverlap: true,
            formatter: (label: string) => (label === picked ? `{now|${shortAxis(label)}}` : shortAxis(label)),
            rich: { now: { color: '#1f6f5b', fontWeight: 600, fontSize: 10 } },
          },
        },
        yAxis: {
          type: 'value',
          min: hasNegative ? undefined : 0,
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { lineStyle: { color: '#f2f3f5' } },
          axisLabel: { color: '#999', fontSize: 10, formatter: (value: number) => axisText(value) },
        },
        series: series.map((item, index) => ({
          name: item.name,
          type: 'line',
          stack: 'asset',
          stackStrategy: 'samesign',
          areaStyle: { opacity: 0.72 },
          connectNulls: false,
          showSymbol: false,
          symbol: 'none',
          color: colors[item.key] || '#1f6f5b',
          lineStyle: { width: 1.5 },
          data: item.values,
          markLine:
            index === 0 && picked
              ? {
                  silent: true,
                  symbol: 'none',
                  animation: false,
                  label: { show: false },
                  lineStyle: { color: '#d2e2de', type: 'dashed' },
                  data: [{ xAxis: picked }],
                }
              : undefined,
        })),
      },
      true,
    )
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [labels, series, colors, hidden, pick])

  useEffect(() => {
    return () => {
      chartRef.current?.dispose()
      chartRef.current = null
      boundRef.current = false
    }
  }, [])

  return (
    <>
      <div ref={el} className="trend-line" />
      <style>{`
        .trend-line { width: 100%; height: 220px; margin-top: 8px; }
      `}</style>
    </>
  )
}
