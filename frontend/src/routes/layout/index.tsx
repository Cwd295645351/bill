import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/layout/')({
  beforeLoad: () => {
    throw redirect({ to: '/layout/bill' })
  },
})
