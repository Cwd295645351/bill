import { Outlet, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/layout/bill')({
  component: () => <Outlet />,
})
