import { lazy, Suspense, useEffect, useRef } from 'react'
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router'
import { useTranslation } from 'react-i18next'
import { useSessionStore } from '@/stores/session'
import { useAssetViewStore } from '@/stores/asset-view'
import { setLoginNavigator } from '@/router/nav'
import MainTabLayout from '@/layouts/MainTabLayout'
import LoginView from '@/views/login/LoginView'

const BillsView = lazy(() => import('@/views/bills/BillsView'))
const RecordAddView = lazy(() => import('@/views/record-add/RecordAddView'))
const MineView = lazy(() => import('@/views/mine/MineView'))
const JoinView = lazy(() => import('@/views/join/JoinView'))
const BillDetailView = lazy(() => import('@/views/bill-detail/BillDetailView'))
const BudgetView = lazy(() => import('@/views/budget/BudgetView'))
const PlanView = lazy(() => import('@/views/plan/PlanView'))
const OverviewView = lazy(() => import('@/views/overview/OverviewView'))
const AssistantView = lazy(() => import('@/views/assistant/AssistantView'))
const AssetOverviewView = lazy(() => import('@/views/asset/OverviewView'))
const AssetFourView = lazy(() => import('@/views/asset/FourView'))
const AssetMonthView = lazy(() => import('@/views/asset/MonthView'))
const AssetTrendView = lazy(() => import('@/views/asset/TrendView'))
const AssetRetireView = lazy(() => import('@/views/asset/RetireView'))
const AssetFormView = lazy(() => import('@/views/asset/FormView'))
const AssetRecordsView = lazy(() => import('@/views/asset/RecordsView'))
const AssetMembersView = lazy(() => import('@/views/asset/MembersView'))
const RecordCreateView = lazy(() => import('@/views/record-create/RecordCreateView'))
const RecordEditView = lazy(() => import('@/views/record-edit/RecordEditView'))
const RecordSearchView = lazy(() => import('@/views/record-search/RecordSearchView'))

function RequireAuth() {
  const location = useLocation()
  const authed = useSessionStore((s) => s.isAuthenticated())
  if (!authed) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }
  return <Outlet />
}

function LoginGate() {
  const authed = useSessionStore((s) => s.isAuthenticated())
  const [searchParams] = useSearchParams()
  if (authed) {
    const redirect = searchParams.get('redirect') || ''
    if (redirect.startsWith('/') && !redirect.startsWith('//')) {
      return <Navigate to={redirect} replace />
    }
    return <Navigate to="/bills" replace />
  }
  return <LoginView />
}

function AssetResetWatcher() {
  const location = useLocation()
  const reset = useAssetViewStore((s) => s.reset)
  const prevRef = useRef(location.pathname)
  useEffect(() => {
    const wasAsset = prevRef.current.includes('/asset')
    const nowAsset = location.pathname.includes('/asset')
    if (wasAsset && !nowAsset) reset()
    prevRef.current = location.pathname
  }, [location.pathname, reset])
  return null
}

function NavigatorBridge() {
  const navigate = useNavigate()
  useEffect(() => {
    setLoginNavigator((redirect) => {
      navigate(redirect && redirect !== '/login' ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login', {
        replace: true,
      })
    })
  }, [navigate])
  return null
}

function Fallback() {
  const { t } = useTranslation('common')
  return <div className="page page-pad muted">{t('loading')}</div>
}

export default function AppRouter() {
  return (
    <BrowserRouter basename="/mobile/">
      <NavigatorBridge />
      <AssetResetWatcher />
      <Suspense fallback={<Fallback />}>
        <Routes>
          <Route path="/login" element={<LoginGate />} />
          <Route element={<RequireAuth />}>
            <Route path="/join" element={<JoinView />} />
            <Route element={<MainTabLayout />}>
              <Route path="/bills" element={<BillsView />} />
              <Route path="/record-add" element={<RecordAddView />} />
              <Route path="/mine" element={<MineView />} />
            </Route>
            <Route path="/bill/:id" element={<BillDetailView />} />
            <Route path="/bill/:id/budget" element={<BudgetView />} />
            <Route path="/bill/:id/plan" element={<PlanView />} />
            <Route path="/bill/:id/overview" element={<OverviewView />} />
            <Route path="/bill/:id/assistant" element={<AssistantView />} />
            <Route path="/bill/:id/asset" element={<AssetOverviewView />} />
            <Route path="/bill/:id/asset/four" element={<AssetFourView />} />
            <Route path="/bill/:id/asset/month" element={<AssetMonthView />} />
            <Route path="/bill/:id/asset/trend" element={<AssetTrendView />} />
            <Route path="/bill/:id/asset/retire" element={<AssetRetireView />} />
            <Route path="/bill/:id/asset/form" element={<AssetFormView />} />
            <Route path="/bill/:id/asset/records" element={<AssetRecordsView />} />
            <Route path="/bill/:id/asset/members" element={<AssetMembersView />} />
            <Route path="/record/create" element={<RecordCreateView />} />
            <Route path="/record/edit" element={<RecordEditView />} />
            <Route path="/record/search" element={<RecordSearchView />} />
          </Route>
          <Route path="/" element={<Navigate to="/bills" replace />} />
          <Route path="*" element={<Navigate to="/bills" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
