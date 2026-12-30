import { displayBelongName, displayCatalogName, getCurrentLocale } from '@/i18n'
import { useTranslation } from 'react-i18next'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { AssistantNavAction } from '@/components/assistant/AssistantNavAction'
import { DatePicker, NavBar, Popup, Switch, Toast } from 'antd-mobile'
import BookTabBar from '@/components/BookTabBar'
import { useMobileOverviewQuery } from '@/queries/overview'
import { getCategoryRecords, type OverviewCategory, type OverviewRecord } from '@/api/overview'

const COLORS = ['#1f6f5b', '#c4893a', '#c2413a', '#3d8b74', '#6b7280', '#8a6a3b', '#4d6b62', '#1f7a4d']
const CIRC = 2 * Math.PI * 36

type Dimension = 'month' | 'year'
type DateTarget = 'begin' | 'end'

interface Period {
  dimension: Dimension
  labelYear: number
  labelMonth: number
  begin: string
  end: string
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate()
}

function boundsOf(dim: Dimension, year: number, month: number) {
  if (dim === 'year') return { begin: `${year}-01-01`, end: `${year}-12-31` }
  return {
    begin: `${year}-${pad(month)}-01`,
    end: `${year}-${pad(month)}-${pad(daysInMonth(year, month))}`,
  }
}

function currentMonthPeriod(): Period {
  const now = new Date()
  const labelYear = now.getFullYear()
  const labelMonth = now.getMonth() + 1
  const range = boundsOf('month', labelYear, labelMonth)
  return { dimension: 'month', labelYear, labelMonth, begin: range.begin, end: range.end }
}

function periodFromQuery(params: URLSearchParams): Period | null {
  const yearText = params.get('year') || ''
  if (/^\d{4}$/.test(yearText)) {
    const year = Number(yearText)
    const range = boundsOf('year', year, 1)
    return { dimension: 'year', labelYear: year, labelMonth: 1, begin: range.begin, end: range.end }
  }
  const begin = params.get('beginDate') || ''
  const end = params.get('endDate') || ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(begin) && /^\d{4}-\d{2}-\d{2}$/.test(end)) {
    const [y, m] = begin.split('-').map(Number)
    return { dimension: 'month', labelYear: y, labelMonth: m, begin, end }
  }
  return null
}

function dotted(value: string) {
  return (value || '').replace(/-/g, '.')
}

