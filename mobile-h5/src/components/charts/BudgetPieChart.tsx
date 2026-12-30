import { getCurrentLocale } from '@/i18n'
import { useTranslation } from 'react-i18next'
import { useEffect, useMemo, useRef } from 'react'
import * as echarts from 'echarts/core'
import { PieChart } from 'echarts/charts'
import { TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([PieChart, TooltipComponent, CanvasRenderer])

const COLORS = ['#1f6f5b', '#3d8b74', '#c4893a', '#c2413a', '#6b7280', '#1f7a4d', '#8a6a3b', '#4d6b62']

/** 图例金额统一以「万」为单位 */
function amountInWan(n: number) {
  const abs = Math.abs(Number(n) || 0)
  if (getCurrentLocale() === 'en-US') {
    if (abs >= 1_000_000) return (abs / 1_000_000).toFixed(2).replace(/\.00$/, '') + 'M'
    if (abs >= 1_000) return (abs / 1_000).toFixed(1).replace(/\.0$/, '') + 'k'
    return String(Math.round(abs))
  }
  const wan = Math.round(abs / 100) / 100
  return (Math.abs(wan - Math.round(wan)) < 0.001 ? String(Math.round(wan)) : wan.toFixed(2)) + '万'
}

function pctText(part: number, total: number) {
  return (!total ? '0.0' : ((part / total) * 100).toFixed(1)) + '%'
}

export default function BudgetPieChart({ slices }: { slices: { name: string; value: number }[] }) {
  const { t } = useTranslation('budget')
  const el = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)

  const alive = useMemo(
    () =>
      slices
        .filter((s) => Number(s.value) > 0)
        .map((s, index) => ({
          name: s.name,
          value: Number(s.value) || 0,
          color: COLORS[index % COLORS.length],
        })),
    [slices],
  )

  const total = useMemo(() => alive.reduce((sum, item) => sum + item.value, 0), [alive])

  const legendItems = useMemo(
    () =>
      alive.map((item) => ({
        ...item,
        pct: pctText(item.value, total),
        amountText: amountInWan(item.value),
      })),
    [alive, total],
  )

  useEffect(() => {
    function onResize() {
      chartRef.current?.resize()
    }

    function render() {
      if (!el.current || !alive.length) return
      if (!chartRef.current) chartRef.current = echarts.init(el.current)
      const sum = total
      chartRef.current.setOption(
        {
          tooltip: {
            trigger: 'item',
            formatter: (params: { name?: string; value?: number }) => {
              const value = Number(params.value) || 0
              return `${params.name}<br/>${pctText(value, sum)}\u3000${amountInWan(value)}`
            },
          },
          series: [
            {
              type: 'pie',
              radius: ['0%', '92%'],
              center: ['50%', '50%'],
              avoidLabelOverlap: true,
              label: { show: false },
              labelLine: { show: false },
              data: alive.map((item) => ({
                name: item.name,
                value: item.value,
                itemStyle: { color: item.color },
              })),
            },
          ],
        },
        true,
      )
    }

    if (!alive.length) {
      chartRef.current?.dispose()
      chartRef.current = null
      return
    }
    render()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
    }
  }, [alive, total])

  useEffect(() => {
    return () => {
      chartRef.current?.dispose()
      chartRef.current = null
    }
  }, [])

  if (!alive.length) return <div className="budget-pie-empty">{t('noData')}</div>

  return (
    <div className="budget-pie">
      <div ref={el} className="a-disk" />
      <div className="a-legend">
        {legendItems.map((item) => (
          <div key={item.name} className="row">
            <i style={{ background: item.color }} />
            <span className="name">{item.name}</span>
            <b>{item.pct}</b>
            <em>{item.amountText}</em>
          </div>
        ))}
      </div>
      <style>{`
        .budget-pie-empty { color: #999; font-size: 12px; line-height: 1.5; }
        .budget-pie { display: flex; align-items: center; gap: 12px; }
        .budget-pie .a-disk { width: 108px; height: 108px; flex: none; }
        .budget-pie .a-legend { flex: 1; min-width: 0; }
        .budget-pie .row { display: flex; align-items: center; width: 100%; margin: 3px 0; color: #666; font-size: 12px; text-align: left; }
        .budget-pie .row i { width: 8px; height: 8px; margin-right: 6px; border-radius: 2px; flex: none; }
        .budget-pie .row .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .budget-pie .row b { margin-left: 8px; color: #333; font-weight: 600; flex: none; }
        .budget-pie .row em { margin-left: 8px; color: #333; font-style: normal; font-weight: 600; flex: none; }
      `}</style>
    </div>
  )
}
