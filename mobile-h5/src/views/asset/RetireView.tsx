import AssetDatePicker from './AssetDatePicker'
import i18n from '@/i18n'
import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { NavBar, Popup } from 'antd-mobile'
import RetireLineChart from './RetireLineChart'
import { useAssetViewStore } from '@/stores/asset-view'
import { useAssetMembersQuery, useAssetMutations, useRetirePlanQuery } from '@/queries/asset'
import { changeClass, deltaText, moneyText, monthText } from '@/utils/asset-format'
import './asset.css'

function monthIndex(text?: string | null) {
  if (!text || !/^\d{4}-\d{2}$/.test(text)) return null
  const [year, month] = text.split('-').map(Number)
  return year * 12 + month - 1
}

function monthName(index: number) {
  return i18n.t('asset:retire.monthFormat', { year: Math.floor(index / 12), month: String((index % 12) + 1).padStart(2, '0') })
}

function spanText(months: number) {
  const years = Math.floor(months / 12)
  const rest = months % 12
  if (!years) return i18n.t('asset:retire.spanMonths', { months: rest })
  return rest ? i18n.t('asset:retire.spanYearsMonths', { years, months: rest }) : i18n.t('asset:retire.spanYears', { years })
}

export default function RetireView() {
  const { t } = useTranslation('asset')
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const billId = id
  const view = useAssetViewStore()
  const [editing, setEditing] = useState(false)
  const [formError, setFormError] = useState('')
  const [amount, setAmount] = useState('')
  const [startMonth, setStartMonth] = useState(monthText())
  const [targetMonth, setTargetMonth] = useState('')
  const [incomeYears, setIncomeYears] = useState<3 | 5>(3)
  const [expenseYears, setExpenseYears] = useState<3 | 5>(3)
  const [skipIdle, setSkipIdle] = useState(true)
  const membersQuery = useAssetMembersQuery(billId)
  const retireQuery = useRetirePlanQuery({
    billId,
    memberId: view.memberId || undefined,
    incomeYears,
    expenseYears,
    skipIdle: skipIdle ? '1' : '0',
  })
  const mutations = useAssetMutations(billId)
  const members = membersQuery.data || []
  const data = retireQuery.data || null
  const error = retireQuery.isError ? (retireQuery.error as Error).message || t('retire.loadFailed') : ''
  const who = view.memberId ? t('retire.whoMember') : t('retire.whoBill')
  const hidden = view.hideAmount
  const nowIndex = new Date().getFullYear() * 12 + new Date().getMonth()

  useEffect(() => {
    view.bindBill(billId)
  }, [billId, view.bindBill])

  useEffect(() => {
    if (view.memberId && members.length && !members.some((item) => item.id === view.memberId)) {
      view.setMemberId('')
    }
  }, [members, view.memberId, view.setMemberId])

  useEffect(() => {
    if (data?.plan) {
      setAmount(String(data.plan.amount))
      setStartMonth(data.plan.startMonth)
      setTargetMonth(data.plan.targetMonth || '')
    }
  }, [data?.plan])

  function money(value?: number | null) {
    return moneyText(value, hidden)
  }

  const hasTarget = !!data?.plan?.targetMonth
  const amountPercent = (() => {
    const plan = data?.plan
    if (!plan?.amount) return '0.0%'
    return `${Math.max(0, Math.min((data?.netWorth || 0) / plan.amount, 1) * 100).toFixed(1)}%`
  })()
  const timePercent = (() => {
    const start = monthIndex(data?.plan?.startMonth)
    const target = monthIndex(data?.plan?.targetMonth)
    if (start == null || target == null || target <= start) return '100.0%'
    return `${Math.max(0, Math.min((nowIndex - start) / (target - start), 1) * 100).toFixed(1)}%`
  })()
  const ahead = parseFloat(amountPercent) >= parseFloat(timePercent)
  const planText = hasTarget ? data?.plan?.targetMonth : t('retire.notSet')
  const leftText = (() => {
    const target = monthIndex(data?.plan?.targetMonth)
    if (target == null) return ''
    const left = Math.max(target - nowIndex, 0)
    return left ? spanText(left) : t('retire.expired')
  })()
  const exceed = (() => {
    const plan = data?.plan
    if (!plan) return ''
    const gap = (data?.netWorth || 0) - plan.amount
    return gap > 0 ? moneyText(gap, hidden) : ''
  })()
  const surplus = (data?.monthlyIncome || 0) - (data?.monthlyExpense || 0)
  const idleNote = (() => {
    const idle = data?.idleMonths || []
    if (!idle.length) return t('retire.allMonthsHaveIncome', { years: incomeYears })
    const text = idle.map((item) => (view.memberId ? item.month : `${item.name} ${item.month}`)).join('、')
    return skipIdle
      ? t('retire.idleSkipped', { count: idle.length, months: text })
      : t('retire.idleIncluded', { count: idle.length, months: text })
  })()
  const verdict = (() => {
    const plan = data?.plan
    const current = data?.netWorth || 0
    if (!plan) return { bad: false, title: '', reach: '', when: '', extra: '' }
    const gap = plan.amount - current
    if (gap <= 0) return { bad: false, title: t('retire.reachedTitle'), reach: '', when: '', extra: t('retire.reachedExtra', { amount: moneyText(-gap, hidden) }) }
    if (surplus <= 0) return { bad: true, title: t('retire.unreachableTitle'), reach: '', when: '', extra: t('retire.gapExtra', { amount: moneyText(gap, hidden) }) }
    const months = Math.ceil(gap / surplus)
    const when = monthName(nowIndex + months)
    const target = monthIndex(plan.targetMonth)
    const compare =
      target == null
        ? ''
        : target >= nowIndex + months
          ? t('retire.earlierThanTarget', { span: spanText(target - (nowIndex + months)) })
          : t('retire.laterThanTarget', { span: spanText(nowIndex + months - target) })
    return { bad: target != null && target < nowIndex + months, title: '', reach: spanText(months), when, extra: `${t('retire.gapExtra', { amount: moneyText(gap, hidden) })}${compare ? ' ' + compare : ''}` }
  })()
  const chartNote = (() => {
    const series = data?.series || []
    if (!series.length) return t('retire.chartEmptyNote')
    return t('retire.chartRangeNote', { start: series[0].month, end: series[series.length - 1].month })
  })()

  async function save() {
    const value = Number(amount)
    const now = monthText()
    if (!(value > 0)) return setFormError(t('retire.errors.targetPositive'))
    if (startMonth > now) return setFormError(t('retire.errors.startAfterNow'))
    if (targetMonth && targetMonth <= now) return setFormError(t('retire.errors.targetNotFuture'))
    setFormError('')
    const res = await mutations.saveRetirePlan.mutateAsync({
      billId,
      memberId: view.memberId || undefined,
      amount: value,
      startMonth,
      targetMonth: targetMonth || undefined,
    })
    if (res.retCode !== 0) return setFormError(res.message || t('retire.errors.saveFailed'))
    setEditing(false)
  }

  return (
    <div className="asset-screen sub">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>{t('retire.title')}</NavBar>
      </div>
      <div className="a-members">
        <button type="button" className={!view.memberId ? 'on' : ''} onClick={() => view.setMemberId('')}>
          {t('common:all')}
        </button>
        {members.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view.memberId === item.id ? 'on' : ''}
            onClick={() => view.setMemberId(item.id)}
          >
            {item.name}
          </button>
        ))}
      </div>
      {error ? <p className="a-hint warn">{error}</p> : null}
      {!error && retireQuery.isLoading ? <p className="a-hint">{t('loading')}</p> : null}
      {!error && !retireQuery.isLoading && !data?.plan ? (
        <>
          <div className="empty">
            <div className="illus" />
            {t('retire.emptyTitle', { who })}
          </div>
          <div className="a-hint">{t('retire.emptyHint')}</div>
          <div style={{ padding: '0 48px 24px' }}>
            <button type="button" className="btn" onClick={() => setEditing(true)}>
              {t('retire.setupBtn')}
            </button>
          </div>
        </>
      ) : null}
      {!error && data?.plan ? (
        <>
          <section className="a-card">
            <div className="a-top">
              <span className="a-title">{t('retire.title')}</span>
              <button type="button" className="a-link" style={{ margin: 0 }} onClick={() => setEditing(true)}>
                {t('retire.modify')}
              </button>
            </div>
            <div className="a-note">{t('retire.scopeNote')}</div>
            <div className="a-stats">
              <div className="a-stat">
                <div className="k">{t('retire.targetAmount')}</div>
                <div className="n">{money(data.plan.amount)}</div>
              </div>
              <div className="a-stat">
                <div className="k">{t('retire.currentNetWorth')}</div>
                <div className="n">{money(data.netWorth)}</div>
              </div>
              <div className="a-stat">
                <div className="k">{t('retire.targetTime')}</div>
                <div className="n" style={{ fontSize: 14 }}>
                  {planText}
                </div>
              </div>
              {hasTarget ? (
                <div className="a-stat">
                  <div className="k">{t('retire.remainingTime')}</div>
                  <div className="n" style={{ fontSize: 14 }}>
                    {leftText}
                  </div>
                </div>
              ) : null}
            </div>
            <div className="a-note">
              {t('retire.amountProgress', { pct: amountPercent })}
              {!exceed ? '' : t('retire.exceededPrefix') + exceed}
            </div>
            <div className="a-progress">
              <i style={{ width: amountPercent, background: '#1f6f5b' }} />
            </div>
            {hasTarget ? (
              <>
                <div className="a-note">
                  {t('retire.timeProgress', { pct: timePercent, status: ahead ? t('retire.ahead') : t('retire.behind') })}
                </div>
                <div className="a-progress">
                  <i style={{ width: timePercent, background: '#c4893a' }} />
                </div>
              </>
            ) : null}
          </section>
          <section className="a-card">
            <span className="a-title">{t('retire.estimateTitle')}</span>
            <div className="a-scheme">
              <div className="a-scheme-row">
                <span>{t('retire.incomeLabel')}</span>
                <div className="a-seg">
                  <button type="button" className={incomeYears === 3 ? 'on' : ''} onClick={() => setIncomeYears(3)}>
                    {t('retire.last3y')}
                  </button>
                  <button type="button" className={incomeYears === 5 ? 'on' : ''} onClick={() => setIncomeYears(5)}>
                    {t('retire.last5y')}
                  </button>
                </div>
              </div>
              <div className="a-scheme-row">
                <span>{t('retire.expenseLabel')}</span>
                <div className="a-seg">
                  <button type="button" className={expenseYears === 3 ? 'on' : ''} onClick={() => setExpenseYears(3)}>
                    {t('retire.last3y')}
                  </button>
                  <button type="button" className={expenseYears === 5 ? 'on' : ''} onClick={() => setExpenseYears(5)}>
                    {t('retire.last5y')}
                  </button>
                </div>
              </div>
              <button type="button" className={`a-check${skipIdle ? ' on' : ''}`} onClick={() => setSkipIdle(!skipIdle)}>
                <i>{skipIdle ? '✓' : ''}</i>
                {t('retire.skipIdle')}
              </button>
            </div>
            <div className="a-note">{idleNote}</div>
            <div className="a-stats">
              <div className="a-stat">
                <div className="k">{t('retire.avgIncome', { years: incomeYears })}</div>
                <div className="n income">{money(data.monthlyIncome)}</div>
              </div>
              <div className="a-stat">
                <div className="k">{t('retire.avgExpense', { years: expenseYears })}</div>
                <div className="n cost">{money(data.monthlyExpense)}</div>
              </div>
              <div className="a-stat">
                <div className="k">{t('retire.avgSurplus')}</div>
                <div className={`n ${changeClass(surplus)}`}>{deltaText(surplus, view.hideAmount)}</div>
              </div>
            </div>
            <div className={`a-result ${verdict.bad ? 'bad' : 'ok'}`}>
              {verdict.title ? <span className={`big title ${verdict.bad ? 'cost' : 'income'}`}>{verdict.title}</span> : null}
              {verdict.reach ? (
                <>
                  {t('retire.reachPrefix')}<span className="big">{verdict.reach}</span>{t('retire.reachMid')}<b>{verdict.when}</b>{t('retire.reachSuffix')}
                </>
              ) : null}
              {verdict.extra}
            </div>
            <div className="a-note">
              {t('retire.estimateFootnote')}
              {data.message}
            </div>
          </section>
          <section className="a-card">
            <span className="a-title">{t('retire.chartTitle')}</span>
            <div className="a-note">{chartNote}</div>
            {data.plan ? (
              <RetireLineChart series={data.series || []} amount={data.plan.amount} targetMonth={data.plan.targetMonth} hidden={view.hideAmount} />
            ) : null}
          </section>
        </>
      ) : null}
      <Popup bodyClassName="asset-sheet" visible={editing} onMaskClick={() => setEditing(false)} position="bottom" bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setEditing(false)}>
            {t('common:cancel')}
          </button>
          <div className="sheet-title">{t('retire.setupBtn')}</div>
          <button type="button" className="confirm" onClick={() => void save()}>
            {t('common:save')}
          </button>
        </div>
        <div className="field">
          <label>{t('retire.targetAmount')}</label>
          <input value={amount} inputMode="decimal" onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="field">
          <label>{t('retire.startMonthLabel')}</label>
          <AssetDatePicker value={startMonth} precision="month" title={t('retire.startMonthLabel')} onChange={setStartMonth} />
        </div>
        <div className="field">
          <label>{t('retire.targetMonthLabel')}</label>
          <AssetDatePicker value={targetMonth} precision="month" title={t('retire.targetMonthLabel')} onChange={setTargetMonth} />
        </div>
        {formError ? <p className="a-hint warn">{formError}</p> : null}
      </Popup>
    </div>
  )
}
