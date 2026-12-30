import { Link, createFileRoute } from '@tanstack/react-router'
import { Button } from 'antd'
import { useTranslation } from 'react-i18next'

export const Route = createFileRoute('/$')({
  component: NotFoundPage,
})

function NotFoundPage() {
  const { t } = useTranslation('common')
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
      <h1 className="text-6xl text-[var(--ledger-muted)]">404</h1>
      <p>{t('notFound.title')}</p>
      <Link to="/layout/bill">
        <Button type="primary">{t('notFound.backToBills')}</Button>
      </Link>
    </div>
  )
}
