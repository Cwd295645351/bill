import { Link, useLocation, useNavigate, useParams } from '@tanstack/react-router'
import { UserOutlined } from '@ant-design/icons'
import { Popover } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { logout } from '@/api/common'
import { JoinBillDialog } from '@/components/JoinBillDialog'
import { ProfileDialog } from '@/components/ProfileDialog'
import { queryClient } from '@/queries/client'
import {
  billTabPath,
  clearSession,
  getUserInfo,
  setBillContext,
  subscribeSession,
  type BillTab,
} from '@/session'
import { currentPathForRedirect, navigateToLogin } from '@/session/nav'

const BILL_MENUS: { label: string; value: BillTab }[] = [
  { label: '记账', value: 'record' },
  { label: '概览', value: 'overview' },
  { label: '年度回顾', value: 'annual-report' },
  { label: '预算', value: 'budget' },
  { label: '计划', value: 'plan' },
  { label: '资产', value: 'asset' },
]

export function AppHeader() {
  const navigate = useNavigate()
  const location = useLocation()
  const params = useParams({ strict: false }) as { billId?: string }
  const billId = params.billId || ''
  const [, setTick] = useState(0)
  const [profileOpen, setProfileOpen] = useState(false)
  const [joinOpen, setJoinOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)

  useEffect(() => subscribeSession(() => setTick((n) => n + 1)), [])

  const user = getUserInfo()
  const isAdmin = user?.isAdmin === true

  useEffect(() => {
    if (billId) {
      const parts = location.pathname.split('/')
      const tab = (parts[parts.length - 1] || 'record') as BillTab
      setBillContext(billId, tab)
    } else if (location.pathname.includes('/admin')) {
      setBillContext(getUserInfo() ? (sessionStorage.getItem('billId') || '') : '', 'admin' as BillTab)
    } else {
      setBillContext('', 'bills')
    }
  }, [billId, location.pathname])

  const current = useMemo(() => {
    if (location.pathname.includes('/admin')) return 'admin'
    if (!billId) return 'bills'
    const parts = location.pathname.split('/')
    return parts[parts.length - 1] || 'record'
  }, [billId, location.pathname])

  const menus = billId
    ? [...BILL_MENUS, ...(isAdmin ? [{ label: '后台', value: 'admin' as const }] : [])]
    : [{ label: '账本', value: 'bills' as const }, ...(isAdmin ? [{ label: '后台', value: 'admin' as const }] : [])]

  function go(value: string) {
    if (value === 'bills') {
      void navigate({ to: '/layout/bill' })
      return
    }
    if (value === 'admin') {
      void navigate({ to: '/layout/admin' })
      return
    }
    if (!billId) return
    const tab = value as BillTab
    setBillContext(billId, tab)
    void navigate({ to: billTabPath(billId, tab) })
  }

  async function onLogout() {
    const redirect = currentPathForRedirect()
    try {
      await logout()
    } catch {
      /* 接口失败仍清本地会话 */
    }
    queryClient.clear()
    clearSession()
    navigateToLogin(redirect)
  }

  const expenses = Number(user?.expenses || 0).toFixed(2)
  const incomes = Number(user?.incomes || 0).toFixed(2)

  return (
    <header className="relative flex h-[60px] shrink-0 items-center border-b border-[var(--ledger-line)] bg-[var(--ledger-surface)]">
      <Link to="/layout/bill" className="ml-[22px] text-2xl font-bold text-[var(--ledger-ink)] no-underline hover:text-[var(--ledger-accent)]">
        记亿由薪
      </Link>
      <nav className="pc-header-nav">
        {menus.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`pc-header-menu${current === item.value ? ' is-active' : ''}`}
            onClick={() => go(item.value)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <Popover
        trigger="click"
        placement="bottomRight"
        open={userOpen}
        onOpenChange={setUserOpen}
        overlayClassName="bill-information"
        classNames={{ root: 'bill-information' }}
        content={
          <div>
            <div className="name-line">
              <div className="avatar">
                {user?.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <UserOutlined />}
              </div>
              <div className="nick-name">{user?.nickName}</div>
            </div>
            <div className="num-line">
              <div className="item">
                <div className="num is-expense">{expenses}</div>
                <div className="label">总支出</div>
              </div>
              <div className="item">
                <div className="num is-income">{incomes}</div>
                <div className="label">总收入</div>
              </div>
            </div>
            <button
              type="button"
              className="update-info"
              onClick={() => {
                setUserOpen(false)
                setProfileOpen(true)
              }}
            >
              修改个人信息
            </button>
            <button
              type="button"
              className="update-info"
              onClick={() => {
                setUserOpen(false)
                setJoinOpen(true)
              }}
            >
              加入账本
            </button>
            <button type="button" className="logout" onClick={onLogout}>
              退出登录
            </button>
          </div>
        }
      >
        <button type="button" className="header-avatar absolute right-5 flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-[var(--ledger-accent-soft)]">
          {user?.avatarUrl ? <img src={user.avatarUrl} alt="" className="size-full object-cover" /> : <UserOutlined />}
        </button>
      </Popover>
      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
      <JoinBillDialog open={joinOpen} onOpenChange={setJoinOpen} />
    </header>
  )
}