function money(value: number) {
  return Number(value || 0).toLocaleString(getCurrentLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function barWidth(percent: string) {
  const value = Number(percent) || 0
  return `${Math.min(100, Math.max(0, value))}%`
}

function isCrossYear(start: string, finish: string) {
  if (!start || !finish) return false
  return start.slice(0, 4) !== finish.slice(0, 4)
}

function toDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

function ymd(value?: number) {
  if (!value) return ''
  const date = new Date(value)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 2h2v2h6V2h2v2h3v18H4V4h3V2zm12 8H5v10h14V10zM5 8h14V6H5v2z" />
    </svg>
  )
}

export default function OverviewView() {
  const { t, i18n } = useTranslation('overview')
  const locale = i18n.language === 'en-US' ? 'en-US' : 'zh-CN'
  const { id } = useParams()
  const billId = String(id || '')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [period, setPeriod] = useState(() => periodFromQuery(searchParams) || currentMonthPeriod())
  const [cumulative, setCumulative] = useState(false)
  const [memberId, setMemberId] = useState('')
  const [showMonth, setShowMonth] = useState(false)
  const [showYear, setShowYear] = useState(false)
  const [showDate, setShowDate] = useState(false)
  const [dateTarget, setDateTarget] = useState<DateTarget>('begin')
  const [datePickerValue, setDatePickerValue] = useState<Date | null>(null)
  const [pickerYear, setPickerYear] = useState(period.labelYear)
  const [showRecords, setShowRecords] = useState(false)
  const [recordsTitle, setRecordsTitle] = useState('')
  const [records, setRecords] = useState<OverviewRecord[]>([])
  const [recordsLoading, setRecordsLoading] = useState(false)
  const [syncedBillId, setSyncedBillId] = useState(billId)

  // 换账本后立刻用当前月与关闭的开关请求，避免先打到上一本的日期
  let activePeriod = period
  let activeCumulative = cumulative
  if (billId !== syncedBillId) {
    activePeriod = currentMonthPeriod()
    activeCumulative = false
    setSyncedBillId(billId)
    setPeriod(activePeriod)
    setCumulative(false)
    setMemberId('')
    setShowMonth(false)
    setShowYear(false)
    setShowDate(false)
    setShowRecords(false)
    setRecords([])
  }

  const {
    data: view,
    error,
    isPending,
  } = useMobileOverviewQuery(billId, activePeriod.begin, activePeriod.end, activeCumulative)

  const loadError = error ? error.message || t('loadFailed') : ''
  const loading = isPending && !view
  const crossYear = isCrossYear(activePeriod.begin, activePeriod.end)

  const titleText =
    activePeriod.dimension === 'year' ? t('yearFormat', { year: activePeriod.labelYear }) : t('yearMonthFormat', { year: activePeriod.labelYear, month: String(activePeriod.labelMonth).padStart(2, '0') })
  const prevLabel = activePeriod.dimension === 'year' ? t('prevYear') : t('prevMonth')
  const nextLabel = activePeriod.dimension === 'year' ? t('nextYear') : t('nextMonth')

  const minDate = useMemo(() => {
    const year = view?.minYear ?? new Date().getFullYear() - 10
    return new Date(year, 0, 1)
  }, [view?.minYear])
  const maxDate = useMemo(() => {
    const year = view?.maxYear ?? new Date().getFullYear() + 10
    return new Date(year, 11, 31)
  }, [view?.maxYear])

  const yearOptions = useMemo(() => {
    const now = new Date().getFullYear()
    const min = view?.minYear ?? now
    const max = view?.maxYear ?? now + 10
    const years: number[] = []
    for (let year = min; year <= max; year += 1) years.push(year)
    return years
  }, [view?.minYear, view?.maxYear])

  const rangesDiffer = Boolean(
    activeCumulative &&
      view &&
      (view.incomeBeginDate !== view.expenseBeginDate || view.incomeEndDate !== view.expenseEndDate),
  )
  const incomeTitle = rangesDiffer ? t('totalIncomeSplit') : t('totalIncome')
  const incomeNote = (() => {
    if (!activeCumulative || !view?.incomeBeginDate) return ''
    const begin = ymd(view.incomeBeginDate)
    const end = ymd(view.incomeEndDate)
    return rangesDiffer ? t('incomeRange', { begin, end }) : t('incomeRangeSame', { begin, end })
  })()
  const showMembers = (view?.members.length || 0) > 1
  const activeSlices = useMemo(() => {
    if (!view) return []
    if (!memberId) return view.categories.all
    return view.categories.members.find((item) => item.userId === memberId)?.slices || []
  }, [view, memberId])

  const arcs = useMemo(() => {
    let used = 0
    return activeSlices.map((item, index) => {
      const ratio = Math.max(0, Number(item.percent) || 0) / 100
      const length = ratio * CIRC
      const arc = {
        ...item,
        color: COLORS[index % COLORS.length],
        dash: `${length} ${CIRC - length}`,
        offset: -used,
      }
      used += length
      return arc
    })
  }, [activeSlices])

  useEffect(() => {
    if (memberId && view && !view.members.some((item) => item.userId === memberId)) {
      setMemberId('')
    }
  }, [view, memberId])

  function applyPeriod(next: Omit<Period, 'begin' | 'end'> & Partial<Pick<Period, 'begin' | 'end'>>) {
    const range = boundsOf(next.dimension, next.labelYear, next.labelMonth)
    setPeriod({ ...next, begin: range.begin, end: range.end })
  }

  function setDimension(next: Dimension) {
    if (activePeriod.dimension === next) return
    applyPeriod({ ...activePeriod, dimension: next })
  }

  function shift(step: number) {
    if (activePeriod.dimension === 'year') {
      const next = activePeriod.labelYear + step
      const min = view?.minYear
      const max = view?.maxYear
      if ((min != null && next < min) || (max != null && next > max)) return
      applyPeriod({ ...activePeriod, labelYear: next })
      return
    }
    let year = activePeriod.labelYear
    let month = activePeriod.labelMonth + step
    if (month < 1) {
      month = 12
      year -= 1
    }
    if (month > 12) {
      month = 1
      year += 1
    }
    applyPeriod({ ...activePeriod, labelYear: year, labelMonth: month })
  }

  function openCenter() {
    if (activePeriod.dimension === 'year') {
      setShowYear(true)
      return
    }
    setPickerYear(activePeriod.labelYear)
    setShowMonth(true)
  }

  function shiftPicker(step: number) {
    const next = pickerYear + step
    const min = view?.minYear
    const max = view?.maxYear
    if ((min != null && next < min) || (max != null && next > max)) return
    setPickerYear(next)
  }

  function pickMonth(month: number) {
    setShowMonth(false)
    applyPeriod({ ...activePeriod, labelYear: pickerYear, labelMonth: month })
  }

  function pickYear(year: number) {
    setShowYear(false)
    applyPeriod({ ...activePeriod, labelYear: year })
  }

  function openDate(target: DateTarget) {
    setDateTarget(target)
    setDatePickerValue(toDate(target === 'begin' ? activePeriod.begin : activePeriod.end))
    setShowDate(true)
  }

  function onDateConfirm(value: Date) {
    setShowDate(false)
    const next = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
    if (dateTarget === 'begin' && next > activePeriod.end) {
      Toast.show(t('beginAfterEnd'))
      return
    }
    if (dateTarget === 'end' && activePeriod.begin > next) {
      Toast.show(t('beginAfterEnd'))
      return
    }
    const nextBegin = dateTarget === 'begin' ? next : activePeriod.begin
    const nextEnd = dateTarget === 'end' ? next : activePeriod.end
    if (isCrossYear(nextBegin, nextEnd) && activeCumulative) {
      setCumulative(false)
      Toast.show(t('crossYearHint'))
    }
    setPeriod({ ...activePeriod, begin: nextBegin, end: nextEnd })
  }

  function onToggle(value: boolean) {
    if (isCrossYear(activePeriod.begin, activePeriod.end)) {
      setCumulative(false)
      Toast.show(t('crossYearHint'))
      return
    }
    setCumulative(value)
  }

  async function openCategory(item: OverviewCategory) {
    setRecordsTitle(displayCatalogName(item, locale))
    setRecords([])
    setShowRecords(true)
    setRecordsLoading(true)
    try {
      const res = await getCategoryRecords({
        billId,
        beginDate: activePeriod.begin,
        endDate: activePeriod.end,
        costTypeId: item.costTypeId,
        memberId: memberId || undefined,
      })
      if (res.retCode !== 0 || !res.data) {
        Toast.show(res.message || t('loadFailed'))
        setShowRecords(false)
        return
      }
      setRecords(res.data.records || [])
    } catch {
      Toast.show(t('common:networkError'))
      setShowRecords(false)
    } finally {
      setRecordsLoading(false)
    }
  }

  return (
    <div className="page overview-page">
      <NavBar onBack={() => navigate(-1)} right={<AssistantNavAction billId={billId} />}>{t('title')}</NavBar>

      <div className="period">
        <div className="dims">
          <button type="button" className={activePeriod.dimension === 'month' ? 'on' : undefined} onClick={() => setDimension('month')}>
            {t('monthTab')}
          </button>
          <button type="button" className={activePeriod.dimension === 'year' ? 'on' : undefined} onClick={() => setDimension('year')}>
            {t('yearTab')}
          </button>
        </div>
        <div className="stepper">
          <button type="button" onClick={() => shift(-1)}>
            {prevLabel}
          </button>
          <button type="button" className="center" onClick={openCenter}>
            {titleText}
          </button>
          <button type="button" onClick={() => shift(1)}>
            {nextLabel}
          </button>
        </div>
        <div className="range">
          <button type="button" className="date" onClick={() => openDate('begin')}>
            <CalendarIcon />
            <span>{dotted(activePeriod.begin)}</span>
          </button>
          <span className="to">{t('to')}</span>
          <button type="button" className="date" onClick={() => openDate('end')}>
            <CalendarIcon />
            <span>{dotted(activePeriod.end)}</span>
          </button>
        </div>
      </div>

      <div className="period cumulative">
        <div className="cumulative-row">
          <span>{t('cumulativeIncome')}</span>
          <Switch
            checked={activeCumulative}
            disabled={crossYear}
            onChange={onToggle}
            style={{ '--height': '22px', '--width': '40px', '--checked-color': '#1f6f5b' } as CSSProperties}
          />
        </div>
        {incomeNote ? <div className="note">{incomeNote}</div> : null}
      </div>

      {loadError ? <div className="error">{loadError}</div> : null}
      {loading ? <div className="loading">{t('loading')}</div> : null}

      {view ? (
        <>
          <div className="card sums">
            <div className="out">
              <span>{t('totalExpense')}</span>
              <b>{money(view.totalCost)}</b>
            </div>
            <div className="out">
              <span>{t('totalInvest')}</span>
              <b>{money(view.investCost)}</b>
            </div>
            <div className="out">
              <span>{t('totalConsumption')}</span>
              <b>{money(view.consumptionCost)}</b>
            </div>
            <div className="in">
              <span>{incomeTitle}</span>
              <b>{money(view.totalIncome)}</b>
            </div>
          </div>

          <div className="card">
            <div className="card-title">{t('incomeTitle')}</div>
            {!view.incomes.length ? <div className="muted">{t('noIncome')}</div> : null}
            {view.incomes.map((item) => (
              <div key={item.userId} className="income">
                <span>{t('memberIncome', { name: item.name })}</span>
                <b>{money(item.money)}</b>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-title">{t('settlementTitle')}</div>
            {view.lines.map((line, index) => (
              <div key={index} className="line">
                {line}
              </div>
            ))}
          </div>

          <div className="card struct">
            <div className="card-title">{t('expenseStructure')}</div>
            {showMembers ? (
              <div className="members">
                <button type="button" className={!memberId ? 'on' : undefined} onClick={() => setMemberId('')}>
                  {t('common:all')}
                </button>
                {view.members.map((member) => (
                  <button
                    key={member.userId}
                    type="button"
                    className={memberId === member.userId ? 'on' : undefined}
                    onClick={() => setMemberId(member.userId)}
                  >
                    {member.name}
                  </button>
                ))}
              </div>
            ) : null}
            {!activeSlices.length ? (
              <div className="muted">{t('noData')}</div>
            ) : (
              <>
                <div className="chart">
                  <svg viewBox="0 0 100 100" className="donut">
                    {arcs.map((arc) => (
                      <circle
                        key={arc.costTypeId}
                        cx="50"
                        cy="50"
                        r="36"
                        fill="none"
                        stroke={arc.color}
                        strokeWidth="14"
                        strokeDasharray={arc.dash}
                        strokeDashoffset={arc.offset}
                        onClick={() => openCategory(arc)}
                      />
                    ))}
                  </svg>
                </div>
                <div className="legend">
                  {arcs.map((arc) => (
                    <button key={arc.costTypeId} type="button" onClick={() => openCategory(arc)}>
                      <i style={{ background: arc.color }} />
                      <span className="legend-copy">
                        <span>{displayCatalogName(arc, locale)}</span>
                        <b>{arc.percent}%</b>
                      </span>
                    </button>
                  ))}
                </div>
                {arcs.map((arc) => (
                  <button key={arc.costTypeId} type="button" className="row" onClick={() => openCategory(arc)}>
                    <i style={{ background: arc.color }} />
                    <div className="row-main">
                      <div className="row-top">
                        <span className="name">{displayCatalogName(arc, locale)}</span>
                        <span className="pct">{arc.percent}%</span>
                        <span className="count">{t('recordCount', { count: arc.count })}</span>
                        <b>{money(arc.money)}</b>
                      </div>
                      <div className="bar">
                        <span style={{ width: barWidth(arc.percent), background: arc.color }} />
                      </div>
                    </div>
                    <span className="chev">›</span>
                  </button>
                ))}
              </>
            )}
          </div>
        </>
      ) : null}

      <BookTabBar billId={billId} active="overview" />

      <Popup
        visible={showMonth}
        onMaskClick={() => setShowMonth(false)}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="overview-sheet">
          <div className="sheet-bar">
            <button type="button" onClick={() => shiftPicker(-1)}>
              {t('prevYear')}
            </button>
            <div>{t('yearFormat', { year: pickerYear })}</div>
            <button type="button" onClick={() => shiftPicker(1)}>
              {t('nextYear')}
            </button>
          </div>
          <div className="months">
            {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
              <button key={month} type="button" onClick={() => pickMonth(month)}>
                {t('monthItem', { month })}
              </button>
            ))}
          </div>
        </div>
      </Popup>

      <Popup
        visible={showYear}
        onMaskClick={() => setShowYear(false)}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="overview-sheet years">
          {yearOptions.map((year) => (
            <button key={year} type="button" onClick={() => pickYear(year)}>
              {t('yearFormat', { year })}
            </button>
          ))}
        </div>
      </Popup>

      <DatePicker
        title={t('selectDate')}
        visible={showDate}
        value={datePickerValue ?? undefined}
        min={minDate}
        max={maxDate}
        precision="day"
        onClose={() => setShowDate(false)}
        onConfirm={onDateConfirm}
      />

      <Popup
        visible={showRecords}
        onMaskClick={() => {
          setShowRecords(false)
        }}
        position="bottom"
        bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}
      >
        <div className="overview-sheet records-sheet">
          <div className="sheet-bar">
            <button
              type="button"
              onClick={() => {
                setShowRecords(false)
              }}
            >
              {t('common:close')}
            </button>
            <div>{recordsTitle}</div>
            <span />
          </div>
          <div className="sheet-body">
            {recordsLoading ? <div className="muted">{t('loading')}</div> : null}
            {!recordsLoading && !records.length ? <div className="muted">{t('noData')}</div> : null}
            {!recordsLoading
              ? records.map((item) => (
                  <div key={item.id} className="record">
                    <div className="record-top">
                      <span>{item.date}</span>
                      <b>{money(item.money)}</b>
                    </div>
                    <div className="meta">
                      {item.payerName} · {displayBelongName(item.belongName, locale)}
                    </div>
                    {item.remark ? <div className="meta">{item.remark}</div> : null}
                  </div>
                ))
              : null}
          </div>
        </div>
      </Popup>

      <style>{`
        .overview-page {
          min-height: 100vh;
          background: #f6f5f2;
          padding-bottom: calc(16px + 50px + env(safe-area-inset-bottom));
        }
        .overview-page .adm-nav-bar { background: #fff; }
        .overview-page .period, .overview-page .card {
          margin: 12px;
          padding: 12px;
          background: #fff;
          border-radius: 12px;
        }
        .overview-page .dims,
        .overview-page .stepper,
        .overview-page .range,
        .overview-page .members {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .overview-page .dims button,
        .overview-page .stepper button,
        .overview-page .members button,
        .overview-page .months button,
        .overview-page .years button {
          border: 0;
          background: #f3f5f8;
          color: #333;
          border-radius: 8px;
          padding: 8px 0;
          font-size: 14px;
        }
        .overview-page .dims button { flex: 1; }
        .overview-page .dims button.on,
        .overview-page .members button.on { background: #1f6f5b; color: #fff; }
        .overview-page .stepper { margin-top: 10px; }
        .overview-page .stepper button { flex: 1; }
        .overview-page .stepper .center { background: #fff; font-weight: 600; }
        .overview-page .range { margin-top: 10px; }
        .overview-page .date {
          position: relative;
          flex: 1;
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
          border: 0;
          background: transparent;
          color: #222;
          font-size: 14px;
          text-align: left;
        }
        .overview-page .date svg { width: 16px; height: 16px; fill: #1f6f5b; flex: none; }
        .overview-page .date span,
        .overview-page .income span,
        .overview-page .line,
        .overview-page .name,
        .overview-page .legend span,
        .overview-page .record,
        .overview-page .meta { word-break: break-all; }
        .overview-page .to { flex: none; color: #888; }
        .overview-page .sums { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .overview-page .sums span,
        .overview-page .income span,
        .overview-page .card-title { display: block; color: #888; font-size: 12px; }
        .overview-page .sums b,
        .overview-page .income b,
        .overview-page .row b,
        .overview-page .record b {
          display: block;
          margin-top: 4px;
          color: #222;
          font-size: 16px;
          word-break: break-all;
        }
        .overview-page .sums .out b { color: #c2413a; }
        .overview-page .sums .in b,
        .overview-page .income b { color: #1f7a4d; }
        .overview-page .struct .card-title { margin-bottom: 16px; }
        .overview-page .cumulative-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .overview-page .note { margin-top: 8px; color: #666; font-size: 13px; line-height: 20px; }
        .overview-page .income,
        .overview-page .line,
        .overview-page .record {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin-top: 8px;
          font-size: 14px;
        }
        .overview-page .income { flex-direction: column; align-items: flex-start; }
        .overview-page .line { display: block; }
        .overview-page .members { flex-wrap: wrap; margin-bottom: 8px; }
        .overview-page .members button { padding: 6px 10px; }
        .overview-page .chart { display: flex; justify-content: center; margin-bottom: 16px; }
        .overview-page .donut { width: 168px; height: 168px; transform: rotate(-90deg); }
        .overview-page .donut circle { cursor: pointer; }
        .overview-page .legend {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px 8px;
          margin-bottom: 8px;
        }
        .overview-page .legend button,
        .overview-page .row {
          width: 100%;
          border: 0;
          background: transparent;
          display: flex;
          align-items: center;
          gap: 6px;
          text-align: left;
          padding: 0;
          color: #222;
          min-width: 0;
        }
        .overview-page .row { gap: 8px; padding: 8px 0; }
        .overview-page .legend button { align-items: flex-start; font-size: 12px; }
        .overview-page .legend-copy { display: flex; flex-direction: column; min-width: 0; gap: 2px; }
        .overview-page .legend i,
        .overview-page .row > i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
        .overview-page .legend i { margin-top: 3px; }
        .overview-page .legend b { font-size: 12px; font-weight: 400; color: #888; }
        .overview-page .row-main { flex: 1; min-width: 0; }
        .overview-page .row-top { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: baseline; }
        .overview-page .pct,
        .overview-page .count,
        .overview-page .meta,
        .overview-page .muted,
        .overview-page .error,
        .overview-page .loading { color: #888; font-size: 12px; }
        .overview-page .row b { margin-left: auto; font-size: 14px; }
        .overview-page .bar { height: 6px; margin-top: 6px; background: #f0f2f5; border-radius: 99px; overflow: hidden; }
        .overview-page .bar span { display: block; height: 100%; }
        .overview-page .chev { color: #bbb; font-size: 18px; }
        .overview-page .error,
        .overview-page .loading,
        .overview-page .muted { margin: 8px 12px; }
        .overview-sheet { padding: 12px 12px 24px; max-height: 70vh; overflow: auto; }
        .overview-sheet .dims button,
        .overview-sheet .stepper button,
        .overview-sheet .members button,
        .overview-sheet .months button,
        .overview-sheet .years button {
          border: 0;
          background: #f3f5f8;
          color: #333;
          border-radius: 8px;
          padding: 8px 0;
          font-size: 14px;
        }
        .overview-sheet.records-sheet { display: flex; flex-direction: column; overflow: hidden; padding: 0; }
        .overview-sheet.records-sheet .sheet-bar {
          position: relative;
          flex: none;
          margin: 0;
          padding: 14px 12px 10px;
          background: #fff;
        }
        .overview-sheet .sheet-body {
          overflow: auto;
          min-height: 0;
          max-height: calc(70vh - 52px);
          padding: 0 12px 16px;
        }
        .overview-sheet .sheet-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 12px;
          font-weight: 600;
        }
        .overview-sheet.records-sheet .sheet-bar div {
          position: absolute;
          left: 64px;
          right: 64px;
          text-align: center;
          pointer-events: none;
        }
        .overview-sheet.records-sheet .sheet-bar button { position: relative; z-index: 1; }
        .overview-sheet .sheet-bar button { border: 0; background: transparent; color: #1f6f5b; }
        .overview-sheet .months,
        .overview-sheet .years { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
        .overview-sheet .years { padding: 12px 12px 24px; max-height: 70vh; overflow: auto; }
        .overview-sheet .record { display: block; padding: 10px 0; border-top: 1px solid #f2f3f5; margin-top: 0; }
        .overview-sheet .record-top {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
        }
        .overview-sheet .record-top b { margin: 0; flex: none; text-align: right; }
        .overview-sheet .muted { color: #888; font-size: 12px; }
        .overview-sheet .meta { color: #888; font-size: 12px; word-break: break-all; }
      `}</style>
    </div>
  )
}
