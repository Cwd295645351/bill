import { Button, DatePicker, Input, Pagination, Radio, Select, Table, Tag } from 'antd'
import type { Dayjs } from 'dayjs'
import { useEffect, useState } from 'react'
import { getAdminSecurityEvents } from '@/api/admin'
import { dayEndTs, dayStartTs } from '@/utils/date'
import { toast } from '@/utils/toast'
import { fmtCompact } from './format'
import { useTranslation } from 'react-i18next'
import { getChannelLabel, getSecurityActionLabel, getSecurityActionOptions, type AdminJump } from './labels'

type Props = { jump: AdminJump | null; onConsumed: () => void }

export function SecurityEventsPanel({ jump, onConsumed }: Props) {
  const { t } = useTranslation(['admin', 'common'])
  const SECURITY_ACTION_OPTIONS = getSecurityActionOptions()
  const [windowMode, setWindowMode] = useState<'today' | '7' | '30' | 'custom'>('today')
  const [customRange, setCustomRange] = useState<[Dayjs, Dayjs] | null>(null)
  const [action, setAction] = useState('')
  const [outcome, setOutcome] = useState('')
  const [keyword, setKeyword] = useState('')
  const [userId, setUserId] = useState('')
  const [loading, setLoading] = useState(false)
  const [list, setList] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 20

  function queryParams(next: {
    windowMode?: typeof windowMode
    action?: string
    outcome?: string
    keyword?: string
    userId?: string
    page?: number
    customRange?: [Dayjs, Dayjs] | null
  } = {}) {
    const mode = next.windowMode ?? windowMode
    const params: Record<string, unknown> = {
      action: (next.action ?? action) || undefined,
      outcome: (next.outcome ?? outcome) || undefined,
      keyword: (next.keyword ?? keyword).trim() || undefined,
      userId: (next.userId ?? userId) || undefined,
      page: next.page ?? page,
      pageSize,
    }
    const range = next.customRange ?? customRange
    if (mode === '7' || mode === '30') params.range = mode
    else if (mode === 'custom' && range) {
      params.beginDate = dayStartTs(range[0].valueOf())
      params.endDate = dayEndTs(range[1].valueOf())
    }
    return params
  }

  async function load(params?: Record<string, unknown>) {
    setLoading(true)
    try {
      const res = await getAdminSecurityEvents(params || queryParams())
      if (res.retCode !== 0) {
        toast.error(res.message || t('admin:security.loadFailed'))
        return
      }
      const data = res.data as { list?: any[]; total?: number }
      setList(data?.list || [])
      setTotal(Number(data?.total) || 0)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (jump?.tab === 'security') {
      const nextAction = jump.action || ''
      const nextUserId = jump.userId || ''
      const nextMode = jump.today ? 'today' : windowMode
      setAction(nextAction)
      setUserId(nextUserId)
      if (jump.today) setWindowMode('today')
      setPage(1)
      onConsumed()
      void load(queryParams({ action: nextAction, userId: nextUserId, windowMode: nextMode, page: 1 }))
      return
    }
    void load(queryParams({ page: 1 }))
    // 仅挂载时拉数；页签切换会卸载重建，避免 jump 清空后再打一次无筛选请求
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function search(overrides: Parameters<typeof queryParams>[0] = {}) {
    setPage(1)
    void load(queryParams({ ...overrides, page: 1 }))
  }

  return (
    <div className="admin-panel">
      <div className="admin-filter">
        <div className="admin-filter-main">
          <Radio.Group
            value={windowMode}
            optionType="button"
            options={[
              { label: t('admin:ranges.today'), value: 'today' },
              { label: t('admin:ranges.d7'), value: '7' },
              { label: t('admin:ranges.d30'), value: '30' },
              { label: t('admin:ranges.custom'), value: 'custom' },
            ]}
            onChange={(e) => {
              const v = e.target.value
              setWindowMode(v)
              search({ windowMode: v })
            }}
          />
          {windowMode === 'custom' ? (
            <DatePicker.RangePicker
              value={customRange}
              onChange={(v) => setCustomRange(v && v[0] && v[1] ? [v[0], v[1]] : null)}
            />
          ) : null}
          <Select
            allowClear
            placeholder={t('admin:security.allKinds')}
            style={{ width: 140 }}
            value={action || undefined}
            onChange={(v) => setAction(v || '')}
            options={SECURITY_ACTION_OPTIONS}
          />
          <Select
            allowClear
            placeholder={t('admin:security.allOutcomes')}
            style={{ width: 110 }}
            value={outcome || undefined}
            onChange={(v) => setOutcome(v || '')}
            options={[{ value: 'success', label: t('admin:success') }, { value: 'error', label: t('admin:failed') }]}
          />
          <Input
            allowClear
            placeholder={t('admin:security.keywordPlaceholder')}
            style={{ width: 200 }}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onPressEnter={() => search()}
          />
          <Button type="primary" onClick={() => search()}>{t('common:actions.search')}</Button>
        </div>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title"><div><strong>{t('admin:security.listTitle')}</strong><span>{t('admin:security.totalCount', { total })}</span></div></div>
        <div className="admin-table-body">
          <Table
            size="small"
            rowKey={(r: any, i) => r.id || String(i)}
            loading={loading}
            pagination={false}
            dataSource={list}
            columns={[
              { title: t('admin:security.colTime'), width: 176, render: (_: unknown, row: any) => fmtCompact(row.createdAt) },
              { title: t('admin:security.colKind'), render: (_: unknown, row: any) => getSecurityActionLabel(row.action) },
              {
                title: t('admin:security.colOutcome'),
                width: 100,
                render: (_: unknown, row: any) => (
                  <Tag color={row.outcome === 'success' ? 'success' : 'error'}>{row.outcome === 'success' ? t('admin:success') : t('admin:failed')}</Tag>
                ),
              },
              { title: t('admin:security.colLoginName'), dataIndex: 'loginName', ellipsis: true },
              { title: t('admin:security.colUser'), dataIndex: 'userName', ellipsis: true },
              { title: t('admin:security.colChannel'), width: 88, render: (_: unknown, row: any) => getChannelLabel(row.channel) },
              { title: t('admin:security.colSource'), ellipsis: true, render: (_: unknown, row: any) => row.source || '—' },
              { title: t('admin:security.colDetail'), dataIndex: 'detail', ellipsis: true },
            ]}
          />
        </div>
        <div className="admin-pager">
          <Pagination current={page} pageSize={pageSize} total={total} showSizeChanger={false} onChange={(p) => { setPage(p); void load(queryParams({ page: p })) }} />
        </div>
      </div>
    </div>
  )
}
