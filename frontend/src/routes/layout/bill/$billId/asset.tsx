import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AssetFour } from '@/components/asset/AssetFour'
import { AssetMemberDialog } from '@/components/asset/AssetMemberDialog'
import { AssetMonth } from '@/components/asset/AssetMonth'
import { AssetOverview } from '@/components/asset/AssetOverview'
import { AssetRetire } from '@/components/asset/AssetRetire'
import { AssetSankey } from '@/components/asset/AssetSankey'
import { AssetTrend } from '@/components/asset/AssetTrend'
import type { AssetMember } from '@/components/asset/types'
import { useAssetMembers } from '@/queries/asset'
import '@/styles/asset.css'

type Search = { tab?: 'overview' | 'four' }

export const Route = createFileRoute('/layout/bill/$billId/asset')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    tab: s.tab === 'four' || s.tab === 'overview' ? s.tab : undefined,
  }),
  component: AssetRoute,
})

const TAB_IDS = ['overview', 'four', 'sankey', 'month', 'trend', 'retire'] as const

function AssetRoute() {
  const { billId } = Route.useParams()
  const search = Route.useSearch()
  // 切换账本时整页状态重置
  return <AssetPage key={billId} billId={billId} initialTab={search.tab || 'overview'} />
}

// 名单未返回时复用同一个空数组，避免图表反复重绘
const NO_MEMBERS: AssetMember[] = []

function AssetPage({ billId, initialTab }: { billId: string; initialTab: string }) {
  const { t } = useTranslation('asset')
  const TABS = TAB_IDS.map((id) => ({ id, label: t('tabs.' + id) }))
  const membersQuery = useAssetMembers(billId)
  const members = membersQuery.data || NO_MEMBERS
  const [tab, setTab] = useState(initialTab)
  const [memberId, setMemberId] = useState('')
  const [memberOpen, setMemberOpen] = useState(false)
  const memberName = members.find((item) => item.id === memberId)?.name || ''

  // 选中的成员不在名单里时回到「全部」
  useEffect(() => {
    const list = membersQuery.data
    if (list && memberId && !list.some((item) => item.id === memberId)) setMemberId('')
  }, [membersQuery.data, memberId])

  return (
    <div className="asset-page">
      <div className="subbar">
        <div className="members">
          <button type="button" className={`asset-btn${memberId ? '' : ' active'}`} onClick={() => setMemberId('')}>
          {t('allMembers')}
          </button>
          {members.map((member) => (
            <button
              key={member.id}
              type="button"
              className={`asset-btn${memberId === member.id ? ' active' : ''}`}
              onClick={() => setMemberId(member.id)}
            >
              {member.name}
            </button>
          ))}
        </div>
        <div className="tabs">
          {TABS.map((item) => (
            <button key={item.id} type="button" className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 页签只做显隐，保留各页的筛选和展开状态 */}
      <main className={`page${tab === 'trend' || tab === 'sankey' ? ' fill' : ''}`}>
        <AssetOverview
          active={tab === 'overview'}
          billId={billId}
          memberId={memberId}
          memberName={memberName}
          members={members}
          onOpenMembers={() => setMemberOpen(true)}
          onSwitchTab={setTab}
        />
        <AssetFour active={tab === 'four'} billId={billId} memberId={memberId} />
        <AssetSankey active={tab === 'sankey'} billId={billId} memberId={memberId} members={members} />
        <AssetMonth active={tab === 'month'} billId={billId} memberId={memberId} />
        <AssetTrend active={tab === 'trend'} billId={billId} memberId={memberId} />
        <AssetRetire active={tab === 'retire'} billId={billId} memberId={memberId} memberName={memberName} />
      </main>

      <AssetMemberDialog
        open={memberOpen}
        billId={billId}
        members={members}
        onClose={() => setMemberOpen(false)}
        onHidden={(id) => setMemberId((current) => (current === id ? '' : current))}
      />
    </div>
  )
}
