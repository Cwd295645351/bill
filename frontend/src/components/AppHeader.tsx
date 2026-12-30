import { Link, useLocation, useNavigate, useParams } from '@tanstack/react-router'
import { GlobalOutlined, UserOutlined } from '@ant-design/icons'
import { Popover } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { logout } from '@/api/common'
import { JoinBillDialog } from '@/components/JoinBillDialog'
import { ProfileDialog } from '@/components/ProfileDialog'
import { toggleLocale, useLocale } from '@/i18n'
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

const BILL_MENU_VALUES: { key: string; value: BillTab }[] = [
  { key: 'nav.record', value: 'record' },
  { key: 'nav.overview', value: 'overview' },
  { key: 'nav.annualReport', value: 'annual-report' },
  { key: 'nav.budget', value: 'budget' },
  { key: 'nav.plan', value: 'plan' },
  { key: 'nav.asset', value: 'asset' },
]


function formatCompactMoney(raw: string | number, locale: 'zh-CN' | 'en-US'): string {
  const n = Number(raw)
  if (!Number.isFinite(n)) return String(raw ?? '0.00')
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs < 10000) return n.toFixed(2)
  if (locale === 'en-US') {
    if (abs >= 1e9) return sign + (abs / 1e9).toFixed(2) + 'B'
    if (abs >= 1e6) return sign + (abs / 1e6).toFixed(2) + 'M'
    return sign + (abs / 1e3).toFixed(2) + 'k'
  }
  if (abs >= 1e8) return sign + (abs / 1e8).toFixed(2) + '亿'
  return sign + (abs / 1e4).toFixed(2) + '万'
}

export function AppHeader() {
  const { t } = useTranslation('common')
  const locale = useLocale()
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
    ? [
        ...BILL_MENU_VALUES.map((m) => ({ label: t(m.key), value: m.value })),
        ...(isAdmin ? [{ label: t('nav.admin'), value: 'admin' as const }] : []),
      ]
    : [
        { label: t('nav.bills'), value: 'bills' as const },
        ...(isAdmin ? [{ label: t('nav.admin'), value: 'admin' as const }] : []),
      ]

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
        {t('brand')}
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
      <button
        type="button"
        title={t('langSwitch.title')}
        onClick={toggleLocale}
        className="absolute right-[68px] inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[var(--ledger-line)] bg-transparent px-2.5 text-xs font-medium text-[var(--ledger-muted)] transition-colors hover:border-[var(--ledger-accent)] hover:text-[var(--ledger-accent)]"
      >
        <GlobalOutlined />
        <span>{t('langSwitch.label')}</span>
      </button>
      <Popover
        trigger="click"
        placement="bottomRight"
        open={userOpen}
        onOpenChange={setUserOpen}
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
                <div className="num is-expense" title={expenses}>{formatCompactMoney(expenses, locale)}</div>
                <div className="label">{t('userMenu.totalExpense')}</div>
              </div>
              <div className="item">
                <div className="num is-income" title={incomes}>{formatCompactMoney(incomes, locale)}</div>
                <div className="label">{t('userMenu.totalIncome')}</div>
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
              {t('userMenu.editProfile')}
            </button>
            <button
              type="button"
              className="update-info"
              onClick={() => {
                setUserOpen(false)
                setJoinOpen(true)
              }}
            >
              {t('userMenu.joinBill')}
            </button>
            <button type="button" className="logout" onClick={onLogout}>
              {t('userMenu.logout')}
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
