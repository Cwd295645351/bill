import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n, { useLocale } from '@/i18n'
import { assetTypeLabel, channelLabel, formatMoney, turnaroundLabel } from '@/components/asset/shared'
import type { AssetMember, SankeyData, SankeyNode } from '@/components/asset/types'
import { useEChart } from '@/components/asset/use-echart'
import { useSankeyData } from '@/queries/asset'

type SankeyMode = 'amount' | 'ratio' | 'hidden'

const MODE_KEYS: { value: SankeyMode; key: string }[] = [
  { value: 'amount', key: 'sankey.modeAmount' },
  { value: 'ratio', key: 'sankey.modeRatio' },
  { value: 'hidden', key: 'sankey.modeHidden' },
]

const TYPE_COLOR: Record<string, string> = {
  流动资金: '#1f6f5b',
  固定资产: '#8a6a3b',
  投资理财: '#c4893a',
  应收款: '#4d6b62',
  负债: '#c2413a',
  净资产: '#1f7a4d',
  总资产: '#3d8b74',
}
const CHANNEL_COLOR = '#3d8b74'
const CYCLE_COLOR = '#6b7280'
const MEMBER_COLORS = ['#1f6f5b', '#c4893a', '#3d8b74', '#6b7280', '#8a6a3b']

type TooltipParams = { dataType?: string; data?: { name?: string; value?: number; source?: string; target?: string } }

const nodeValue = (node: SankeyNode, links: SankeyData['links']) => {
  const incoming = () => links.filter((link) => link.target === node.id).reduce((sum, link) => sum + link.value, 0)
  if (node.id === 'total') return incoming()
  const outgoing = links.filter((link) => link.source === node.id).reduce((sum, link) => sum + link.value, 0)
  return outgoing > 0 ? outgoing : incoming()
}

const displayName = (node: SankeyNode) => {
  if (node.kind === 'channel') return i18n.t('asset:sankey.channelPrefix', { name: channelLabel(node.name) })
  if (node.kind === 'cycle') return i18n.t('asset:sankey.cyclePrefix', { name: turnaroundLabel(node.name) })
  return assetTypeLabel(node.name)
}

/** 构成图用 ECharts 桑基图。标注在前端切换，数字仍是实际金额 */
function buildOption(data: SankeyData, mode: SankeyMode, showMember: boolean, members: AssetMember[]) {
  const nodes = data.nodes || []
  const links = (data.links || []).filter((link) => link.value > 0)
  const total =
    links.filter((link) => link.source === 'total').reduce((sum, link) => sum + link.value, 0) ||
    links.filter((link) => link.target === 'total').reduce((sum, link) => sum + link.value, 0)

  const memberColor = (name: string) => {
    const index = members.findIndex((item) => item.name === name)
    return MEMBER_COLORS[(index < 0 ? 0 : index) % MEMBER_COLORS.length]
  }

  const nodeColor = (node: SankeyNode) => {
    if (node.id === 'net') return TYPE_COLOR['净资产']
    if (node.kind === 'debt' || node.id === 'debt') return TYPE_COLOR['负债']
    if (node.id === 'total') return TYPE_COLOR['总资产']
    if (node.kind === 'channel') return CHANNEL_COLOR
    if (node.kind === 'cycle') return CYCLE_COLOR
    if (TYPE_COLOR[node.name]) return TYPE_COLOR[node.name]
    const parentId = data.links.find((link) => link.target === node.id)?.source
    const parent = nodes.find((item) => item.id === parentId)
    return TYPE_COLOR[parent?.name || ''] || '#1f6f5b'
  }

  return {
    tooltip: {
      trigger: 'item',
      formatter: (params: TooltipParams) => {
        if (params.dataType === 'edge') {
          const source = nodes.find((item) => item.id === params.data?.source)
          const target = nodes.find((item) => item.id === params.data?.target)
          return `${source ? displayName(source) : ''} → ${target ? displayName(target) : ''}<br/>${formatMoney(params.data?.value)}`
        }
        const node = nodes.find((item) => item.id === params.data?.name)
        return `${node ? displayName(node) : ''}<br/>${formatMoney(node ? nodeValue(node, links) : params.data?.value)}`
      },
    },
    series: [
      {
        type: 'sankey',
        left: 40,
        right: 240,
        top: 16,
        bottom: 16,
        nodeWidth: 16,
        nodeGap: 12,
        nodeAlign: 'justify',
        draggable: false,
        emphasis: { focus: 'adjacency' },
        lineStyle: { color: 'gradient', opacity: 0.38, curveness: 0.5 },
        data: nodes.map((node) => {
          const value = nodeValue(node, links)
          const valueText =
            mode === 'hidden'
              ? ''
              : mode === 'ratio'
                ? ` ${total > 0 ? ((value / total) * 100).toFixed(1) : '0.0'}%`
                : ` ${formatMoney(value)}`
          const detail = node.detail ? ` · ${node.detail}` : ''
          const badge = showMember && node.memberName ? `{badge|${node.memberName}} ` : ''
          return {
            name: node.id,
            itemStyle: { color: nodeColor(node) },
            label: {
              formatter: `${badge}${displayName(node)}${detail}${valueText}`,
              color: '#1f2430',
              fontSize: 16,
              rich: {
                badge: {
                  backgroundColor: memberColor(node.memberName || ''),
                  color: '#fff',
                  borderRadius: 3,
                  padding: [2, 4],
                  fontSize: 11,
                },
              },
            },
          }
        }),
        links: links.map((link) => ({ source: link.source, target: link.target, value: link.value })),
      },
    ],
  }
}

type Props = { active: boolean; billId: string; memberId: string; members: AssetMember[] }

export function AssetSankey({ active, billId, memberId, members }: Props) {
  const { t } = useTranslation('asset')
  const locale = useLocale()
  void locale
  const MODES = MODE_KEYS.map((m) => ({ value: m.value, label: t(m.key) }))
  const [mode, setMode] = useState<SankeyMode>('amount')
  const result = useSankeyData(billId, memberId, active).data
  const option = useMemo(
    () => (result ? buildOption(result.data, mode, !result.memberId, members) : undefined),
    [result, mode, members],
  )
  const host = useEChart(option, active)

  return (
    <section className="sankey-panel" style={active ? undefined : { display: 'none' }}>
      <div className="sankey-wrap">
        <div className="seg">
          {MODES.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`asset-btn${mode === item.value ? ' active' : ''}`}
              onClick={() => setMode(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div ref={host} className="sankey" />
      </div>
    </section>
  )
}
