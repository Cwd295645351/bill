import { createFileRoute } from '@tanstack/react-router'
import { Button, DatePicker, Spin, Table, Tag, Tooltip } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useMemo, useState } from 'react'
import { generateAnnualNarrative, getAnnualReport } from '@/api/annual'
import { MonthChart } from '@/components/annual/MonthChart'
import { NarrativeView } from '@/components/annual/NarrativeView'
import {
  type AnnualInsight,
  type InsightSample,
  type YoyItem,
  browserTimeZone,
  categoryYoyText,
  changeTone,
  insightSegments,
  segmentTone,
  shareChangeText,
  splitInsights,
  yoyText,
} from '@/components/annual/annual-helpers'
import { toast } from '@/utils/toast'
import '@/styles/pc-pages.css'

type Search = { year?: number }

export const Route = createFileRoute('/layout/bill/$billId/annual-report')({
  validateSearch: (s: Record<string, unknown>): Search => {
    const year = Number(s.year)
    return Number.isInteger(year) && year >= 1900 && year <= 2100 ? { year } : {}
  },
  component: AnnualPage,
})

const MIN_YEAR = 1900
const MAX_YEAR = 2100

function moneyText(value: number | undefined) {
  return Number(value || 0).toFixed(2)
}

function sampleList(value: unknown) {
  return Array.isArray(value) ? (value as InsightSample[]) : []
}

