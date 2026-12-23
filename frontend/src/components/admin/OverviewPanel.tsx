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
  const [range, setRange] = useState<7 | 30>(7)
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<OverviewData | null>(null)

  async function load(next = range) {
    setLoading(true)
    try {
      const res = await getAdminOverview({ range: next })
      if (res.retCode !== 0) {
        toast.error(res.message || '加载总览失败')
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
            <div className="admin-toolbar-title">核心指标</div>
            <div className="admin-toolbar-sub">数据统计不包含已删除记录</div>
          </div>
          <Radio.Group
            size="small"
            value={range}
            optionType="button"
            options={[{ label: '近 7 日', value: 7 }, { label: '近 30 日', value: 30 }]}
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
                <div className="label">有效用户</div>
                <div className="num">{data.userCount}</div>
                <div className="meta">新增 {data.newUserCount}</div>
              </div>
              <div className="admin-stat-item">
                <div className="label">有效账本</div>
                <div className="num">{data.billCount}</div>
                <div className="meta">新增 {data.newBillCount}</div>
              </div>
              <div className="admin-stat-item">
                <div className="label">微信绑定</div>
                <div className="num">{data.wechatBindCount}</div>
                <div className="meta">累计绑定数</div>
              </div>
              <div className="admin-stat-item">
                <div className="label">流水笔数</div>
                <div className="num">{data.transactionCount}</div>
                <div className="meta">有效流水</div>
              </div>
              <div className="admin-stat-item is-clickable" onClick={() => onJump({ tab: 'security', action: 'password_mismatch', today: true })}>
                <div className="label">今日登录失败</div>
                <div className="num">{data.todayLoginFailCount}</div>
                <div className="meta">仅密码不匹配 · 点此查看</div>
              </div>
              <div className="admin-stat-item is-clickable" onClick={() => onJump({ tab: 'security', action: 'login_paused', today: true })}>
                <div className="label">今日暂停</div>
                <div className="num">{data.todayPauseCount}</div>
                <div className="meta">暂停开始次数 · 点此查看</div>
              </div>
              <div className="admin-stat-item">
                <div className="label">在跑 AI 流</div>
                <div className="num">{data.activeStreamCount}</div>
                <div className="meta">本进程助手生成路数</div>
              </div>
            </div>
            <div className="admin-ai-block">
              <div className="admin-ov-title">AI 使用概览</div>
              <div className="admin-ov-sub">当前时间窗口内的调用情况</div>
              <div className="admin-ai-stats">
                <div><span>调用次数</span><strong>{data.aiTotal}</strong></div>
                <div><span>成功次数</span><strong>{data.aiSuccess}</strong></div>
                <div><span>成功率</span><strong>{data.successRate === null ? '不适用' : pct(data.successRate)}</strong></div>
                <div><span>Prompt Tokens</span><strong>{data.promptTokens}</strong></div>
                <div><span>Completion Tokens</span><strong>{data.completionTokens}</strong></div>
                <div><span>Total Tokens</span><strong>{data.totalTokens}</strong></div>
              </div>
            </div>
            <div className="admin-ov-tables">
              <TrendTable
                title="记账趋势"
                sub="按自然日汇总"
                rowKey="date"
                dataSource={data.transactionTrend || []}
                columns={[
                  { title: '日期', dataIndex: 'date' },
                  { title: '笔数', dataIndex: 'count' },
                ]}
              />
              <TrendTable
                title="AI 调用趋势"
                sub="调用次数与 Token 用量"
                rowKey="date"
                dataSource={data.aiTrend || []}
                columns={[
                  { title: '日期', dataIndex: 'date' },
                  { title: '调用', dataIndex: 'total' },
                  { title: '成功', dataIndex: 'success' },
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
