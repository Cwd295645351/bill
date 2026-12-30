import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { TabBar } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import {
  assetTabIcon,
  billsTabIcon,
  budgetTabIcon,
  overviewTabIcon,
  planTabIcon,
} from '@/components/tab-icons'

type TabKey = 'detail' | 'overview' | 'budget' | 'plan' | 'asset'

const TABS: { key: TabKey; titleKey: string; icon: () => ReactNode }[] = [
  { key: 'detail', titleKey: 'bookTabs.detail', icon: billsTabIcon },
  { key: 'overview', titleKey: 'bookTabs.overview', icon: overviewTabIcon },
  { key: 'budget', titleKey: 'bookTabs.budget', icon: budgetTabIcon },
  { key: 'plan', titleKey: 'bookTabs.plan', icon: planTabIcon },
  { key: 'asset', titleKey: 'bookTabs.asset', icon: assetTabIcon },
]

export default function BookTabBar({ billId, active }: { billId: string; active: TabKey }) {
  const { t } = useTranslation('common')
  const navigate = useNavigate()

  function onChange(key: string) {
    if (key === active) return
    if (key === 'detail') navigate(`/bill/${billId}`, { replace: true })
    else if (key === 'budget') navigate(`/bill/${billId}/budget`, { replace: true })
    else if (key === 'plan') navigate(`/bill/${billId}/plan`, { replace: true })
    else if (key === 'overview') navigate(`/bill/${billId}/overview`, { replace: true })
    else if (key === 'asset') navigate(`/bill/${billId}/asset`, { replace: true })
  }

  return (
    <>
      <TabBar activeKey={active} onChange={onChange} safeArea>
        {TABS.map((item) => (
          <TabBar.Item key={item.key} icon={item.icon} title={t(item.titleKey)} />
        ))}
      </TabBar>
      <style>{`
        .adm-tab-bar { position: fixed; left: 0; right: 0; bottom: 0; background: var(--ledger-surface); border-top: 1px solid var(--ledger-line); }
      `}</style>
    </>
  )
}
