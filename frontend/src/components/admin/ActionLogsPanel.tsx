import { Button, DatePicker, Pagination, Radio, Select, Table } from 'antd'
import type { Dayjs } from 'dayjs'
import { useEffect, useState } from 'react'
import { getAdminActionLogs } from '@/api/admin'
import { dayEndTs, dayStartTs } from '@/utils/date'
import { toast } from '@/utils/toast'
import { fmtCompact } from './format'
import { useTranslation } from 'react-i18next'
import { getActionLogLabel } from './labels'

const ADMIN_ACTION_KEYS = ['catalog_create', 'catalog_rename', 'catalog_delete', 'encryption_rotate'] as const

export function ActionLogsPanel() {
  const { t } = useTranslation(['admin', 'common'])
  const ADMIN_ACTIONS = ADMIN_ACTION_KEYS.map((value) => ({ value, label: getActionLogLabel(value) }))
  const [action, setAction] = useState('')
  const [windowMode, setWindowMode] = useState<'all' | '7' | '30' | 'custom'>('all')
  const [customRange, setCustomRange] = useState<[Dayjs, Dayjs] | null>(null)
  const [loading, setLoading] = useState(false)
  const [list, setList] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 20

  async function load(nextPage = page, nextMode = windowMode, nextAction = action) {
    setLoading(true)
    try {
      const params: Record<string, unknown> = {
        scope: 'admin',
        action: nextAction || undefined,
        page: nextPage,
        pageSize,
      }
      if (nextMode === '7' || nextMode === '30') params.range = nextMode
      else if (nextMode === 'custom' && customRange) {
        params.beginDate = dayStartTs(customRange[0].valueOf())
        params.endDate = dayEndTs(customRange[1].valueOf())
      }
      const res = await getAdminActionLogs(params)
      if (res.retCode !== 0) {
        toast.error(res.message || t('admin:actionsPanel.loadFailed'))
        return
      }
      const data = res.data as { list?: any[]; total?: number }
      setList(data?.list || [])
      setTotal(Number(data?.total) || 0)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load(1) }, [])

  function search(nextMode = windowMode) {
    setPage(1)
    void load(1, nextMode)
  }

  return (
    <div className="admin-panel">
      <div className="admin-filter">
        <div className="admin-filter-main">
          <Select
            allowClear
            placeholder={t('admin:actionsPanel.allActions')}
            style={{ width: 160 }}
            value={action || undefined}
            onChange={(v) => setAction(v || '')}
            options={ADMIN_ACTIONS}
          />
          <Radio.Group
            value={windowMode}
            optionType="button"
            options={[
              { label: t('admin:ranges.all'), value: 'all' },
              { label: t('admin:ranges.d7'), value: '7' },
              { label: t('admin:ranges.d30'), value: '30' },
              { label: t('admin:ranges.custom'), value: 'custom' },
            ]}
            onChange={(e) => {
              setWindowMode(e.target.value)
              search(e.target.value)
            }}
          />
          {windowMode === 'custom' ? (
            <DatePicker.RangePicker value={customRange} onChange={(v) => setCustomRange(v && v[0] && v[1] ? [v[0], v[1]] : null)} />
          ) : null}
          <Button type="primary" onClick={() => search()}>{t('common:actions.search')}</Button>
        </div>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title"><div><strong>{t('admin:actionsPanel.listTitle')}</strong><span>{t('admin:actionsPanel.totalCount', { total })}</span></div></div>
        <div className="admin-table-body">
          <Table
            size="small"
            rowKey={(r: any, i) => r.id || String(i)}
            loading={loading}
            pagination={false}
            dataSource={list}
            columns={[
              { title: t('admin:actionsPanel.colTime'), width: 176, render: (_: unknown, row: any) => fmtCompact(row.createdAt) },
              { title: t('admin:actionsPanel.colAction'), render: (_: unknown, row: any) => getActionLogLabel(row.action) },
              { title: t('admin:actionsPanel.colActor'), dataIndex: 'actorName', ellipsis: true },
              { title: t('admin:actionsPanel.colSummary'), dataIndex: 'summary', ellipsis: true },
              { title: t('admin:actionsPanel.colTargetKind'), dataIndex: 'targetKind', width: 116, ellipsis: true },
              { title: t('admin:actionsPanel.colTargetId'), dataIndex: 'targetId', width: 110, ellipsis: true },
            ]}
          />
        </div>
        <div className="admin-pager">
          <Pagination current={page} pageSize={pageSize} total={total} showSizeChanger={false} onChange={(p) => { setPage(p); void load(p) }} />
        </div>
      </div>
    </div>
  )
}
