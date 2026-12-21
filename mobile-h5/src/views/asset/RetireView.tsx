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
  return `${Math.floor(index / 12)}年${(index % 12) + 1}月`
}

function spanText(months: number) {
  const years = Math.floor(months / 12)
  const rest = months % 12
  if (!years) return `${rest} 个月`
  return rest ? `${years} 年 ${rest} 个月` : `${years} 年`
}

export default function RetireView() {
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
  const error = retireQuery.isError ? (retireQuery.error as Error).message || '养老计划没有加载出来' : ''
  const who = view.memberId ? '这名成员' : '这个账本'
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
  const planText = hasTarget ? data?.plan?.targetMonth : '未设置'
  const leftText = (() => {
    const target = monthIndex(data?.plan?.targetMonth)
    if (target == null) return ''
    const left = Math.max(target - nowIndex, 0)
    return left ? spanText(left) : '已到期'
  })()
  const exceed = (() => {
    const plan = data?.plan
    if (!plan) return '未超过'
    const gap = (data?.netWorth || 0) - plan.amount
    return gap > 0 ? moneyText(gap, hidden) : '未超过'
  })()
  const surplus = (data?.monthlyIncome || 0) - (data?.monthlyExpense || 0)
  const idleNote = (() => {
    const idle = data?.idleMonths || []
    if (!idle.length) return `近${incomeYears}年每个月都有收入。`
    const text = idle.map((item) => (view.memberId ? item.month : `${item.name} ${item.month}`)).join('、')
    return skipIdle
      ? `已剔除 ${idle.length} 个没有收入的月份：${text}。这些月份不参与收入平均，支出照常统计。`
      : `有 ${idle.length} 个月没有收入：${text}，目前按 0 计入收入平均。`
  })()
  const verdict = (() => {
    const plan = data?.plan
    const current = data?.netWorth || 0
    if (!plan) return { bad: false, title: '', reach: '', when: '', extra: '' }
    const gap = plan.amount - current
    if (gap <= 0) return { bad: false, title: '已达到目标金额', reach: '', when: '', extra: `当前净资产超过目标 ${moneyText(-gap, hidden)}。` }
    if (surplus <= 0) return { bad: true, title: '按当前收支达不到目标', reach: '', when: '', extra: `还差 ${moneyText(gap, hidden)}。` }
    const months = Math.ceil(gap / surplus)
    const when = monthName(nowIndex + months)
    const target = monthIndex(plan.targetMonth)
    const compare =
      target == null
        ? ''
        : target >= nowIndex + months
          ? `比目标时间早 ${spanText(target - (nowIndex + months))}。`
          : `比目标时间晚 ${spanText(nowIndex + months - target)}。`
    return { bad: target != null && target < nowIndex + months, title: '', reach: spanText(months), when, extra: `还差 ${moneyText(gap, hidden)}。${compare}` }
  })()
  const chartNote = (() => {
    const series = data?.series || []
    if (!series.length) return '账户资产取每月月底的净资产。'
    return `${series[0].month} 至 ${series[series.length - 1].month}。没有盘点的月份断开。`
  })()

  async function save() {
    const value = Number(amount)
    const now = monthText()
    if (!(value > 0)) return setFormError('目标金额必须大于 0')
    if (startMonth > now) return setFormError('开始月份不能晚于本月')
    if (targetMonth && targetMonth <= now) return setFormError('目标月份必须晚于本月')
    setFormError('')
    const res = await mutations.saveRetirePlan.mutateAsync({
      billId,
      memberId: view.memberId || undefined,
      amount: value,
      startMonth,
      targetMonth: targetMonth || undefined,
    })
    if (res.retCode !== 0) return setFormError(res.message || '没有保存')
    setEditing(false)
  }

  return (
    <div className="asset-screen sub">
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f6f5f2' }}>
        <NavBar onBack={() => navigate(-1)}>养老计划</NavBar>
      </div>
      <div className="a-members">
        <button type="button" className={!view.memberId ? 'on' : ''} onClick={() => view.setMemberId('')}>
          全部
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
      {!error && retireQuery.isLoading ? <p className="a-hint">加载中</p> : null}
      {!error && !retireQuery.isLoading && !data?.plan ? (
        <>
          <div className="empty">
            <div className="illus" />
            {who}还没有养老计划
          </div>
          <div className="a-hint">设置后按记账收支推算到达时间，并和账户资产对比。口径与总览一致。</div>
          <div style={{ padding: '0 48px 24px' }}>
            <button type="button" className="btn" onClick={() => setEditing(true)}>
              设置养老计划
            </button>
          </div>
        </>
      ) : null}
      {!error && data?.plan ? (
        <>
          <section className="a-card">
            <div className="a-top">
              <span className="a-title">养老计划</span>
              <button type="button" className="a-link" style={{ margin: 0 }} onClick={() => setEditing(true)}>
                修改
              </button>
            </div>
            <div className="a-note">口径：含固定资产。净资产始终含固定资产。</div>
            <div className="a-stats">
              <div className="a-stat">
                <div className="k">目标金额</div>
                <div className="n">{money(data.plan.amount)}</div>
              </div>
              <div className="a-stat">
                <div className="k">当前净资产</div>
                <div className="n">{money(data.netWorth)}</div>
              </div>
              <div className="a-stat">
                <div className="k">目标时间</div>
                <div className="n" style={{ fontSize: 14 }}>
                  {planText}
                </div>
              </div>
              {hasTarget ? (
                <div className="a-stat">
                  <div className="k">剩余时间</div>
                  <div className="n" style={{ fontSize: 14 }}>
                    {leftText}
                  </div>
                </div>
              ) : null}
            </div>
            <div className="a-note">
              金额进度 {amountPercent}
              {exceed === '未超过' ? '' : ' · 已超过 ' + exceed}
            </div>
            <div className="a-progress">
              <i style={{ width: amountPercent, background: '#1f6f5b' }} />
            </div>
            {hasTarget ? (
              <>
                <div className="a-note">
                  时间进度 {timePercent} · {ahead ? '金额进度领先' : '金额进度落后'}
                </div>
                <div className="a-progress">
                  <i style={{ width: timePercent, background: '#c4893a' }} />
                </div>
              </>
            ) : null}
          </section>
          <section className="a-card">
            <span className="a-title">按收支推算</span>
            <div className="a-scheme">
              <div className="a-scheme-row">
                <span>收入</span>
                <div className="a-seg">
                  <button type="button" className={incomeYears === 3 ? 'on' : ''} onClick={() => setIncomeYears(3)}>
                    近3年
                  </button>
                  <button type="button" className={incomeYears === 5 ? 'on' : ''} onClick={() => setIncomeYears(5)}>
                    近5年
                  </button>
                </div>
              </div>
              <div className="a-scheme-row">
                <span>支出</span>
                <div className="a-seg">
                  <button type="button" className={expenseYears === 3 ? 'on' : ''} onClick={() => setExpenseYears(3)}>
                    近3年
                  </button>
                  <button type="button" className={expenseYears === 5 ? 'on' : ''} onClick={() => setExpenseYears(5)}>
                    近5年
                  </button>
                </div>
              </div>
              <button type="button" className={`a-check${skipIdle ? ' on' : ''}`} onClick={() => setSkipIdle(!skipIdle)}>
                <i>{skipIdle ? '✓' : ''}</i>
                剔除没有收入的月份
              </button>
            </div>
            <div className="a-note">{idleNote}</div>
            <div className="a-stats">
              <div className="a-stat">
                <div className="k">近{incomeYears}年月均收入</div>
                <div className="n income">{money(data.monthlyIncome)}</div>
              </div>
              <div className="a-stat">
                <div className="k">近{expenseYears}年月均支出</div>
                <div className="n cost">{money(data.monthlyExpense)}</div>
              </div>
              <div className="a-stat">
                <div className="k">月均结余</div>
                <div className={`n ${changeClass(surplus)}`}>{deltaText(surplus, view.hideAmount)}</div>
              </div>
            </div>
            <div className={`a-result ${verdict.bad ? 'bad' : 'ok'}`}>
              {verdict.title ? <span className={`big title ${verdict.bad ? 'cost' : 'income'}`}>{verdict.title}</span> : null}
              {verdict.reach ? (
                <>
                  大约还需 <span className="big">{verdict.reach}</span>，在 <b>{verdict.when}</b> 前后达到。
                </>
              ) : null}
              {verdict.extra}
            </div>
            <div className="a-note">
              收支取自记账。看单人时，月均支出只含只归属这个人的支出，不含按收入拆入的共同支出和公共支出。推算只用月均结余，不计投资收益和通胀，结果只作参考。
              {data.message}
            </div>
          </section>
          <section className="a-card">
            <span className="a-title">账户资产与目标对比</span>
            <div className="a-note">{chartNote}</div>
            {data.plan ? (
              <RetireLineChart series={data.series || []} amount={data.plan.amount} targetMonth={data.plan.targetMonth} hidden={view.hideAmount} />
            ) : null}
          </section>
        </>
      ) : null}
      <Popup visible={editing} onMaskClick={() => setEditing(false)} position="bottom" bodyStyle={{ borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
        <div className="sheet-bar">
          <button type="button" className="cancel" onClick={() => setEditing(false)}>
            取消
          </button>
          <div className="sheet-title">设置养老计划</div>
          <button type="button" className="confirm" onClick={() => void save()}>
            保存
          </button>
        </div>
        <div className="field">
          <label>目标金额</label>
          <input value={amount} inputMode="decimal" onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="field">
          <label>开始月份</label>
          <input value={startMonth} type="month" onChange={(e) => setStartMonth(e.target.value)} />
        </div>
        <div className="field">
          <label>目标月份</label>
          <input value={targetMonth} type="month" onChange={(e) => setTargetMonth(e.target.value)} />
        </div>
        {formError ? <p className="a-hint warn">{formError}</p> : null}
      </Popup>
    </div>
  )
}
