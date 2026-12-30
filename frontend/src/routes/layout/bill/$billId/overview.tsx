import { useTranslation } from 'react-i18next'
import { createFileRoute } from '@tanstack/react-router'
import { Button, DatePicker, Form, Switch } from 'antd'
import dayjs from 'dayjs'
import { useEffect, useState } from 'react'
import { getBalance, getSettlement } from '@/api/overview'
import { BelongStackChart } from '@/components/charts/BelongStackChart'
import { CategoryRecordsModal, type CategoryRecordsPayload } from '@/components/charts/CategoryRecordsModal'
import { FiveYearChart } from '@/components/charts/FiveYearChart'
import { TypePieChart } from '@/components/charts/TypePieChart'
import { dayEndTs, dayStartTs, pickerString } from '@/utils/date'
import { toast } from '@/utils/toast'
import '@/styles/pc-pages.css'

type Search = { beginDate?: string; endDate?: string }

export const Route = createFileRoute('/layout/bill/$billId/overview')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    beginDate: typeof s.beginDate === 'string' ? s.beginDate : undefined,
    endDate: typeof s.endDate === 'string' ? s.endDate : undefined,
  }),
  component: OverviewPage,
})

function moneyText(value: number | undefined) {
  return Number(value || 0).toFixed(2)
}

