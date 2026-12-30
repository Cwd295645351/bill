import { Button, Checkbox, DatePicker, Form, Input, Modal } from 'antd'
import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n, { useLocale } from '@/i18n'
import { saveRetirePlan } from '@/api/asset'
import { changeClass, changeText, formatMoney } from '@/components/asset/shared'
import type { RetireView } from '@/components/asset/types'
import { useEChart } from '@/components/asset/use-echart'
import { notifyFail, reloadAssets, useRetirePlan } from '@/queries/asset'

type Years = 3 | 5
const YEAR_OPTIONS: Years[] = [3, 5]

const monthIndexOf = (text?: string | null) => {
  if (!text || !/^\d{4}-\d{2}$/.test(text)) return null
  const [year, month] = text.split('-').map(Number)
  return year * 12 + month - 1
}
const monthNameOf = (index: number) => i18n.t('asset:retire.monthFmt', { year: Math.floor(index / 12), month: String((index % 12) + 1).padStart(2, '0') })
const spanText = (months: number) => {
  const years = Math.floor(months / 12)
  const rest = months % 12
  if (!years) return i18n.t('asset:retire.spanMonths', { months: rest })
  return rest ? i18n.t('asset:retire.spanYearsMonths', { years, months: rest }) : i18n.t('asset:retire.spanYears', { years })
}

/** 金额进度与时间进度 */
function buildProgress(view: RetireView) {
  const plan = view.plan
  const current = view.netWorth || 0
  const now = dayjs()
  const nowIndex = now.year() * 12 + now.month()
  const startIndex = monthIndexOf(plan?.startMonth)
  const targetIndex = monthIndexOf(plan?.targetMonth)
  const hasTarget = targetIndex != null && startIndex != null
  const amountRate = plan && plan.amount > 0 ? Math.max(0, Math.min(current / plan.amount, 1)) : 0
  const timeTotal = hasTarget ? targetIndex - startIndex : 0
  const timeRate =
    startIndex != null && timeTotal > 0 ? Math.max(0, Math.min((nowIndex - startIndex) / timeTotal, 1)) : 1
  const leftMonths = hasTarget ? Math.max(targetIndex - nowIndex, 0) : 0
  return {
    hasTarget,
    amountPercent: `${(amountRate * 100).toFixed(1)}%`,
    timePercent: `${(timeRate * 100).toFixed(1)}%`,
    ahead: amountRate >= timeRate,
    targetText: hasTarget ? monthNameOf(targetIndex) : i18n.t('asset:retire.unset'),
    startText: startIndex == null ? '' : monthNameOf(startIndex),
    leftText: leftMonths ? spanText(leftMonths) : i18n.t('asset:retire.expired'),
    nowIndex,
    targetIndex,
    leftMonths,
  }
}

/** 按月均结余推算结论 */
function buildVerdict(view: RetireView, info: ReturnType<typeof buildProgress>, saving: number) {
  const plan = view.plan
  const current = view.netWorth || 0
  const gap = Math.max((plan?.amount || 0) - current, 0)
  const empty = { bad: false, title: '', tone: '', reachMonths: '', reachWhen: '', verdict: '', extra: '' }
  if (!plan) return empty
  if (gap <= 0) {
    return {
      ...empty,
      title: i18n.t('asset:retire.reachedTitle'),
      tone: 'up',
      extra: i18n.t('asset:retire.reachedExtra', { current: formatMoney(current), over: formatMoney(current - plan.amount) }),
    }
  }
  if (saving <= 0) {
    const byTarget = info.hasTarget
      ? i18n.t('asset:retire.needPerMonth', { amount: formatMoney(info.leftMonths > 0 ? gap / info.leftMonths : gap) })
      : i18n.t('asset:retire.noTargetTimeNote')
    return {
      ...empty,
      bad: true,
      title: i18n.t('asset:retire.unreachableTitle'),
      tone: 'down',
      extra: i18n.t('asset:retire.unreachableExtra', { gap: formatMoney(gap), byTarget }),
    }
  }
  const months = Math.ceil(gap / saving)
  const reachIndex = info.nowIndex + months
  const base = i18n.t('asset:retire.gapBase', { gap: formatMoney(gap), saving: formatMoney(saving) })
  if (!info.hasTarget || info.targetIndex == null) {
    return { ...empty, reachMonths: spanText(months), reachWhen: monthNameOf(reachIndex), extra: base }
  }
  const diff = info.targetIndex - reachIndex
  const need = info.leftMonths > 0 ? gap / info.leftMonths : gap
  return {
    bad: diff < 0,
    title: '',
    tone: diff >= 0 ? 'up' : 'down',
    reachMonths: spanText(months),
    reachWhen: monthNameOf(reachIndex),
    verdict: diff >= 0 ? i18n.t('asset:retire.earlierBy', { span: spanText(diff) }) : i18n.t('asset:retire.laterBy', { span: spanText(-diff) }),
    extra: `${base}${i18n.t('asset:retire.needPerMonth', { amount: formatMoney(need) })}`,
  }
}

