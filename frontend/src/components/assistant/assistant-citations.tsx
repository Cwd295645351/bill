import { useTranslation } from 'react-i18next'
/**
 * 结构图（ChartSpec → 固定 Mermaid）。不渲染去页面核对入口。
 */
import { useEffect, useMemo, useRef, useState } from 'react'

export type ChartSpec = {
  kind: 'structure' | 'comparison'
  title: string
  timeLabel: string
  items: { name: string; amount: number }[]
  signed?: boolean
}

export type CitationsPayload = {
  version: number
  chart: ChartSpec | null
  /** 历史字段，忽略不渲染 */
  sources?: unknown[]
}

/** 与概览 / 预算饼图同源，补满 mermaid pie1～pie12 */
const PIE_COLORS = [
  '#1f6f5b',
  '#c4893a',
  '#c2413a',
  '#3d8b74',
  '#6b7280',
  '#8a6a3b',
  '#4d6b62',
  '#1f7a4d',
  '#9b6b4a',
  '#3a6ea8',
  '#7a8f6b',
  '#b86a5a',
] as const

const mermaidInit = {
  startOnLoad: false as const,
  securityLevel: 'strict' as const,
  theme: 'base' as const,
  themeVariables: {
    background: 'transparent',
    mainBkg: 'transparent',
    pieOpacity: '1',
    pieStrokeColor: '#eceae4',
    pieOuterStrokeColor: '#eceae4',
    pieTitleTextColor: '#1f2430',
    pieSectionTextColor: '#1f2430',
    pieLegendTextColor: '#4b5563',
    pie1: PIE_COLORS[0],
    pie2: PIE_COLORS[1],
    pie3: PIE_COLORS[2],
    pie4: PIE_COLORS[3],
    pie5: PIE_COLORS[4],
    pie6: PIE_COLORS[5],
    pie7: PIE_COLORS[6],
    pie8: PIE_COLORS[7],
    pie9: PIE_COLORS[8],
    pie10: PIE_COLORS[9],
    pie11: PIE_COLORS[10],
    pie12: PIE_COLORS[11],
    xyChart: {
      backgroundColor: 'transparent',
      titleColor: '#1f2430',
      xAxisLabelColor: '#4b5563',
      xAxisTitleColor: '#4b5563',
      xAxisTickColor: '#eceae4',
      xAxisLineColor: '#eceae4',
      yAxisLabelColor: '#4b5563',
      yAxisTitleColor: '#4b5563',
      yAxisTickColor: '#eceae4',
      yAxisLineColor: '#eceae4',
      plotColorPalette: PIE_COLORS.join(','),
    },
  },
}

const escapeMermaid = (value: string) =>
  String(value || '')
    .replace(/["#]/g, '')
    .replace(/```/g, '')
    .slice(0, 32)

export function mermaidFromChart(chart: ChartSpec): string {
  const items = chart.items.slice(0, 12)
  if (chart.kind === 'structure') {
    const lines = items.map((item) => `    "${escapeMermaid(item.name)}" : ${Number(item.amount)}`)
    return `pie title ${escapeMermaid(chart.title)}\n${lines.join('\n')}`
  }
  const cats = items.map((item) => `"${escapeMermaid(item.name)}"`).join(', ')
  const vals = items.map((item) => Number(item.amount)).join(', ')
  return `xychart-beta\n    title "${escapeMermaid(chart.title)}"\n    x-axis [${cats}]\n    bar [${vals}]`
}

function ChartMermaid({ source }: { source: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const { t } = useTranslation('assistant')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let cancelled = false
    setFailed(false)
    void import('mermaid')
      .then((mod) => {
        const mermaid = mod.default
        mermaid.initialize(mermaidInit)
        const id = `pc-chart-${Math.random().toString(36).slice(2)}`
        return mermaid.render(id, source)
      })
      .then(({ svg }) => {
        if (cancelled || !ref.current) return
        ref.current.innerHTML = svg
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [source])
  if (failed) return <div className="assistant-chart-fallback">{t('chartUnavailable')}</div>
  return <div ref={ref} className="assistant-chart" />
}

export function citationsFromMessage(message: { parts?: unknown[]; metadata?: unknown }): CitationsPayload | null {
  const parts = Array.isArray(message.parts) ? message.parts : []
  for (const part of parts) {
    const rec = part as { type?: string; data?: CitationsPayload }
    if (rec?.type === 'data-bill-citations' || rec?.type === 'bill-citations') {
      return rec.data || null
    }
  }
  const meta = message.metadata as { citations?: CitationsPayload } | undefined
  return meta?.citations || null
}

export function AssistantCitations({ citations }: { citations: CitationsPayload | null }) {
  const source = useMemo(() => (citations?.chart ? mermaidFromChart(citations.chart) : ''), [citations?.chart])
  if (!citations) return null
  const chart = citations.chart
  if (!chart || !source) return null

  return (
    <div className="assistant-citations">
      <div className="assistant-chart-wrap">
        <div className="assistant-chart-caption">
          {chart.title}
          {chart.timeLabel ? ` · ${chart.timeLabel}` : ''}
        </div>
        <ChartMermaid source={source} />
      </div>
    </div>
  )
}
