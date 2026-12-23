import { LockOutlined } from '@ant-design/icons'
import { Button, DatePicker, Input, Pagination, Radio, Select, Table, Tag } from 'antd'
import type { Dayjs } from 'dayjs'
import { useEffect, useState } from 'react'
import { exportAdminAiAudits, getAdminAiAudits } from '@/api/admin'
import { dayEndTs, dayStartTs } from '@/utils/date'
import { toast } from '@/utils/toast'
import { fmtCompact } from './format'
import type { AdminJump } from './labels'

type Props = { jump: AdminJump | null; onConsumed: () => void }

function resultText(row: { errorCategory?: string; outcome?: string }) {
  if (row.errorCategory === 'aborted') return '已停止'
  return row.outcome === 'success' ? '成功' : '失败'
}

function resultColor(row: { errorCategory?: string; outcome?: string }) {
  if (row.errorCategory === 'aborted') return 'warning'
  return row.outcome === 'success' ? 'success' : 'error'
}

export function AiAuditsPanel({ jump, onConsumed }: Props) {
  const [keyword, setKeyword] = useState('')
  const [capability, setCapability] = useState('')
  const [result, setResult] = useState('')
  const [errorCategory, setErrorCategory] = useState('')
  const [billKeyword, setBillKeyword] = useState('')
  const [userId, setUserId] = useState('')
  const [windowMode, setWindowMode] = useState<'all' | '7' | '30' | 'custom'>('all')
  const [customRange, setCustomRange] = useState<[Dayjs, Dayjs] | null>(null)
  const [exporting, setExporting] = useState(false)
  const [loading, setLoading] = useState(false)
  const [list, setList] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 20

  function queryParams(withPage = true, nextUserId = userId, nextPage = page) {
    const params: Record<string, unknown> = {
      keyword: keyword.trim() || undefined,
      capability: capability || undefined,
      result: result || undefined,
      errorCategory: errorCategory.trim() || undefined,
      billKeyword: billKeyword.trim() || undefined,
      userId: nextUserId || undefined,
    }
    if (withPage) {
      params.page = nextPage
      params.pageSize = pageSize
    }
    if (windowMode === '7' || windowMode === '30') params.range = windowMode
    else if (windowMode === 'custom' && customRange) {
      params.beginDate = dayStartTs(customRange[0].valueOf())
      params.endDate = dayEndTs(customRange[1].valueOf())
    }
    return params
  }

  async function load(nextUserId = userId, nextPage = page) {
    setLoading(true)
    try {
      const res = await getAdminAiAudits(queryParams(true, nextUserId, nextPage))
      if (res.retCode !== 0) {
        toast.error(res.message || '加载审计失败')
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
    if (jump?.tab === 'ai') {
      const nextUserId = jump.userId || ''
      setUserId(nextUserId)
      setPage(1)
      onConsumed()
      void load(nextUserId, 1)
      return
    }
    void load('', 1)
    // 仅挂载时拉数；页签切换会卸载重建
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function search() {
    setPage(1)
    void load(userId, 1)
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const res = await exportAdminAiAudits(queryParams(false))
      if (res.retCode !== 0 || !(res.data as any)?.blob) {
        toast.error(res.message || '导出失败')
        return
      }
      const blob: Blob = (res.data as any).blob
      const headers: Headers = (res.data as any).headers
      const ct = String(headers?.get('content-type') || blob.type || '')
      if (ct.includes('json')) {
        const text = await blob.text()
        try {
          const json = JSON.parse(text)
          toast.error(json.message || '导出失败')
        } catch {
          toast.error('导出失败')
        }
        return
      }
      const truncated = String(headers?.get('x-export-truncated') || '') === '1'
      const totalHit = headers?.get('x-export-total')
      const href = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = href
      a.download = 'ai-audits.csv'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(href)
      if (truncated) toast.warning(`导出已截断为最近 5000 条（命中 ${totalHit || '超过上限'} 条）`)
      else toast.success('导出完成')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="admin-panel">
      <div className="admin-filter">
        <div className="admin-filter-main">
          <Input allowClear placeholder="搜索发起用户" style={{ width: 150 }} value={keyword} onChange={(e) => setKeyword(e.target.value)} onPressEnter={search} />
          <Select
            allowClear
            placeholder="全部能力"
            style={{ width: 140 }}
            value={capability || undefined}
            onChange={(v) => setCapability(v || '')}
            options={['chat', 'parse-batch', 'parse-one', 'parse-image', 'annual-narrative'].map((v) => ({ value: v, label: v }))}
          />
          <Select
            allowClear
            placeholder="全部结果"
            style={{ width: 110 }}
            value={result || undefined}
            onChange={(v) => setResult(v || '')}
            options={[
              { value: 'success', label: '成功' },
              { value: 'error', label: '失败' },
              { value: 'aborted', label: '已停止' },
            ]}
          />
          <Input allowClear placeholder="错误分类" style={{ width: 110 }} value={errorCategory} onChange={(e) => setErrorCategory(e.target.value)} onPressEnter={search} />
          <Input allowClear placeholder="账本名称" style={{ width: 110 }} value={billKeyword} onChange={(e) => setBillKeyword(e.target.value)} onPressEnter={search} />
          <Radio.Group
            value={windowMode}
            optionType="button"
            options={[
              { label: '不限', value: 'all' },
              { label: '近 7 日', value: '7' },
              { label: '近 30 日', value: '30' },
              { label: '自定义', value: 'custom' },
            ]}
            onChange={(e) => setWindowMode(e.target.value)}
          />
          {windowMode === 'custom' ? (
            <DatePicker.RangePicker value={customRange} onChange={(v) => setCustomRange(v && v[0] && v[1] ? [v[0], v[1]] : null)} />
          ) : null}
          <Button type="primary" onClick={search}>查询</Button>
          <Button loading={exporting} onClick={() => void exportCsv()}>导出 CSV</Button>
        </div>
        <span className="admin-safe-tip"><LockOutlined /> 不含 Prompt / 密钥</span>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title"><div><strong>调用记录</strong><span>共 {total} 条审计记录</span></div></div>
        <div className="admin-table-body">
          <Table
            size="small"
            rowKey={(r: any, i) => r.id || String(i)}
            loading={loading}
            pagination={false}
            dataSource={list}
            scroll={{ x: 1400 }}
            columns={[
              { title: '时间', width: 176, render: (_: unknown, row: any) => fmtCompact(row.createdAt) },
              { title: '用户', dataIndex: 'userName', ellipsis: true },
              { title: '账本', dataIndex: 'billName', ellipsis: true },
              { title: '能力', dataIndex: 'capability', ellipsis: true },
              {
                title: '结果',
                width: 80,
                render: (_: unknown, row: any) => <Tag color={resultColor(row)}>{resultText(row)}</Tag>,
              },
              { title: 'intent', dataIndex: 'intent', ellipsis: true, render: (v: string) => v || '—' },
              { title: '错误分类', dataIndex: 'errorCategory', ellipsis: true, render: (v: string) => v || '—' },
              { title: '耗时', width: 88, render: (_: unknown, row: any) => (row.durationMs == null ? '—' : `${row.durationMs} ms`) },
              { title: '当日序号', width: 88, render: (_: unknown, row: any) => (row.dailyCount == null || row.dailyCount === '' ? '—' : row.dailyCount) },
              { title: 'Prompt', dataIndex: 'promptTokens', width: 88 },
              { title: 'Completion', dataIndex: 'completionTokens', width: 104 },
              { title: 'Tokens', dataIndex: 'totalTokens', width: 80 },
              {
                title: '上游',
                width: 72,
                render: (_: unknown, row: any) => (
                  <span className={`admin-upstream${row.upstreamRequested ? ' active' : ''}`}><i />{row.upstreamRequested ? '是' : '否'}</span>
                ),
              },
            ]}
          />
        </div>
        <div className="admin-pager">
          <Pagination current={page} pageSize={pageSize} total={total} showSizeChanger={false} onChange={(p) => { setPage(p); void load(userId, p) }} />
        </div>
      </div>
    </div>
  )
}
