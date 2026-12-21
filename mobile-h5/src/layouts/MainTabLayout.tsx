import { Outlet, useLocation, useNavigate } from 'react-router'
import { TabBar } from 'antd-mobile'
import { addTabIcon, billsTabIcon, mineTabIcon } from '@/components/tab-icons'

const TABS = [
  { key: '/bills', title: '账本', icon: billsTabIcon },
  { key: '/record-add', title: '记一笔', icon: addTabIcon },
  { key: '/mine', title: '我的', icon: mineTabIcon },
]

export default function MainTabLayout() {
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
          <TabBar.Item key={item.key} icon={item.icon} title={item.title} />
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
