import { displayCatalogName } from '@/i18n/preset-catalog'
import { useLocale } from '@/i18n'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation('annual')
  const locale = useLocale()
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
      toast.error(res.message ? t('queryFailedWithMsg', { message: res.message }) : t('queryFailed'))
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
      toast.error(res.message || t('narrativeFailed'))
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
            <div className="header-title">{t('title')}</div>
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
              format={t('yearFormat')}
              placeholder={t('selectYear')}
              disabledDate={(d) => d.year() < MIN_YEAR || d.year() > Math.min(MAX_YEAR, thisYear)}
            />
          </div>

          {report ? (
            <div className="metric-grid">
              <div className="metric-card">
                <div className="metric-label">{t('totalExpense')}</div>
                <div className="metric-value color-red">{moneyText(report.totalExpense)}</div>
                <div className={`metric-yoy ${changeTone(report.yoy?.totalExpense?.delta, 'expense')}`}>{yoyText(report.yoy?.totalExpense as YoyItem)}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">{t('totalInvest')}</div>
                <div className="metric-value color-red">{moneyText(report.investCost)}</div>
                <div className={`metric-yoy ${changeTone(report.yoy?.investCost?.delta, 'income')}`}>{yoyText(report.yoy?.investCost as YoyItem)}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">{t('totalConsumption')}</div>
                <div className="metric-value color-red">{moneyText(report.totalConsumption)}</div>
                <div className={`metric-yoy ${changeTone(report.yoy?.totalConsumption?.delta, 'expense')}`}>{yoyText(report.yoy?.totalConsumption as YoyItem)}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">{t('totalIncome')}</div>
                <div className="metric-value color-green">{moneyText(report.totalIncome)}</div>
                <div className={`metric-yoy ${changeTone(report.yoy?.totalIncome?.delta, 'income')}`}>{yoyText(report.yoy?.totalIncome as YoyItem)}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">{t('roughBalance')}</div>
                <div className="metric-value">{moneyText(report.surplus)}</div>
                <div className="metric-yoy">{t('roughBalanceHint')}</div>
              </div>
            </div>
          ) : !loading ? <div className="empty-tip">{t('noData')}</div> : null}

          <div className="panel">
            <MonthChart year={Number(report?.year || selectedYear || thisYear)} months={report?.months || []} />
          </div>

          {report ? (
            <>
              <div className="panel">
                <div className="insight-head">
                  <div className="panel-title">{t('insightsTitle')}</div>
                  {insights.length ? <div className="insight-head-hint">{t('insightsHint')}</div> : null}
                </div>
                {insights.length ? (
                  <div className="insight-columns">
                    <InsightColumn
                      kind="warn"
                      title={t('warnTitle')}
                      empty={t('warnEmpty')}
                      items={split.warning}
                      prose={split.warningProse}
                      groups={split.warningGroups}
                    />
                    <InsightColumn
                      kind="good"
                      title={t('goodTitle')}
                      empty={t('goodEmpty')}
                      items={split.improvement}
                      prose={split.improvementProse}
                      groups={split.improvementGroups}
                    />
                  </div>
                ) : null}
              </div>

              <div className="panel">
                <div className="panel-title">{t('categoriesTitle')}</div>
                <Table
                  className="report-table"
                  size="small"
                  rowKey={(row: any) => row.costTypeId || row.name}
                  pagination={false}
                  dataSource={report.categories || []}
                  columns={[
                    {
                      title: t('colCategory'),
                      dataIndex: 'name',
                      render: (_: string, row: any) => (
                        <>
                          {displayCatalogName(row, locale)}
                          {row.invest ? <Tag className="invest-tag" color="default">{t('investTag')}</Tag> : null}
                        </>
                      ),
                    },
                    { title: t('colAmount'), dataIndex: 'money', align: 'right', render: (v: number) => moneyText(v) },
                    {
                      title: t('colYoy'),
                      align: 'right',
                      render: (_: unknown, row: any) => (
                        <span className={changeTone(row.yoy?.delta, 'expense')}>{categoryYoyText(row.yoy)}</span>
                      ),
                    },
                    { title: t('colShare'), dataIndex: 'share', align: 'right', render: (v: number) => `${Number(v || 0).toFixed(2)}%` },
                    {
                      title: t('colShareChange'),
                      align: 'right',
                      render: (_: unknown, row: any) => (
                        <span className={changeTone(row.shareDelta, 'expense')}>{shareChangeText(row.shareDelta)}</span>
                      ),
                    },
                  ]}
                />
              </div>

              <div className="panel">
                <div className="panel-title">{t('membersTitle')}</div>
                <div className="panel-hint member-hint">{t('membersHint')}</div>
                <Table
                  className="report-table"
                  size="small"
                  rowKey={(row: any) => row.userId || row.name}
                  pagination={false}
                  dataSource={report.members || []}
                  columns={[
                    { title: t('colMember'), dataIndex: 'name' },
                    { title: t('colIncome'), dataIndex: 'income', align: 'right', render: (v: number) => moneyText(v) },
                    { title: t('colPaid'), dataIndex: 'paid', align: 'right', render: (v: number) => moneyText(v) },
                    { title: t('colBorne'), dataIndex: 'borne', align: 'right', render: (v: number) => moneyText(v) },
                    {
                      title: t('colNet'),
                      dataIndex: 'net',
                      align: 'right',
                      render: (v: number) => <span className={v >= 0 ? 'color-green' : 'color-red'}>{moneyText(v)}</span>,
                    },
                  ]}
                />
              </div>

              <div className="panel">
                <div className="panel-title">{t('narrativeTitle')}</div>
                <div className="panel-hint">{t('narrativeHint')}</div>
                <Button type="primary" loading={narrativeLoading} disabled={narrativeLoading} onClick={() => void createNarrative()}>
            {t('generateNarrative')}
                </Button>
                {narrativeStale ? <div className="stale-tip">{t('narrativeStale')}</div> : null}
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
  const { t } = useTranslation('annual')
  const warnTag = t('warnTag')
  const goodTag = t('goodTag')
  return (
    <section className="insight-section">
      <div className="insight-section-title">
        <span className={`mark mark-${kind === 'warn' ? 'warn' : 'good'}`} />
        {title}
        <span className="count">{items.length}</span>
      </div>
      {prose.map((item, index) => (
        <div className="insight-item" key={`${item.code}-${index}`}>
          <Tag color={kind === 'warn' ? 'warning' : 'success'}>{kind === 'warn' ? warnTag : goodTag}</Tag>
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
              <Tooltip key={chip.key} title={chip.text} classNames={{ root: 'annual-insight-tip' }}>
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
