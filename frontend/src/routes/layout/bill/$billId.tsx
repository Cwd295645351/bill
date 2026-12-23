import { Outlet, createFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'
import { setBillContext } from '@/session'

export const Route = createFileRoute('/layout/bill/$billId')({
  component: BillIdLayout,
})

function BillIdLayout() {
  const { billId } = Route.useParams()
  useEffect(() => {
    setBillContext(billId)
  }, [billId])
  return <Outlet />
}
