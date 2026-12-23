import { Button, DatePicker, Input, Pagination, Radio, Select, Table, Tag } from 'antd'
import type { Dayjs } from 'dayjs'
import { useEffect, useState } from 'react'
import { getAdminSecurityEvents } from '@/api/admin'
import { dayEndTs, dayStartTs } from '@/utils/date'
import { toast } from '@/utils/toast'
import { fmtCompact } from './format'
import { actionLabel, CHANNEL_LABEL, SECURITY_ACTION_LABEL, type AdminJump } from './labels'

type Props = { jump: AdminJump | null; onConsumed: () => void }

export function SecurityEventsPanel({ jump, onConsumed }: Props) {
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
        toast.error(res.message || '加载安全事件失败')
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
              { label: '今日', value: 'today' },
              { label: '近 7 日', value: '7' },
              { label: '近 30 日', value: '30' },
              { label: '自定义', value: 'custom' },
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
            placeholder="全部种类"
            style={{ width: 140 }}
            value={action || undefined}
            onChange={(v) => setAction(v || '')}
            options={Object.entries(SECURITY_ACTION_LABEL).map(([value, label]) => ({ value, label }))}
          />
          <Select
            allowClear
            placeholder="全部结果"
            style={{ width: 110 }}
            value={outcome || undefined}
            onChange={(v) => setOutcome(v || '')}
            options={[{ value: 'success', label: '成功' }, { value: 'error', label: '失败' }]}
          />
          <Input
            allowClear
            placeholder="登录名 / 用户名 / 昵称"
            style={{ width: 200 }}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onPressEnter={() => search()}
          />
          <Button type="primary" onClick={() => search()}>查询</Button>
        </div>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title"><div><strong>安全事件</strong><span>共 {total} 条</span></div></div>
        <div className="admin-table-body">
          <Table
            size="small"
            rowKey={(r: any, i) => r.id || String(i)}
            loading={loading}
            pagination={false}
            dataSource={list}
            columns={[
              { title: '时间', width: 176, render: (_: unknown, row: any) => fmtCompact(row.createdAt) },
              { title: '种类', render: (_: unknown, row: any) => actionLabel(SECURITY_ACTION_LABEL, row.action) },
              {
                title: '结果',
                width: 80,
                render: (_: unknown, row: any) => (
                  <Tag color={row.outcome === 'success' ? 'success' : 'error'}>{row.outcome === 'success' ? '成功' : '失败'}</Tag>
                ),
              },
              { title: '登录名', dataIndex: 'loginName', ellipsis: true },
              { title: '用户', dataIndex: 'userName', ellipsis: true },
              { title: '端', width: 72, render: (_: unknown, row: any) => CHANNEL_LABEL[row.channel] || row.channel },
              { title: '来源地址', ellipsis: true, render: (_: unknown, row: any) => row.source || '—' },
              { title: '说明', dataIndex: 'detail', ellipsis: true },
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
