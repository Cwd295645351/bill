import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { CHART_COLORS, moduleTitle, topLegend } from './chart-theme'
import type { CategoryRecordsPayload } from './CategoryRecordsModal'

type Slice = { costTypeId: string; name: string; money: number }
type MemberPie = { userId: string; name: string; slices: Slice[] }
type Pies = { all?: Slice[]; members?: MemberPie[] }

type Props = {
  pies?: Pies
  onSelect: (payload: Omit<CategoryRecordsPayload, 'beginDate' | 'endDate'>) => void
}

export function TypePieChart({ pies, onSelect }: Props) {
  const slots = [
    { key: 'all', name: '全部', userId: '', slices: pies?.all || [] },
    ...((pies?.members || []).map((m) => ({ key: m.userId, name: m.name, userId: m.userId, slices: m.slices || [] }))),
  ]
  return (
    <div className="pie-grid">
      {slots.map((slot) => (
        <PieCard
          key={slot.key}
          title={slot.name}
          slices={slot.slices}
          onSlice={(slice, money) => onSelect({
            costTypeId: slice.costTypeId,
            categoryName: slice.name,
            money,
            ...(slot.userId ? { memberId: slot.userId } : {}),
          })}
        />
      ))}
    </div>
  )
}

function PieCard({
  title,
  slices,
  onSlice,
}: {
  title: string
  slices: Slice[]
  onSlice: (s: Slice, money: string | number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const onSliceRef = useRef(onSlice)
  onSliceRef.current = onSlice
  useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current)
    let total = 0
    const data = (slices || []).map((item) => {
      total += Number(item.money) || 0
      return { value: Number(item.money || 0).toFixed(2), name: item.name, costTypeId: item.costTypeId }
    })
    chart.setOption({
      // 先图例后标题，避免和滚动图例叠在同一行
      legend: topLegend({
        data: slices.map((s) => s.name),
        left: 8,
        right: 8,
        top: 6,
      }),
      title: moduleTitle(`${title}-各支出比例`, {
        left: 'center',
        top: 40,
        subtext: `总花费：${total.toFixed(2)}`,
        subtextStyle: { fontSize: 13, color: '#6b7280' },
      }),
      tooltip: { trigger: 'item', formatter: '{a} <br/>{b}: {c} ({d}%)' },
      color: CHART_COLORS,
      series: [{
        name: title,
        type: 'pie',
        selectedMode: 'single',
        radius: ['40', '50%'],
        top: 88,
        label: { formatter: '{b}({d}%)', fontSize: 14 },
        data,
      }],
    }, true)
    chart.on('click', (p: any) => {
      const slice = slices.find((s) => s.name === p.name || s.costTypeId === p.data?.costTypeId)
      if (slice) onSliceRef.current(slice, p.value ?? Number(slice.money).toFixed(2))
    })
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart.dispose()
    }
  }, [title, slices])
  return (
    <section className="panel h-full">
      <div ref={ref} className="h-full w-full" />
    </section>
  )
}
