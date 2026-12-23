export const CHART_COLORS = ['#1f6f5b', '#c4893a', '#c2413a', '#3d8b74', '#6b7280', '#8a6a3b', '#4d6b62', '#1f7a4d', '#9b6b4a']
export const ROW_TINTS = ['#e7f3ef', '#f8f1e6', '#f8eeec', '#eef6f2', '#f3f4f6', '#f6f1ea', '#eef2f0', '#e8f5ee', '#f6f0ea']

const TITLE_STYLE = { color: '#1f2430', fontSize: 14, fontWeight: 600 as const }
const LEGEND_STYLE = { color: '#6b7280' }

/** 模块标题靠左。ECharts 6 默认居中，需显式拉回左侧 */
export function moduleTitle(text: string, extra: Record<string, unknown> = {}) {
  return {
    text,
    left: 0,
    top: 8,
    textAlign: 'left' as const,
    textStyle: TITLE_STYLE,
    ...extra,
  }
}

/** 图例放在顶部。ECharts 6 可能落到图表下方 */
export function topLegend(extra: Record<string, unknown> = {}) {
  return {
    top: 8,
    right: 8,
    type: 'scroll' as const,
    textStyle: LEGEND_STYLE,
    ...extra,
  }
}
