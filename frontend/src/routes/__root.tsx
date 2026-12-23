import { Outlet, createRootRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { bindGoLogin } from '@/session/nav'

export const Route = createRootRoute({
  component: RootComponent,
})

function RootComponent() {
  const navigate = useNavigate()

  useEffect(() => {
    bindGoLogin((redirect) => {
      void navigate({ to: '/login', search: { redirect: redirect || undefined } })
    })
  }, [navigate])

  return <Outlet />
}
