import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import * as echarts from 'echarts'
import { useLocale } from '@/i18n'
import { displayCatalogName } from '@/i18n/preset-catalog'
import { CHART_COLORS, moduleTitle, topLegend } from './chart-theme'
import type { CategoryRecordsPayload } from './CategoryRecordsModal'

type Slice = { costTypeId: string; name: string; nameEn?: string | null; money: number }
type MemberPie = { userId: string; name: string; slices: Slice[] }
type Pies = { all?: Slice[]; members?: MemberPie[] }

type Props = {
  pies?: Pies
  onSelect: (payload: Omit<CategoryRecordsPayload, 'beginDate' | 'endDate'>) => void
}

export function TypePieChart({ pies, onSelect }: Props) {
  const { t } = useTranslation('overview')
  const locale = useLocale()
  const slots = [
    { key: 'all', name: t('all'), userId: '', slices: pies?.all || [] },
    ...((pies?.members || []).map((m) => ({ key: m.userId, name: m.name, userId: m.userId, slices: m.slices || [] }))),
  ]
  return (
    <div className="pie-grid">
      {slots.map((slot) => (
        <PieCard
          key={slot.key}
          title={slot.name}
          slices={slot.slices}
          locale={locale}
          onSlice={(slice, money) => onSelect({
            costTypeId: slice.costTypeId,
            categoryName: displayCatalogName(slice, locale),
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
  locale,
  onSlice,
}: {
  title: string
  slices: Slice[]
  locale: 'zh-CN' | 'en-US'
  onSlice: (s: Slice, money: string | number) => void
}) {
  const { t } = useTranslation('overview')
  const ref = useRef<HTMLDivElement>(null)
  const onSliceRef = useRef(onSlice)
  onSliceRef.current = onSlice
  useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current)
    let total = 0
    const data = (slices || []).map((item) => {
      total += Number(item.money) || 0
      return { value: Number(item.money || 0).toFixed(2), name: displayCatalogName(item, locale), costTypeId: item.costTypeId }
    })
    chart.setOption({
      legend: topLegend({
        data: data.map((d) => d.name),
        left: 8,
        right: 8,
        top: 6,
      }),
      title: moduleTitle(t('charts.pieTitle', { title }), {
        left: 'center',
        top: 40,
        subtext: t('charts.pieTotal', { total: total.toFixed(2) }),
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
      const slice = slices.find((s) => s.costTypeId === p.data?.costTypeId || displayCatalogName(s, locale) === p.name)
      if (slice) onSliceRef.current(slice, p.value ?? Number(slice.money).toFixed(2))
    })
    const onResize = () => chart.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      chart.dispose()
    }
  }, [title, slices, locale, t])
  return (
    <section className="panel h-full">
      <div ref={ref} className="h-full w-full" />
    </section>
  )
}
