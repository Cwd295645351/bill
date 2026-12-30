import { useTranslation } from 'react-i18next'
import { Radio, Spin, Table } from 'antd'
import { useEffect, useState } from 'react'
import { getAdminOverview } from '@/api/admin'
import { toast } from '@/utils/toast'
import type { AdminJump } from './labels'
import { useBoxHeight } from './use-box-height'

type OverviewData = {
  userCount: number
  billCount: number
  wechatBindCount: number
  transactionCount: number
  newUserCount: number
  newBillCount: number
  aiTotal: number
  aiSuccess: number
  successRate: number | null
  promptTokens: number
  completionTokens: number
  totalTokens: number
  transactionTrend: Array<{ date: string; count: number }>
  aiTrend: Array<{ date: string; total: number; success: number; totalTokens: number }>
  todayLoginFailCount: number
  todayPauseCount: number
  activeStreamCount: number
}

type Props = { onJump: (jump: AdminJump) => void }

export function OverviewPanel({ onJump }: Props) {
  const { t } = useTranslation(['admin', 'common'])
  const [range, setRange] = useState<7 | 30>(7)
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<OverviewData | null>(null)

  async function load(next = range) {
    setLoading(true)
    try {
      const res = await getAdminOverview({ range: next })
      if (res.retCode !== 0) {
        toast.error(res.message || t('admin:overview.loadFailed'))
        setData(null)
        return
      }
      setData(res.data as OverviewData)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  function pct(n: number) {
    return `${(Number(n) * 100).toFixed(1)}%`
  }

  return (
    <Spin spinning={loading} wrapperClassName="admin-panel">
      <div className="admin-panel">
        <div className="admin-toolbar">
          <div>
            <div className="admin-toolbar-title">{t('admin:overview.coreMetrics')}</div>
            <div className="admin-toolbar-sub">{t('admin:overview.excludeDeletedSub')}</div>
          </div>
          <Radio.Group
            size="small"
            value={range}
            optionType="button"
            options={[{ label: t('admin:ranges.d7'), value: 7 }, { label: t('admin:ranges.d30'), value: 30 }]}
            onChange={(e) => {
              const v = e.target.value as 7 | 30
              setRange(v)
              void load(v)
            }}
          />
        </div>
        {data ? (
          <>
            <div className="admin-stat-grid">
              <div className="admin-stat-item">
                <div className="label">{t('admin:overview.activeUsers')}</div>
                <div className="num">{data.userCount}</div>
                <div className="meta">{t('admin:overview.newCount', { count: data.newUserCount })}</div>
              </div>
              <div className="admin-stat-item">
                <div className="label">{t('admin:overview.activeBills')}</div>
                <div className="num">{data.billCount}</div>
                <div className="meta">{t('admin:overview.newCount', { count: data.newBillCount })}</div>
              </div>
              <div className="admin-stat-item">
                <div className="label">{t('admin:overview.wechatBound')}</div>
                <div className="num">{data.wechatBindCount}</div>
                <div className="meta">{t('admin:overview.totalBound')}</div>
              </div>
              <div className="admin-stat-item">
                <div className="label">{t('admin:overview.txCount')}</div>
                <div className="num">{data.transactionCount}</div>
                <div className="meta">{t('admin:overview.validTx')}</div>
              </div>
              <div className="admin-stat-item is-clickable" onClick={() => onJump({ tab: 'security', action: 'password_mismatch', today: true })}>
                <div className="label">{t('admin:overview.todayLoginFail')}</div>
                <div className="num">{data.todayLoginFailCount}</div>
                <div className="meta">{t('admin:overview.todayLoginFailMeta')}</div>
              </div>
              <div className="admin-stat-item is-clickable" onClick={() => onJump({ tab: 'security', action: 'login_paused', today: true })}>
                <div className="label">{t('admin:overview.todayPaused')}</div>
                <div className="num">{data.todayPauseCount}</div>
                <div className="meta">{t('admin:overview.todayPausedMeta')}</div>
              </div>
              <div className="admin-stat-item">
                <div className="label">{t('admin:overview.activeAiStreams')}</div>
                <div className="num">{data.activeStreamCount}</div>
                <div className="meta">{t('admin:overview.activeAiStreamsMeta')}</div>
              </div>
            </div>
            <div className="admin-ai-block">
              <div className="admin-ov-title">{t('admin:overview.aiSummaryTitle')}</div>
              <div className="admin-ov-sub">{t('admin:overview.aiSummarySub')}</div>
              <div className="admin-ai-stats">
                <div><span>{t('admin:overview.aiTotal')}</span><strong>{data.aiTotal}</strong></div>
                <div><span>{t('admin:overview.aiSuccess')}</span><strong>{data.aiSuccess}</strong></div>
                <div><span>{t('admin:overview.aiRate')}</span><strong>{data.successRate === null ? t('admin:notApplicable') : pct(data.successRate)}</strong></div>
                <div><span>Prompt Tokens</span><strong>{data.promptTokens}</strong></div>
                <div><span>Completion Tokens</span><strong>{data.completionTokens}</strong></div>
                <div><span>Total Tokens</span><strong>{data.totalTokens}</strong></div>
              </div>
            </div>
            <div className="admin-ov-tables">
              <TrendTable
                title={t('admin:overview.txTrendTitle')}
                sub={t('admin:overview.txTrendSub')}
                rowKey="date"
                dataSource={data.transactionTrend || []}
                columns={[
                  { title: t('admin:overview.colDate'), dataIndex: 'date' },
                  { title: t('admin:overview.colCount'), dataIndex: 'count' },
                ]}
              />
              <TrendTable
                title={t('admin:overview.aiTrendTitle')}
                sub={t('admin:overview.aiTrendSub')}
                rowKey="date"
                dataSource={data.aiTrend || []}
                columns={[
                  { title: t('admin:overview.colDate'), dataIndex: 'date' },
                  { title: t('admin:overview.colCalls'), dataIndex: 'total' },
                  { title: t('admin:overview.colSuccess'), dataIndex: 'success' },
                  { title: 'tokens', dataIndex: 'totalTokens' },
                ]}
              />
            </div>
          </>
        ) : null}
      </div>
    </Spin>
  )
}

function TrendTable({
  title,
  sub,
  rowKey,
  dataSource,
  columns,
}: {
  title: string
  sub: string
  rowKey: string
  dataSource: object[]
  columns: { title: string; dataIndex: string }[]
}) {
  const { ref, height } = useBoxHeight(39)
  return (
    <div className="admin-ov-wrap">
      <div className="admin-ov-heading">
        <div className="admin-ov-title">{title}</div>
        <div className="admin-ov-sub">{sub}</div>
      </div>
      <div className="admin-ov-body" ref={ref}>
        <Table
          size="small"
          pagination={false}
          rowKey={rowKey}
          dataSource={dataSource}
          columns={columns}
          scroll={{ y: height }}
        />
      </div>
    </div>
  )
}
