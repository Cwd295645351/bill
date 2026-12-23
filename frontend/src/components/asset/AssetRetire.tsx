import { Button, Checkbox, DatePicker, Form, Input, Modal } from 'antd'
import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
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
const monthNameOf = (index: number) => `${Math.floor(index / 12)}年${(index % 12) + 1}月`
const spanText = (months: number) => {
  const years = Math.floor(months / 12)
  const rest = months % 12
  if (!years) return `${rest} 个月`
  return rest ? `${years} 年 ${rest} 个月` : `${years} 年`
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
    targetText: hasTarget ? monthNameOf(targetIndex) : '未设置',
    startText: startIndex == null ? '' : monthNameOf(startIndex),
    leftText: leftMonths ? spanText(leftMonths) : '已到期',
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
      title: '已达到目标金额',
      tone: 'up',
      extra: `当前净资产 ${formatMoney(current)}，已超过目标 ${formatMoney(current - plan.amount)}。`,
    }
  }
  if (saving <= 0) {
    const byTarget = info.hasTarget
      ? `按目标时间需每月结余 ${formatMoney(info.leftMonths > 0 ? gap / info.leftMonths : gap)}。`
      : '未设置目标时间，无法按期限倒推每月需要的结余。'
    return {
      ...empty,
      bad: true,
      title: '按当前收支达不到目标',
      tone: 'down',
      extra: `月均支出不低于月均收入，每月没有结余。还差 ${formatMoney(gap)}。${byTarget}`,
    }
  }
  const months = Math.ceil(gap / saving)
  const reachIndex = info.nowIndex + months
  const base = `还差 ${formatMoney(gap)}，按月均结余 ${formatMoney(saving)} 推算。`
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
    verdict: diff >= 0 ? `比目标时间早 ${spanText(diff)}` : `比目标时间晚 ${spanText(-diff)}`,
    extra: `${base}按目标时间需每月结余 ${formatMoney(need)}。`,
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
  if (!plan || !series.length) return '账户资产取每月月底的净资产。'
  const startIndex = monthIndexOf(series[0].month)
  const endIndex = monthIndexOf(series[series.length - 1].month)
  const range = startIndex != null && endIndex != null ? `${monthNameOf(startIndex)} 至 ${monthNameOf(endIndex)}。` : ''
  const targetIndex = monthIndexOf(plan.targetMonth)
  const hasTarget = Boolean(plan.targetMonth)
  const lastValue = series[series.length - 1]?.value
  const goal = goalSeries(view)[series.length - 1]
  const gapNow = lastValue == null ? null : lastValue - goal
  const compared = hasTarget ? '目标进度' : '目标金额'
  const gapText =
    gapNow == null
      ? '本月还没有盘点。'
      : gapNow >= 0
        ? `本月账户资产比${compared}多 ${formatMoney(gapNow)}。`
        : `本月账户资产比${compared}少 ${formatMoney(Math.abs(gapNow))}。`
  const goalNote =
    hasTarget && targetIndex != null
      ? `目标进度线从开始时间的资产匀速涨到 ${monthNameOf(targetIndex)} 的 ${formatMoney(plan.amount)}。`
      : `未设置目标时间，目标进度是 ${formatMoney(plan.amount)} 的水平线。`
  return `${range}账户资产取每月月底的净资产；${goalNote}${gapText}`
}