function AnnualPage() {
  const { billId } = Route.useParams()
  const search = Route.useSearch()
  const thisYear = new Date().getFullYear()
  const [selectedYear, setSelectedYear] = useState('')
  const [report, setReport] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [narrative, setNarrative] = useState('')
  const [narrativeLoading, setNarrativeLoading] = useState(false)
  const [narrativeStale, setNarrativeStale] = useState(false)

  async function loadReport(year?: string) {
    if (!billId) return
    const params: Record<string, string> = { billId }
    const timezone = browserTimeZone()
    if (timezone) params.timezone = timezone
    if (year) params.year = year
    setLoading(true)
    const res = await getAnnualReport(params)
    setLoading(false)
    if (res.retCode !== 0) {
      toast.error(res.message ? `查询年度回顾失败，${res.message}` : '查询年度回顾失败')
      return
    }
    setReport(res.data)
    setSelectedYear(String((res.data as any)?.year || year || ''))
    setNarrative('')
    setNarrativeStale(false)
  }

  useEffect(() => {
    setReport(null)
    setNarrative('')
    setNarrativeStale(false)
    setSelectedYear('')
    void loadReport(search.year ? String(search.year) : undefined)
    // 换账本时按浏览器时区取今年；有核对 query 则用所问年
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billId, search.year])

  async function createNarrative() {
    if (!report || narrativeLoading) return
    const data: Record<string, string | number> = { billId, year: report.year }
    const timezone = browserTimeZone()
    if (timezone) data.timezone = timezone
    setNarrativeLoading(true)
    const res = await generateAnnualNarrative(data)
    setNarrativeLoading(false)
    if (res.retCode !== 0) {
      toast.error(res.message || '年度文字未能生成')
      return
    }
    const result = res.data as { year: number; narrative: string; report: { totalExpense: number; totalConsumption: number; totalIncome: number } }
    setNarrative(result.narrative)
    setNarrativeStale(
      result.year !== report.year
      || result.report.totalExpense !== report.totalExpense
      || result.report.totalConsumption !== report.totalConsumption
      || result.report.totalIncome !== report.totalIncome,
    )
  }

  const insights = (report?.insights || []) as AnnualInsight[]
  const split = useMemo(() => splitInsights(insights), [insights])

  return (
    <div className="pc-annual">
      <Spin spinning={loading}>
        <div className="report-content">
          <div className="report-header">
            <div className="header-title">年度回顾</div>
            <DatePicker
              picker="year"
              value={selectedYear ? dayjs(`${selectedYear}-01-01`) : null}
              onChange={(d) => {
                if (!d) return
                const year = String(d.year())
                setSelectedYear(year)
                void loadReport(year)
              }}
              allowClear={false}
              format="YYYY 年"
              placeholder="选择年份"
              disabledDate={(d) => d.year() < MIN_YEAR || d.year() > Math.min(MAX_YEAR, thisYear)}
            />
          </div>

          {report ? (
            <div className="metric-grid">
              <div className="metric-card">
                <div className="metric-label">总支出</div>
                <div className="metric-value color-red">{moneyText(report.totalExpense)}</div>
                <div className={`metric-yoy ${changeTone(report.yoy?.totalExpense?.delta, 'expense')}`}>{yoyText(report.yoy?.totalExpense as YoyItem)}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">总投资</div>
                <div className="metric-value color-red">{moneyText(report.investCost)}</div>
                <div className={`metric-yoy ${changeTone(report.yoy?.investCost?.delta, 'income')}`}>{yoyText(report.yoy?.investCost as YoyItem)}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">总消费</div>
                <div className="metric-value color-red">{moneyText(report.totalConsumption)}</div>
                <div className={`metric-yoy ${changeTone(report.yoy?.totalConsumption?.delta, 'expense')}`}>{yoyText(report.yoy?.totalConsumption as YoyItem)}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">总收入</div>
                <div className="metric-value color-green">{moneyText(report.totalIncome)}</div>
                <div className={`metric-yoy ${changeTone(report.yoy?.totalIncome?.delta, 'income')}`}>{yoyText(report.yoy?.totalIncome as YoyItem)}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">粗算结余</div>
                <div className="metric-value">{moneyText(report.surplus)}</div>
                <div className="metric-yoy">总收入减总消费，只作参考，不是家庭资产的变化</div>
              </div>
            </div>
          ) : !loading ? <div className="empty-tip">暂无年度数据</div> : null}

          <div className="panel">
            <MonthChart year={Number(report?.year || selectedYear || thisYear)} months={report?.months || []} />
          </div>

          {report ? (
            <>
              <div className="panel">
                <div className="insight-head">
                  <div className="panel-title">规则洞察</div>
                  {insights.length ? <div className="insight-head-hint">短标签移上去可以看到完整说明。金额仍以支出分类表为准。</div> : null}
                </div>
                {insights.length ? (
                  <div className="insight-columns">
                    <InsightColumn
                      kind="warn"
                      title="需要留意"
                      empty="没有需要留意的变化"
                      items={split.warning}
                      prose={split.warningProse}
                      groups={split.warningGroups}
                    />
                    <InsightColumn
                      kind="good"
                      title="有所改善"
                      empty="没有比上年变好的项目"
                      items={split.improvement}
                      prose={split.improvementProse}
                      groups={split.improvementGroups}
                    />
                  </div>
                ) : null}
              </div>

              <div className="panel">
                <div className="panel-title">支出分类</div>
                <Table
                  className="report-table"
                  size="small"
                  rowKey={(row: any) => row.costTypeId || row.name}
                  pagination={false}
                  dataSource={report.categories || []}
                  columns={[
                    {
                      title: '分类',
                      dataIndex: 'name',
                      render: (_: string, row: any) => (
                        <>
                          {row.name}
                          {row.invest ? <Tag className="invest-tag" color="default">投资</Tag> : null}
                        </>
                      ),
                    },
                    { title: '金额', dataIndex: 'money', align: 'right', render: (v: number) => moneyText(v) },
                    {
                      title: '同比',
                      align: 'right',
                      render: (_: unknown, row: any) => (
                        <span className={changeTone(row.yoy?.delta, 'expense')}>{categoryYoyText(row.yoy)}</span>
                      ),
                    },
                    { title: '占比', dataIndex: 'share', align: 'right', render: (v: number) => `${Number(v || 0).toFixed(2)}%` },
                    {
                      title: '占比变化',
                      align: 'right',
                      render: (_: unknown, row: any) => (
                        <span className={changeTone(row.shareDelta, 'expense')}>{shareChangeText(row.shareDelta)}</span>
                      ),
                    },
                  ]}
                />
              </div>

              <div className="panel">
                <div className="panel-title">成员负担</div>
                <div className="panel-hint member-hint">按该年已保存的数量整年分摊，不使用「按累计收入分」。净额为正表示应收。</div>
                <Table
                  className="report-table"
                  size="small"
                  rowKey={(row: any) => row.userId || row.name}
                  pagination={false}
                  dataSource={report.members || []}
                  columns={[
                    { title: '成员', dataIndex: 'name' },
                    { title: '收入', dataIndex: 'income', align: 'right', render: (v: number) => moneyText(v) },
                    { title: '实付', dataIndex: 'paid', align: 'right', render: (v: number) => moneyText(v) },
                    { title: '应承担', dataIndex: 'borne', align: 'right', render: (v: number) => moneyText(v) },
                    {
                      title: '净额',
                      dataIndex: 'net',
                      align: 'right',
                      render: (v: number) => <span className={v >= 0 ? 'color-green' : 'color-red'}>{moneyText(v)}</span>,
                    },
                  ]}
                />
              </div>

              <div className="panel">
                <div className="panel-title">年度文字</div>
                <div className="panel-hint">点击后才会生成，成功一次占用 1 次每日智能解析次数。文字只供阅读，不是权威数字，请以上面的数字为准。</div>
                <Button type="primary" loading={narrativeLoading} disabled={narrativeLoading} onClick={() => void createNarrative()}>
                  生成年度回顾
                </Button>
                {narrativeStale ? <div className="stale-tip">生成期间账目有变化，文字可能与当前数字不一致。</div> : null}
                {narrative ? <NarrativeView content={narrative} /> : null}
              </div>
            </>
          ) : null}
        </div>
      </Spin>
    </div>
  )
}

