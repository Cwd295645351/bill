import { Link, createFileRoute } from '@tanstack/react-router'
import { Button } from 'antd'

export const Route = createFileRoute('/$')({
  component: NotFoundPage,
})

function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
      <h1 className="text-6xl text-[var(--ledger-muted)]">404</h1>
      <p>页面不存在</p>
      <Link to="/layout/bill">
        <Button type="primary">返回账本</Button>
      </Link>
    </div>
  )
}