function buildOption(view: RetireView) {
  const series = view.series || []
  return {
    tooltip: { trigger: 'axis', valueFormatter: (value: unknown) => formatMoney(value == null ? null : Number(value)) },
    legend: { top: 0, left: 0, data: ['账户资产', '目标进度'] },
    grid: { left: 96, right: 24, top: 36, bottom: 32 },
    xAxis: { type: 'category', boundaryGap: false, data: series.map((item) => item.month) },
    yAxis: { type: 'value', scale: true, axisLabel: { formatter: (value: number) => formatMoney(value) } },
    series: [
      {
        name: '账户资产',
        type: 'line',
        showSymbol: false,
        connectNulls: false,
        color: '#1f6f5b',
        areaStyle: { opacity: 0.12 },
        data: series.map((item) => item.value),
      },
      {
        name: '目标进度',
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
  return (
    <div className="seg">
      {YEAR_OPTIONS.map((item) => (
        <button key={item} type="button" className={`asset-btn${value === item ? ' active' : ''}`} onClick={() => onChange(item)}>
          近{item}年
        </button>
      ))}
    </div>
  )
}

type Props = { active: boolean; billId: string; memberId: string; memberName: string }

export function AssetRetire({ active, billId, memberId, memberName }: Props) {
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
      notifyFail(res, '保存失败')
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
          <div>{memberId ? memberName : '这个账本'}还没有养老计划</div>
          <button type="button" className="asset-btn primary" onClick={openEdit}>
            设置养老计划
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
      ? `近${incomeYears}年每个月都有收入。`
      : skipIdle
        ? `已剔除 ${idle.length} 个没有收入的月份：${idleText}。这些月份不参与收入平均，支出照常统计。`
        : `有 ${idle.length} 个月份没有收入：${idleText}，目前按 0 计入收入平均。`

    return (
      <>
        <div className="retire-grid">
          <div className="retire-card wide">
            <h3>
              <span>养老计划{memberId ? ` · ${memberName}` : ''}</span>
              <button type="button" className="asset-btn" onClick={openEdit}>
                修改计划
              </button>
            </h3>
            <div className="retire-goal">
              <div>
                <div className="label">目标金额</div>
                <div className="num">{formatMoney(view.plan.amount)}</div>
              </div>
              <div>
                <div className="label">目标时间</div>
                <div className="num">{progress.targetText}</div>
              </div>
              <div>
                <div className="label">当前金额（净资产）</div>
                <div className="num">{formatMoney(view.netWorth)}</div>
              </div>
              {progress.hasTarget ? (
                <div>
                  <div className="label">剩余时间</div>
                  <div className="num">{progress.leftText}</div>
                </div>
              ) : null}
            </div>
            <div className="progress-row">
              <div className="line">
                <span>
                  金额进度 <b>{progress.amountPercent}</b>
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
                    时间进度 <b>{progress.timePercent}</b>
                  </span>
                  <span>
                    {progress.startText} 至 {progress.targetText} ·{' '}
                    <span className={progress.ahead ? 'up' : 'down'}>
                      {progress.ahead ? '金额进度领先时间进度' : '金额进度落后时间进度'}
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
              <span>按收支推算</span>
            </h3>
            <div className="retire-scheme">
              <span>收入</span>
              <YearSwitch value={incomeYears} onChange={setIncomeYears} />
              <span>支出</span>
              <YearSwitch value={expenseYears} onChange={setExpenseYears} />
              <Checkbox checked={skipIdle} onChange={(event) => setSkipIdle(event.target.checked)}>
                剔除没有收入的月份
              </Checkbox>
            </div>
            <p className="month-note">{idleNote}</p>
            <div className="retire-stat">
              <div>
                <div className="label">近{incomeYears}年月均收入</div>
                <div className="num up">{formatMoney(view.monthlyIncome)}</div>
              </div>
              <div>
                <div className="label">近{expenseYears}年月均支出</div>
                <div className="num down">{formatMoney(view.monthlyExpense)}</div>
              </div>
              <div>
                <div className="label">月均结余</div>
                <div className={`num ${changeClass(savingAmount)}`}>{changeText(savingAmount)}</div>
              </div>
            </div>
            <div className={`retire-result${verdict.bad ? ' bad' : ''}`}>
              {verdict.title ? <div className={`big ${verdict.tone}`}>{verdict.title}</div> : null}
              {verdict.reachMonths ? (
                <>
                  大约还需 <span className="big">{verdict.reachMonths}</span>，在 <b>{verdict.reachWhen}</b> 前后达到目标
                  {verdict.verdict ? (
                    <>
                      ，<span className={verdict.tone}>{verdict.verdict}</span>
                    </>
                  ) : null}
                  。<br />
                </>
              ) : null}
              {verdict.extra}
            </div>
            <p className="month-note">
              收支取自记账。看单人时，月均支出只含只归属这个人的支出，不含按收入拆入的共同支出和公共支出。推算只用月均结余，不计投资收益和通胀，结果只作参考。
            </p>
          </div>
        </div>
        <div className="retire-card wide retire-chart">
          <h3>
            <span>账户资产与目标对比</span>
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
        title="设置养老计划"
        width={480}
        rootClassName="asset-modal"
        open={editing}
        onCancel={() => setEditing(false)}
        footer={[
          <Button key="cancel" onClick={() => setEditing(false)}>
            取消
          </Button>,
          <Button key="save" type="primary" loading={saving} onClick={() => void savePlan()}>
            保存
          </Button>,
        ]}
      >
        <Form layout="vertical" component="div">
          <Form.Item label="目标金额（元）">
            <Input value={amount} onChange={(event) => setAmount(event.target.value)} />
          </Form.Item>
          <div className="two">
            <Form.Item label="开始时间">
              <DatePicker
                picker="month"
                style={{ width: '100%' }}
                value={startMonth ? dayjs(startMonth) : null}
                onChange={(value) => setStartMonth(value ? value.format('YYYY-MM') : '')}
              />
            </Form.Item>
            <Form.Item label="目标时间">
              <DatePicker
                picker="month"
                style={{ width: '100%' }}
                placeholder="可不填"
                value={targetMonth ? dayjs(targetMonth) : null}
                onChange={(value) => setTargetMonth(value ? value.format('YYYY-MM') : '')}
              />
            </Form.Item>
          </div>
          <p className="hint">开始时间决定曲线从哪个月画起。目标时间可以不填；不填时不显示时间进度，目标进度按目标金额画成一条横线。</p>
        </Form>
      </Modal>
    </section>
  )
}