function InsightColumn({
  kind,
  title,
  empty,
  items,
  prose,
  groups,
}: {
  kind: 'warn' | 'good'
  title: string
  empty: string
  items: AnnualInsight[]
  prose: AnnualInsight[]
  groups: { code: string; title: string; chips: { key: string; text: string; label: string; change: string; delta: number | null }[] }[]
}) {
  return (
    <section className="insight-section">
      <div className="insight-section-title">
        <span className={`mark mark-${kind === 'warn' ? 'warn' : 'good'}`} />
        {title}
        <span className="count">{items.length}</span>
      </div>
      {prose.map((item, index) => (
        <div className="insight-item" key={`${item.code}-${index}`}>
          <Tag color={kind === 'warn' ? 'warning' : 'success'}>{kind === 'warn' ? '警示' : '改善'}</Tag>
          <div className="insight-body">
            <div className="insight-text">
              {insightSegments(item).map((segment, i) => (
                <span key={i} className={segmentTone(segment)}>{segment.text}</span>
              ))}
            </div>
            {item.code === 'abnormal_month' ? (
              <div className="insight-samples">
                {sampleList(item.evidence.samples).map((sample, i) => (
                  <div className="sample-line" key={i}>{sample.date}　{sample.typeName}　{moneyText(sample.money)}</div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ))}
      {groups.map((group) => (
        <div className="insight-subgroup" key={group.code}>
          <div className="subgroup-label">{group.title}</div>
          <div className="insight-chips">
            {group.chips.map((chip) => (
              <Tooltip key={chip.key} title={chip.text} overlayClassName="annual-insight-tip">
                <span className="insight-chip">
                  <span className="chip-name">{chip.label}</span>
                  <span className={`chip-change ${changeTone(chip.delta, 'expense')}`}>{chip.change}</span>
                </span>
              </Tooltip>
            ))}
          </div>
        </div>
      ))}
      {items.length === 0 ? <div className="insight-empty">{empty}</div> : null}
    </section>
  )
}