/** 目标进度：有目标时间时从起点资产匀速上涨，否则画水平线 */
function goalSeries(view: RetireView) {
  const plan = view.plan
  const series = view.series || []
  if (!plan) return []
  const base = series.find((item) => item.value != null)?.value ?? 0
  const startIndex = monthIndexOf(series[0]?.month)
  const targetIndex = monthIndexOf(plan.targetMonth)
  const totalMonths = targetIndex != null && startIndex != null ? Math.max(targetIndex - startIndex, 1) : 1
  return series.map((_, offset) => {
    if (!plan.targetMonth) return plan.amount
    return Math.round((base + ((plan.amount - base) * offset) / totalMonths) * 100) / 100
  })
}

function buildChartNote(view: RetireView) {
  const plan = view.plan
  const series = view.series || []
  if (!plan || !series.length) return i18n.t('asset:retire.chartEmptyNote')
  const startIndex = monthIndexOf(series[0].month)
  const endIndex = monthIndexOf(series[series.length - 1].month)
  const range = startIndex != null && endIndex != null ? i18n.t('asset:retire.chartRange', { start: monthNameOf(startIndex), end: monthNameOf(endIndex) }) : ''
  const targetIndex = monthIndexOf(plan.targetMonth)
  const hasTarget = Boolean(plan.targetMonth)
  const lastValue = series[series.length - 1]?.value
  const goal = goalSeries(view)[series.length - 1]
  const gapNow = lastValue == null ? null : lastValue - goal
  const compared = hasTarget ? i18n.t('asset:retire.comparedProgress') : i18n.t('asset:retire.comparedAmount')
  const gapText =
    gapNow == null
      ? i18n.t('asset:retire.noThisMonthSnapshot')
      : gapNow >= 0
        ? i18n.t('asset:retire.aboveTarget', { compared, amount: formatMoney(gapNow) })
        : i18n.t('asset:retire.belowTarget', { compared, amount: formatMoney(Math.abs(gapNow)) })
  const goalNote =
    hasTarget && targetIndex != null
      ? i18n.t('asset:retire.goalLineLinear', { targetDate: monthNameOf(targetIndex), amount: formatMoney(plan.amount) })
      : i18n.t('asset:retire.goalLineFlat', { amount: formatMoney(plan.amount) })
  return i18n.t('asset:retire.chartSummary', { range, goalNote, gapText })
}

function buildOption(view: RetireView) {
  const series = view.series || []
  return {
    tooltip: { trigger: 'axis', valueFormatter: (value: unknown) => formatMoney(value == null ? null : Number(value)) },
    legend: { top: 0, left: 0, data: [i18n.t('asset:retire.seriesActual'), i18n.t('asset:retire.seriesTarget')] },
    grid: { left: 96, right: 24, top: 36, bottom: 32 },
    xAxis: { type: 'category', boundaryGap: false, data: series.map((item) => item.month) },
    yAxis: { type: 'value', scale: true, axisLabel: { formatter: (value: number) => formatMoney(value) } },
    series: [
      {
        name: i18n.t('asset:retire.seriesActual'),
        type: 'line',
        showSymbol: false,
        connectNulls: false,
        color: '#1f6f5b',
        areaStyle: { opacity: 0.12 },
        data: series.map((item) => item.value),
      },
      {
        name: i18n.t('asset:retire.seriesTarget'),
        type: 'line',
        showSymbol: false,
        color: '#c4893a',
        lineStyle: { type: 'dashed', width: 2 },
        data: goalSeries(view),
      },
    ],
  }
}

function YearSwitch({ value, onChange }: { value: Years; onChange: (value: Years) => void }) {
  const { t } = useTranslation('asset')
  return (
    <div className="seg">
      {YEAR_OPTIONS.map((item) => (
        <button key={item} type="button" className={`asset-btn${value === item ? ' active' : ''}`} onClick={() => onChange(item)}>
          {t('retire.recentYears', { n: item })}
        </button>
      ))}
    </div>
  )
}