function OverviewPage() {
  const { t } = useTranslation(['overview', 'common'])
  const { billId } = Route.useParams()
  const search = Route.useSearch()
  const defaultStart = search.beginDate || dayjs().startOf('year').format('YYYY-MM-DD')
  const defaultEnd = search.endDate || dayjs().format('YYYY-MM-DD')
  const [start, setStart] = useState(defaultStart)
  const [end, setEnd] = useState(defaultEnd)
  const [byIncome, setByIncome] = useState(false)
  const [noteDirty, setNoteDirty] = useState(true)
  const [serverNote, setServerNote] = useState('')
  const [balance, setBalance] = useState<any>(null)
  const [settle, setSettle] = useState<any>(null)
  const [detail, setDetail] = useState<CategoryRecordsPayload | null>(null)
  const crossYear = dayjs(start).year() !== dayjs(end).year()
  const serverDiffer = settle && (settle.incomeBeginDate !== settle.expenseBeginDate || settle.incomeEndDate !== settle.expenseEndDate)
  const incomeLabel = serverDiffer ? t('overview:totalIncomeSettlementRange') : t('overview:totalIncome')
  const incomeRows = ((settle?.members || []) as { userId: string; name: string; income: number }[])
    .filter((item) => Number(item.income) > 0)

  const localNote = (() => {
    if (!byIncome || crossYear) return ''
    const incomeStart = dayjs(start).startOf('year')
    const same = dayjs(start).startOf('day').valueOf() === incomeStart.valueOf()
    const startStr = incomeStart.format('YYYY-MM-DD')
    const endStr = dayjs(end).format('YYYY-MM-DD')
    return same ? t('overview:incomeRangeSame', { start: startStr, end: endStr }) : t('overview:incomeRange', { start: startStr, end: endStr })
  })()
  const incomeNote = !byIncome || crossYear ? '' : (noteDirty || !serverNote ? localNote : serverNote)

  useEffect(() => {
    setByIncome(false)
    setNoteDirty(true)
    setServerNote('')
    const nextStart = search.beginDate || dayjs().startOf('year').format('YYYY-MM-DD')
    const nextEnd = search.endDate || dayjs().format('YYYY-MM-DD')
    setStart(nextStart)
    setEnd(nextEnd)
    void query(nextStart, nextEnd, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billId, search.beginDate, search.endDate])

  async function query(startDate = start, endDate = end, cumulative = byIncome) {
    const isCross = dayjs(startDate).year() !== dayjs(endDate).year()
    if (cumulative && isCross) {
      toast.warning(t('overview:crossYearWarning'))
      setByIncome(false)
      cumulative = false
    }
    const expenseBegin = dayStartTs(startDate)
    const expenseEnd = dayEndTs(endDate)
    const useCumulative = cumulative && !isCross
    const incomeBegin = useCumulative ? dayjs(expenseBegin).startOf('year').valueOf() : expenseBegin
    const rangesDiffer = useCumulative && incomeBegin !== expenseBegin
    const params = { billId, beginDate: expenseBegin, endDate: expenseEnd }
    const [bal, incomeBal, set] = await Promise.all([
      getBalance(params),
      rangesDiffer ? getBalance({ billId, beginDate: incomeBegin, endDate: expenseEnd }) : Promise.resolve(null),
      getSettlement(useCumulative ? { ...params, cumulativeIncome: true } : params),
    ])
    if (bal.retCode !== 0) {
      toast.error(bal.message ? t('overview:queryFailedWithMsg', { message: bal.message }) : t('overview:queryFailed'))
      return
    }
    if (incomeBal && incomeBal.retCode !== 0) {
      toast.error(incomeBal.message ? t('overview:queryFailedWithMsg', { message: incomeBal.message }) : t('overview:queryFailed'))
      return
    }
    if (set.retCode !== 0) {
      toast.error(set.message ? t('overview:queryFailedWithMsg', { message: set.message }) : t('overview:queryFailed'))
      return
    }
    const nextBalance = { ...(bal.data as any) }
    if (incomeBal?.data) nextBalance.totalIncomes = (incomeBal.data as any).totalIncomes
    const result = set.data as any
    setBalance(nextBalance)
    setSettle(result)
    const same = result.incomeBeginDate === result.expenseBeginDate && result.incomeEndDate === result.expenseEndDate
    const begin = dayjs(result.incomeBeginDate).format('YYYY-MM-DD')
    const finish = dayjs(result.incomeEndDate).format('YYYY-MM-DD')
    setServerNote(
      same
        ? t('overview:incomeRangeSame', { start: begin, end: finish })
        : t('overview:incomeRange', { start: begin, end: finish }),
    )
    setNoteDirty(false)
  }

  function openDetail(payload: Omit<CategoryRecordsPayload, 'beginDate' | 'endDate'>) {
    setDetail({ ...payload, beginDate: start, endDate: end })
  }

  return (
    <div className="pc-overview">
      <aside className="side">
        <div className="title">{t('overview:title')}</div>
        <div className="metrics">
          <div className="metric">
            <div className="metric-label">{t('overview:totalExpense')}</div>
            <div className="metric-value color-red">{moneyText(balance?.totalCost)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">{t('overview:totalInvest')}</div>
            <div className="metric-value color-red">{moneyText(balance?.investCost)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">{t('overview:totalConsumption')}</div>
            <div className="metric-value color-red">{moneyText(balance?.consumptionCost)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">{incomeLabel}</div>
            <div className="metric-value color-green">{moneyText(balance?.totalIncomes)}</div>
          </div>
        </div>
        <div className="income-rows">
          {incomeRows.map((item) => (
            <div className="metric" key={item.userId}>
              <div className="metric-label">{t('overview:memberIncome', { name: item.name })}</div>
              <div className="metric-value color-green">{moneyText(item.income)}</div>
            </div>
          ))}
        </div>
        <div className="query-box">
          <Form layout="vertical" size="small">
            <Form.Item label={t('overview:startTime')} required>
              <DatePicker
                value={start ? dayjs(start) : null}
                onChange={(_, s) => {
                  const next = pickerString(s)
                  setStart(next)
                  setNoteDirty(true)
                  if (dayjs(next).year() !== dayjs(end).year() && byIncome) {
                    setByIncome(false)
                    toast.warning(t('overview:crossYearWarning'))
                  }
                }}
                placeholder={t('overview:startTime')}
                allowClear={false}
                getPopupContainer={() => document.body}
                style={{ width: '100%' }}
              />
            </Form.Item>
            <Form.Item label={t('overview:endTime')} required>
              <DatePicker
                value={end ? dayjs(end) : null}
                onChange={(_, s) => {
                  const next = pickerString(s)
                  setEnd(next)
                  setNoteDirty(true)
                  if (dayjs(start).year() !== dayjs(next).year() && byIncome) {
                    setByIncome(false)
                    toast.warning(t('overview:crossYearWarning'))
                  }
                }}
                placeholder={t('overview:endTime')}
                allowClear={false}
                getPopupContainer={() => document.body}
                style={{ width: '100%' }}
              />
            </Form.Item>
            <Form.Item>
              <div className="cumulative">
                <span>{t('overview:splitByCumIncome')}</span>
                <Switch
                  checked={byIncome}
                  disabled={crossYear}
                  onChange={(v) => {
                    if (crossYear) {
                      toast.warning(t('overview:crossYearWarning'))
                      return
                    }
                    setByIncome(v)
                    setNoteDirty(true)
                  }}
                />
              </div>
              {incomeNote ? <div className="income-note">{incomeNote}</div> : null}
            </Form.Item>
            <Form.Item className="query-action">
              <Button type="primary" onClick={() => void query()}>{t('overview:query')}</Button>
            </Form.Item>
          </Form>
          <div className="settlement-lines">
            {(settle?.lines || []).map((line: string, index: number) => (
              <div className="settlement-line" key={index}>{line}</div>
            ))}
          </div>
        </div>
      </aside>
      <main className="charts">
        <FiveYearChart billId={billId} />
        <BelongStackChart rows={balance?.costTypeByBelong || []} onSelect={openDetail} />
        <TypePieChart pies={settle?.pies} onSelect={openDetail} />
      </main>
      <CategoryRecordsModal billId={billId} payload={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
