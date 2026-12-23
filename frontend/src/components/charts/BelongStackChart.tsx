import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { CHART_COLORS, moduleTitle, topLegend } from './chart-theme'
import type { CategoryRecordsPayload } from './CategoryRecordsModal'

type Slice = { costTypeId: string; name: string; money: number }
type Owner = { belongUserName: string; belongUserIds?: string[]; slices?: Slice[] }

type Props = {
  rows: Owner[]
  onSelect: (payload: Omit<CategoryRecordsPayload, 'beginDate' | 'endDate'>) => void
}

export function BelongStackChart({ rows, onSelect }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current)
    const map = new Map<string, { costTypeId: string; name: string; money: number }>()
    for (const owner of rows || []) {
      for (const slice of owner.slices || []) {
        const current = map.get(slice.costTypeId) || { costTypeId: slice.costTypeId, name: slice.name, money: 0 }
        current.money += Number(slice.money) || 0
        if (slice.name) current.name = slice.name
        map.set(slice.costTypeId, current)
      }
    }
    const types = [...map.values()].sort((a, b) => b.money - a.money || a.name.localeCompare(b.name, 'zh'))
    const empty = types.length === 0
    const typeMoney = new Map(types.map((item) => [item.costTypeId, item.money]))
    chart.setOption({
      title: moduleTitle('各支出类型的归属构成'),
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const items = (Array.isArray(params) ? params : [params]) as { marker?: string; data?: any }[]
          const first = items.find((item) => item.data)?.data
          if (!first) return ''
          const total = typeMoney.get(first.costTypeId) || 0
          const lines = items.map((item) => {
            const data = item.data
            if (!data) return ''
            const value = Number(data.value) || 0
            const percent = total ? ((value / total) * 100).toFixed(2) : '0.00'
            return `${item.marker || ''}${data.belongUserName}: ${value.toFixed(2)}（${percent}%）`
          })
          return `${first.costTypeName}<br/>合计: ${total.toFixed(2)}<br/>${lines.filter(Boolean).join('<br/>')}`
        },
      },
      legend: topLegend({ data: (rows || []).map((owner) => owner.belongUserName) }),
      color: CHART_COLORS,
      grid: { top: 48, left: '1%', right: '1%', bottom: 8, containLabel: true },
      xAxis: { type: 'category', data: types.map((item) => item.name), axisLabel: { fontSize: 13, interval: 0, color: '#6b7280' } },
      yAxis: { type: 'value', axisLabel: { fontSize: 13, color: '#6b7280' } },
      graphic: empty
        ? [{ type: 'text', left: 'center', top: 'middle', silent: true, style: { text: '该区间暂无支出', fill: '#6b7280', fontSize: 14 } }]
        : [],
      series: (rows || []).map((owner) => ({
        name: owner.belongUserName,
        type: 'bar',
        stack: 'belong',
        data: types.map((type) => {
          const slice = (owner.slices || []).find((item) => item.costTypeId === type.costTypeId)
          return {
            value: Number(slice?.money) || 0,
            costTypeId: type.costTypeId,
            costTypeName: type.name,
            belongUserIds: owner.belongUserIds || [],
            belongUserName: owner.belongUserName,
          }
        }),
      })),
    }, true)
    chart.off('click')
    chart.on('click', (params: any) => {
      const data = params?.data
      if (!data || !Number(data.value)) return
      onSelectRef.current({
        costTypeId: data.costTypeId,
        categoryName: data.costTypeName,
        money: Number(data.value).toFixed(2),
        belongExact: true,
        belongUserIds: data.belongUserIds || [],
        belongName: data.belongUserName,
      })
    })
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart.dispose()
    }
  }, [rows])
  return (
    <section className="panel stack-panel">
      <div ref={ref} className="h-full w-full" />
    </section>
  )
}
