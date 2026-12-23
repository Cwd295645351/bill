import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { AppHeader } from '@/components/AppHeader'
import { AssistantFab } from '@/components/assistant/AssistantFab'
import { isAuthenticated, sanitizeRedirect } from '@/session'

export const Route = createFileRoute('/layout')({
  beforeLoad: ({ location }) => {
    if (!isAuthenticated()) {
      const redirectTo = sanitizeRedirect(`${location.pathname}${location.searchStr || ''}`)
      throw redirect({ to: '/login', search: { redirect: redirectTo || undefined } })
    }
  },
  component: LayoutPage,
})

function LayoutPage() {
  return (
    <div className="flex h-screen w-screen flex-col bg-[var(--ledger-paper)]">
      <AppHeader />
      <div className="min-h-0 flex-1 overflow-hidden">
        <Outlet />
      </div>
      <AssistantFab />
    </div>
  )
}
