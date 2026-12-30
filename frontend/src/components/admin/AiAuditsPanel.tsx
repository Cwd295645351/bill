import { LockOutlined } from '@ant-design/icons'
import { Button, DatePicker, Input, Pagination, Radio, Select, Table, Tag } from 'antd'
import type { Dayjs } from 'dayjs'
import { useTranslation } from 'react-i18next'
import i18n from '@/i18n'
import { useEffect, useState } from 'react'
import { exportAdminAiAudits, getAdminAiAudits } from '@/api/admin'
import { dayEndTs, dayStartTs } from '@/utils/date'
import { toast } from '@/utils/toast'
import { fmtCompact } from './format'
import type { AdminJump } from './labels'

type Props = { jump: AdminJump | null; onConsumed: () => void }

function resultText(row: { errorCategory?: string; outcome?: string }) {
  if (row.errorCategory === 'aborted') return i18n.t('admin:aborted')
  return row.outcome === 'success' ? i18n.t('admin:success') : i18n.t('admin:failed')
}

function resultColor(row: { errorCategory?: string; outcome?: string }) {
  if (row.errorCategory === 'aborted') return 'warning'
  return row.outcome === 'success' ? 'success' : 'error'
}

export function AiAuditsPanel({ jump, onConsumed }: Props) {
  const { t } = useTranslation(['admin', 'common'])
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
        toast.error(res.message || t('admin:aiAudits.loadFailed'))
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
        toast.error(res.message || t('admin:aiAudits.exportFailed'))
        return
      }
      const blob: Blob = (res.data as any).blob
      const headers: Headers = (res.data as any).headers
      const ct = String(headers?.get('content-type') || blob.type || '')
      if (ct.includes('json')) {
        const text = await blob.text()
        try {
          const json = JSON.parse(text)
          toast.error(json.message || t('admin:aiAudits.exportFailed'))
        } catch {
          toast.error(t('admin:aiAudits.exportFailed'))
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
      if (truncated) toast.warning(t('admin:aiAudits.exportTruncated', { total: totalHit || t('admin:aiAudits.exportOverLimit') }))
      else toast.success(t('admin:aiAudits.exportDone'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="admin-panel">
      <div className="admin-filter">
        <div className="admin-filter-main">
          <Input allowClear placeholder={t('admin:aiAudits.userPlaceholder')} style={{ width: 150 }} value={keyword} onChange={(e) => setKeyword(e.target.value)} onPressEnter={search} />
          <Select
            allowClear
            placeholder={t('admin:aiAudits.allCapabilities')}
            style={{ width: 140 }}
            value={capability || undefined}
            onChange={(v) => setCapability(v || '')}
            options={['chat', 'parse-batch', 'parse-one', 'parse-image', 'annual-narrative'].map((v) => ({ value: v, label: v }))}
          />
          <Select
            allowClear
            placeholder={t('admin:aiAudits.allOutcomes')}
            style={{ width: 110 }}
            value={result || undefined}
            onChange={(v) => setResult(v || '')}
            options={[
              { value: 'success', label: t('admin:success') },
              { value: 'error', label: t('admin:failed') },
              { value: 'aborted', label: t('admin:aborted') },
            ]}
          />
          <Input allowClear placeholder={t('admin:aiAudits.errorCategoryPlaceholder')} style={{ width: 110 }} value={errorCategory} onChange={(e) => setErrorCategory(e.target.value)} onPressEnter={search} />
          <Input allowClear placeholder={t('admin:aiAudits.billPlaceholder')} style={{ width: 110 }} value={billKeyword} onChange={(e) => setBillKeyword(e.target.value)} onPressEnter={search} />
          <Radio.Group
            value={windowMode}
            optionType="button"
            options={[
              { label: t('admin:ranges.all'), value: 'all' },
              { label: t('admin:ranges.d7'), value: '7' },
              { label: t('admin:ranges.d30'), value: '30' },
              { label: t('admin:ranges.custom'), value: 'custom' },
            ]}
            onChange={(e) => setWindowMode(e.target.value)}
          />
          {windowMode === 'custom' ? (
            <DatePicker.RangePicker value={customRange} onChange={(v) => setCustomRange(v && v[0] && v[1] ? [v[0], v[1]] : null)} />
          ) : null}
          <Button type="primary" onClick={search}>{t('common:actions.search')}</Button>
          <Button loading={exporting} onClick={() => void exportCsv()}>{t('admin:aiAudits.exportCsv')}</Button>
        </div>
        <span className="admin-safe-tip"><LockOutlined /> {t('admin:aiAudits.safeTip')}</span>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title"><div><strong>{t('admin:aiAudits.listTitle')}</strong><span>{t('admin:aiAudits.totalCount', { total })}</span></div></div>
        <div className="admin-table-body">
          <Table
            size="small"
            rowKey={(r: any, i) => r.id || String(i)}
            loading={loading}
            pagination={false}
            dataSource={list}
            scroll={{ x: 1480 }}
            columns={[
              { title: t('admin:aiAudits.colTime'), width: 176, render: (_: unknown, row: any) => fmtCompact(row.createdAt) },
              { title: t('admin:aiAudits.colUser'), dataIndex: 'userName', ellipsis: true },
              { title: t('admin:aiAudits.colBill'), dataIndex: 'billName', ellipsis: true },
              { title: t('admin:aiAudits.colCapability'), dataIndex: 'capability', ellipsis: true },
              {
                title: t('admin:aiAudits.colOutcome'),
                width: 100,
                render: (_: unknown, row: any) => <Tag color={resultColor(row)}>{resultText(row)}</Tag>,
              },
              { title: 'intent', dataIndex: 'intent', ellipsis: true, render: (v: string) => v || '—' },
              { title: t('admin:aiAudits.colErrorCategory'), dataIndex: 'errorCategory', ellipsis: true, render: (v: string) => v || '—' },
              { title: t('admin:aiAudits.colDuration'), width: 96, render: (_: unknown, row: any) => (row.durationMs == null ? '—' : `${row.durationMs} ms`) },
              { title: t('admin:aiAudits.colDailyCount'), width: 96, render: (_: unknown, row: any) => (row.dailyCount == null || row.dailyCount === '' ? '—' : row.dailyCount) },
              { title: 'Prompt', dataIndex: 'promptTokens', width: 88 },
              { title: 'Completion', dataIndex: 'completionTokens', width: 104 },
              { title: 'Tokens', dataIndex: 'totalTokens', width: 80 },
              {
                title: t('admin:aiAudits.colUpstream'),
                width: 104,
                render: (_: unknown, row: any) => (
                  <span className={`admin-upstream${row.upstreamRequested ? ' active' : ''}`}><i />{row.upstreamRequested ? t('admin:yes') : t('admin:no')}</span>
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
