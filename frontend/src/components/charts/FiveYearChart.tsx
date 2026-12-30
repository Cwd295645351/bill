import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/i18n'
import { displayCatalogName } from '@/i18n/preset-catalog'
import * as echarts from 'echarts'
import { useFiveYear } from '@/queries/overview'
import { CHART_COLORS, ROW_TINTS, moduleTitle, topLegend } from './chart-theme'

export function FiveYearChart({ billId }: { billId: string }) {
  const { data } = useFiveYear(billId)
  const { t } = useTranslation('overview')
  const locale = useLocale()
  const ref = useRef<HTMLDivElement>(null)
  const payload = (data || {}) as {
    type?: string[]
    typeEn?: (string | null)[]
    members?: { userId: string; name: string }[]
    datas?: any[]
  }
  const types = payload.type || []
  const displayTypes = types.map((name, idx) => displayCatalogName({ name, nameEn: payload.typeEn?.[idx] }, locale))
  const members = payload.members || []
  const rows = payload.datas || []

  useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current)
    chart.setOption({
      title: moduleTitle(t('charts.fiveYearTitle')),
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
      xAxis: { type: 'category', boundaryGap: true, axisLabel: { fontSize: locale === 'en-US' ? 11 : 13, interval: 0, rotate: locale === 'en-US' ? 30 : 0, margin: locale === 'en-US' ? 10 : 8, color: '#6b7280' }, data: displayTypes },
      yAxis: { type: 'value', axisLabel: { fontSize: 13, color: '#6b7280' } },
      series: rows.map((item) => ({ name: item.name, type: 'bar', data: item.datas || [] })),
    }, true)
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart.dispose()
    }
  }, [data, locale])

  return (
    <section className="panel five-year">
      <div ref={ref} className="five-year-chart" />
      <div className="five-year-table">
        <table>
          <thead>
            <tr>
              <th>{t('charts.year')}</th>
              <th>{t('totalConsumption')}</th>
              <th>{t('totalExpense')}</th>
              {members.map((m) => <th key={`e-${m.userId}`}>{t('memberExpense', { name: m.name })}</th>)}
              <th>{t('totalIncome')}</th>
              {members.map((m) => <th key={`i-${m.userId}`}>{t('memberIncome', { name: m.name })}</th>)}
              {displayTypes.map((label, idx) => <th key={types[idx] || idx}>{label}</th>)}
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
