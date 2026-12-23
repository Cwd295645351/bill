import { createFileRoute, redirect } from '@tanstack/react-router'
import { isAuthenticated } from '@/session'

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: isAuthenticated() ? '/layout/bill' : '/login' })
  },
})
