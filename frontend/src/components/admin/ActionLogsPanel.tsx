import { Button, DatePicker, Pagination, Radio, Select, Table } from 'antd'
import type { Dayjs } from 'dayjs'
import { useEffect, useState } from 'react'
import { getAdminActionLogs } from '@/api/admin'
import { dayEndTs, dayStartTs } from '@/utils/date'
import { toast } from '@/utils/toast'
import { fmtCompact } from './format'
import { ACTION_LOG_LABEL, actionLabel } from './labels'

const ADMIN_ACTIONS = [
  { value: 'catalog_create', label: ACTION_LOG_LABEL.catalog_create },
  { value: 'catalog_rename', label: ACTION_LOG_LABEL.catalog_rename },
  { value: 'catalog_delete', label: ACTION_LOG_LABEL.catalog_delete },
  { value: 'encryption_rotate', label: ACTION_LOG_LABEL.encryption_rotate },
]

export function ActionLogsPanel() {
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
        toast.error(res.message || '加载管理操作失败')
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
            placeholder="全部操作"
            style={{ width: 160 }}
            value={action || undefined}
            onChange={(v) => setAction(v || '')}
            options={ADMIN_ACTIONS}
          />
          <Radio.Group
            value={windowMode}
            optionType="button"
            options={[
              { label: '不限', value: 'all' },
              { label: '近 7 日', value: '7' },
              { label: '近 30 日', value: '30' },
              { label: '自定义', value: 'custom' },
            ]}
            onChange={(e) => {
              setWindowMode(e.target.value)
              search(e.target.value)
            }}
          />
          {windowMode === 'custom' ? (
            <DatePicker.RangePicker value={customRange} onChange={(v) => setCustomRange(v && v[0] && v[1] ? [v[0], v[1]] : null)} />
          ) : null}
          <Button type="primary" onClick={() => search()}>查询</Button>
        </div>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title"><div><strong>管理操作</strong><span>共 {total} 条 · 不含密钥</span></div></div>
        <div className="admin-table-body">
          <Table
            size="small"
            rowKey={(r: any, i) => r.id || String(i)}
            loading={loading}
            pagination={false}
            dataSource={list}
            columns={[
              { title: '时间', width: 176, render: (_: unknown, row: any) => fmtCompact(row.createdAt) },
              { title: '操作', render: (_: unknown, row: any) => actionLabel(ACTION_LOG_LABEL, row.action) },
              { title: '操作者', dataIndex: 'actorName', ellipsis: true },
              { title: '摘要', dataIndex: 'summary', ellipsis: true },
              { title: '对象种类', dataIndex: 'targetKind', width: 100, ellipsis: true },
              { title: '对象编号', dataIndex: 'targetId', width: 100, ellipsis: true },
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
