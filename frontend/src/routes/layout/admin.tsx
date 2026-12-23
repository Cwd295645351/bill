import {
  AppstoreOutlined,
  BarChartOutlined,
  BookOutlined,
  FileTextOutlined,
  LockOutlined,
  RobotOutlined,
  UserOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { useState } from 'react'
import { ActionLogsPanel } from '@/components/admin/ActionLogsPanel'
import { AiAuditsPanel } from '@/components/admin/AiAuditsPanel'
import { BillsPanel } from '@/components/admin/BillsPanel'
import { CatalogDefaultsPanel } from '@/components/admin/CatalogDefaultsPanel'
import { ADMIN_NAV, type AdminJump, type AdminTab } from '@/components/admin/labels'
import { OverviewPanel } from '@/components/admin/OverviewPanel'
import { SecurityEventsPanel } from '@/components/admin/SecurityEventsPanel'
import { UsersPanel } from '@/components/admin/UsersPanel'
import { getUserInfo } from '@/session'
import { toast } from '@/utils/toast'
import '@/styles/admin.css'

export const Route = createFileRoute('/layout/admin')({
  beforeLoad: () => {
    if (getUserInfo()?.isAdmin !== true) {
      toast.warning('非管理员没有权限')
      throw redirect({ to: '/layout/bill' })
    }
  },
  component: AdminPage,
})

const NAV_ICON: Record<AdminTab, typeof BarChartOutlined> = {
  overview: BarChartOutlined,
  security: WarningOutlined,
  users: UserOutlined,
  bills: BookOutlined,
  ai: RobotOutlined,
  catalog: AppstoreOutlined,
  actions: FileTextOutlined,
}

function AdminPage() {
  const [tab, setTab] = useState<AdminTab>('overview')
  const [jump, setJump] = useState<AdminJump | null>(null)
  const current = ADMIN_NAV.find((item) => item.value === tab) || ADMIN_NAV[0]

  function navigate(next: AdminJump) {
    setJump(next)
    setTab(next.tab)
  }

  return (
    <div className="admin-page">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-mark">运</div>
          <div>
            <div className="admin-brand-title">运营后台</div>
            <div className="admin-brand-subtitle">Operations</div>
          </div>
        </div>
        <nav className="admin-nav">
          {ADMIN_NAV.map((item) => {
            const Icon = NAV_ICON[item.value]
            return (
              <button
                key={item.value}
                type="button"
                className={`admin-nav-item${tab === item.value ? ' active' : ''}`}
                onClick={() => setTab(item.value)}
              >
                <Icon />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
        <div className="admin-sidebar-tip">
          <LockOutlined />
          <span>仅指定管理员可访问</span>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-page-header">
          <h1>{current.label}</h1>
          <p>{current.description}</p>
        </header>
        <section className="admin-content">
          {tab === 'overview' ? <OverviewPanel onJump={navigate} /> : null}
          {tab === 'security' ? <SecurityEventsPanel jump={jump} onConsumed={() => setJump(null)} /> : null}
          {tab === 'users' ? <UsersPanel onJump={navigate} /> : null}
          {tab === 'bills' ? <BillsPanel /> : null}
          {tab === 'ai' ? <AiAuditsPanel jump={jump} onConsumed={() => setJump(null)} /> : null}
          {tab === 'catalog' ? <CatalogDefaultsPanel /> : null}
          {tab === 'actions' ? <ActionLogsPanel /> : null}
        </section>
      </main>
    </div>
  )
}
