import { Outlet, useLocation, useNavigate } from 'react-router'
import { TabBar } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { addTabIcon, billsTabIcon, mineTabIcon } from '@/components/tab-icons'

const TABS = [
  { key: '/bills', titleKey: 'tabs.bills', icon: billsTabIcon },
  { key: '/record-add', titleKey: 'tabs.recordAdd', icon: addTabIcon },
  { key: '/mine', titleKey: 'tabs.mine', icon: mineTabIcon },
]

export default function MainTabLayout() {
  const { t } = useTranslation('common')
  const location = useLocation()
  const navigate = useNavigate()
  const active = TABS.find((item) => location.pathname === item.key)?.key || '/bills'

  return (
    <div className="main-tab">
      <div className="main-tab__body">
        <Outlet />
      </div>
      <TabBar
        activeKey={active}
        onChange={(key) => navigate(key, { replace: true })}
        safeArea
      >
        {TABS.map((item) => (
          <TabBar.Item key={item.key} icon={item.icon} title={t(item.titleKey)} />
        ))}
      </TabBar>
      <style>{`
        .main-tab { min-height: 100vh; background: var(--bill-bg); padding-bottom: 50px; }
        .main-tab__body { min-height: calc(100vh - 50px); }
        .adm-tab-bar { position: fixed; left: 0; right: 0; bottom: 0; background: var(--ledger-surface); border-top: 1px solid var(--ledger-line); }
      `}</style>
    </div>
  )
}
