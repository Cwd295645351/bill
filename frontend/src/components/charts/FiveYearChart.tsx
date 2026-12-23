import { useEffect, useRef } from 'react'
import * as echarts from 'echarts'
import { useFiveYear } from '@/queries/overview'
import { CHART_COLORS, ROW_TINTS, moduleTitle, topLegend } from './chart-theme'

export function FiveYearChart({ billId }: { billId: string }) {
  const { data } = useFiveYear(billId)
  const ref = useRef<HTMLDivElement>(null)
  const payload = (data || {}) as {
    type?: string[]
    members?: { userId: string; name: string }[]
    datas?: any[]
  }
  const types = payload.type || []
  const members = payload.members || []
  const rows = payload.datas || []

  useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current)
    chart.setOption({
      title: moduleTitle('近五年收支趋势'),
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const items = (Array.isArray(params) ? params : [params]) as { marker?: string; seriesName?: string; axisValue?: string; value?: number }[]
          if (!items.length) return ''
          const lines = items.map((item) => `${item.marker || ''}${item.seriesName || ''}: ${(Number(item.value) || 0).toFixed(2)}`)
          return `${items[0].axisValue || ''}<br/>${lines.join('<br/>')}`
        },
      },
      legend: topLegend({ data: rows.map((item) => item.name) }),
      color: CHART_COLORS,
      grid: { top: 40, left: '1%', right: '1%', bottom: '0%', containLabel: true },
      xAxis: { type: 'category', boundaryGap: true, axisLabel: { fontSize: 13, interval: 0, color: '#6b7280' }, data: types },
      yAxis: { type: 'value', axisLabel: { fontSize: 13, color: '#6b7280' } },
      series: rows.map((item) => ({ name: item.name, type: 'bar', data: item.datas || [] })),
    }, true)
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart.dispose()
    }
  }, [data])

  return (
    <section className="panel five-year">
      <div ref={ref} className="five-year-chart" />
      <div className="five-year-table">
        <table>
          <thead>
            <tr>
              <th>年份</th>
              <th>总消费</th>
              <th>总支出</th>
              {members.map((m) => <th key={`e-${m.userId}`}>{m.name}支出</th>)}
              <th>总收入</th>
              {members.map((m) => <th key={`i-${m.userId}`}>{m.name}收入</th>)}
              {types.map((t) => <th key={t}>{t}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.name} style={{ background: ROW_TINTS[index] || undefined }}>
                <td className="font-semibold">{row.name}</td>
                <td>{Number(row.consumption ?? 0).toFixed(2)}</td>
                <td>{Number(row.total ?? 0).toFixed(2)}</td>
                {members.map((m) => (
                  <td key={`e-${row.name}-${m.userId}`}>{Number(row.memberExpenses?.[m.name] ?? 0).toFixed(2)}</td>
                ))}
                <td>{Number(row.totalIncome ?? 0).toFixed(2)}</td>
                {members.map((m) => (
                  <td key={`i-${row.name}-${m.userId}`}>{Number(row.memberIncomes?.[m.name] ?? 0).toFixed(2)}</td>
                ))}
                {(row.datas || []).map((value: number, idx: number) => (
                  <td key={idx}>{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