type Props = { active: boolean; billId: string; memberId: string; memberName: string }

export function AssetRetire({ active, billId, memberId, memberName }: Props) {
  const { t } = useTranslation(['asset', 'common'])
  const locale = useLocale()
  void locale
  const [incomeYears, setIncomeYears] = useState<Years>(3)
  const [expenseYears, setExpenseYears] = useState<Years>(3)
  const [skipIdle, setSkipIdle] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [amount, setAmount] = useState('')
  const [startMonth, setStartMonth] = useState('')
  const [targetMonth, setTargetMonth] = useState('')

  const query = useRetirePlan(billId, memberId, { incomeYears, expenseYears, skipIdle }, active)
  const view = query.data

  const option = useMemo(() => (view?.plan ? buildOption(view) : undefined), [view])
  const host = useEChart(option, active)

  const openEdit = () => {
    const plan = view?.plan
    setAmount(plan ? String(plan.amount) : '')
    setStartMonth(plan ? plan.startMonth : dayjs().format('YYYY-MM'))
    setTargetMonth(plan?.targetMonth || '')
    setEditing(true)
  }

  const savePlan = async () => {
    setSaving(true)
    const res = await saveRetirePlan({
      billId,
      memberId: memberId || undefined,
      amount: Number(amount),
      startMonth,
      targetMonth: targetMonth || undefined,
    })
    if (res.retCode !== 0) {
      setSaving(false)
      notifyFail(res, t('common:status.saveFailed'))
      return
    }
    await reloadAssets(billId)
    setSaving(false)
    setEditing(false)
  }

  const renderBody = () => {
    if (query.isPending) return null
    if (!view?.plan) {
      return (
        <div className="retire-card retire-empty">
          <div>{memberId ? t('asset:retire.emptyMember', { member: memberName }) : t('asset:retire.emptyLedger')}</div>
          <button type="button" className="asset-btn primary" onClick={openEdit}>
            {t('asset:retire.setupPlan')}
          </button>
        </div>
      )
    }
    const savingAmount = (view.monthlyIncome || 0) - (view.monthlyExpense || 0)
    const progress = buildProgress(view)
    const verdict = buildVerdict(view, progress, savingAmount)
    const idle = view.idleMonths || []
    const idleText = idle.map((item) => (memberId ? item.month : `${item.name} ${item.month}`)).join('、')
    const idleNote = !idle.length
      ? t('asset:retire.allMonthsHaveIncome', { n: incomeYears })
      : skipIdle
        ? t('asset:retire.excludedIdleMonths', { count: idle.length, list: idleText })
        : t('asset:retire.hasIdleMonths', { count: idle.length, list: idleText })

    return (
      <>
        <div className="retire-grid">
          <div className="retire-card wide">
            <h3>
              <span>{memberId ? t('asset:retire.titleWithMember', { member: memberName }) : t('asset:retire.title')}</span>
              <button type="button" className="asset-btn" onClick={openEdit}>
                {t('asset:retire.editPlan')}
              </button>
            </h3>
            <div className="retire-goal">
              <div>
                <div className="label">{t('asset:retire.targetAmount')}</div>
                <div className="num">{formatMoney(view.plan.amount)}</div>
              </div>
              <div>
                <div className="label">{t('asset:retire.targetDate')}</div>
                <div className="num">{progress.targetText}</div>
              </div>
              <div>
                <div className="label">{t('asset:retire.currentNet')}</div>
                <div className="num">{formatMoney(view.netWorth)}</div>
              </div>
              {progress.hasTarget ? (
                <div>
                  <div className="label">{t('asset:retire.remainingTime')}</div>
                  <div className="num">{progress.leftText}</div>
                </div>
              ) : null}
            </div>
            <div className="progress-row">
              <div className="line">
                <span>
                  {t('asset:retire.amountProgress')} <b>{progress.amountPercent}</b>
                </span>
                <span>
                  {formatMoney(view.netWorth)} / {formatMoney(view.plan.amount)}
                </span>
              </div>
              <div className="progress">
                <i style={{ width: progress.amountPercent, background: '#1f6f5b' }} />
              </div>
            </div>
            {progress.hasTarget ? (
              <div className="progress-row">
                <div className="line">
                  <span>
                    {t('asset:retire.timeProgress')} <b>{progress.timePercent}</b>
                  </span>
                  <span>
                    {t('asset:retire.rangeTo', { start: progress.startText, target: progress.targetText })}
                    <span className={progress.ahead ? 'up' : 'down'}>
                      {progress.ahead ? t('asset:retire.ahead') : t('asset:retire.behind')}
                    </span>
                  </span>
                </div>
                <div className="progress">
                  <i style={{ width: progress.timePercent, background: '#c4893a' }} />
                </div>
              </div>
            ) : null}
          </div>
          <div className="retire-card wide">
            <h3>
              <span>{t('asset:retire.estimateTitle')}</span>
            </h3>
            <div className="retire-scheme">
              <span>{t('asset:retire.income')}</span>
              <YearSwitch value={incomeYears} onChange={setIncomeYears} />
              <span>{t('asset:retire.expense')}</span>
              <YearSwitch value={expenseYears} onChange={setExpenseYears} />
              <Checkbox checked={skipIdle} onChange={(event) => setSkipIdle(event.target.checked)}>
                {t('asset:retire.excludeZeroIncome')}
              </Checkbox>
            </div>
            <p className="month-note">{idleNote}</p>
            <div className="retire-stat">
              <div>
                <div className="label">{t('asset:retire.avgIncome', { n: incomeYears })}</div>
                <div className="num up">{formatMoney(view.monthlyIncome)}</div>
              </div>
              <div>
                <div className="label">{t('asset:retire.avgExpense', { n: expenseYears })}</div>
                <div className="num down">{formatMoney(view.monthlyExpense)}</div>
              </div>
              <div>
                <div className="label">{t('asset:retire.avgSurplus')}</div>
                <div className={`num ${changeClass(savingAmount)}`}>{changeText(savingAmount)}</div>
              </div>
            </div>
            <div className={`retire-result${verdict.bad ? ' bad' : ''}`}>
              {verdict.title ? <div className={`big ${verdict.tone}`}>{verdict.title}</div> : null}
              {verdict.reachMonths ? (
                <>
                  {t('asset:retire.reachPrefix')}<span className="big">{verdict.reachMonths}</span>{t('asset:retire.reachMid')}<b>{verdict.reachWhen}</b>{t('asset:retire.reachSuffix')}
                  {verdict.verdict ? (
                    <>
                      {locale === 'en-US' ? ', ' : '，'}<span className={verdict.tone}>{verdict.verdict}</span>
                    </>
                  ) : null}
                  {locale === 'en-US' ? '.' : '。'}<br />
                </>
              ) : null}
              {verdict.extra}
            </div>
            <p className="month-note">
              {t('asset:retire.estimateNote')}
            </p>
          </div>
        </div>
        <div className="retire-card wide retire-chart">
          <h3>
            <span>{t('asset:retire.chartTitle')}</span>
          </h3>
          <p className="month-note">{buildChartNote(view)}</p>
          <div ref={host} className="retire-host" />
        </div>
      </>
    )
  }

  return (
    <section className="retire-panel" style={active ? undefined : { display: 'none' }}>
      {renderBody()}

      <Modal
        title={t('asset:retire.setupPlan')}
        width={480}
        rootClassName="asset-modal"
        open={editing}
        onCancel={() => setEditing(false)}
        footer={[
          <Button key="cancel" onClick={() => setEditing(false)}>
            {t('common:actions.cancel')}
          </Button>,
          <Button key="save" type="primary" loading={saving} onClick={() => void savePlan()}>
            {t('common:actions.save')}
          </Button>,
        ]}
      >
        <Form layout="vertical" component="div">
          <Form.Item label={t('asset:retire.modalTargetAmount')}>
            <Input value={amount} onChange={(event) => setAmount(event.target.value)} />
          </Form.Item>
          <div className="two">
            <Form.Item label={t('asset:retire.modalStartDate')}>
              <DatePicker
                picker="month"
                style={{ width: '100%' }}
                value={startMonth ? dayjs(startMonth) : null}
                onChange={(value) => setStartMonth(value ? value.format('YYYY-MM') : '')}
              />
            </Form.Item>
            <Form.Item label={t('asset:retire.modalTargetDate')}>
              <DatePicker
                picker="month"
                style={{ width: '100%' }}
                placeholder={t('asset:retire.optionalPlaceholder')}
                value={targetMonth ? dayjs(targetMonth) : null}
                onChange={(value) => setTargetMonth(value ? value.format('YYYY-MM') : '')}
              />
            </Form.Item>
          </div>
          <p className="hint">{t('asset:retire.modalHint')}</p>
        </Form>
      </Modal>
    </section>
  )
}
