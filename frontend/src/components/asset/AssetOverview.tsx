import { App, Button, DatePicker, Form, Input, Modal, Select, Switch } from 'antd'
import dayjs from 'dayjs'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { delAsset, saveExchangeRate } from '@/api/asset'
import { AssetFormDialog, type AssetFormHandle } from '@/components/asset/AssetFormDialog'
import { AssetRecordDialog, type AssetRecordHandle } from '@/components/asset/AssetRecordDialog'
import {
  TURNAROUND_TYPES,
  changeClass,
  changeText,
  compactDelta,
  formatMoney,
  fourLabel,
  rawNote,
  shortAmount,
  turnaroundLabel,
} from '@/components/asset/shared'
import type { AssetMember, AssetRow, LedgerResult } from '@/components/asset/types'
import { useEChart } from '@/components/asset/use-echart'
import { notifyFail, reloadAssets, useAssetLedger, useAssetOverview, useAssetStats } from '@/queries/asset'

const TYPE_ORDER = ['流动资金', '投资理财', '固定资产', '应收款', '负债']
const TURNAROUND_ORDER = TURNAROUND_TYPES.map((item) => item.value)
const TURNAROUND_CLASSES: Record<string, string> = {
  'T+0': 'cycle-t0',
  'T+1': 'cycle-t1',
  长期: 'cycle-longterm',
  不可提现: 'cycle-nonwithdrawable',
}
const FOUR_PIE_COLORS: Record<string, string> = { 活钱: '#1f6f5b', 稳健: '#3d8b74', 长期: '#c4893a' }
const TYPE_PIE_COLORS: Record<string, string> = {
  流动资金: '#1f6f5b',
  投资理财: '#c4893a',
  固定资产: '#8a6a3b',
  应收款: '#4d6b62',
  负债: '#c2413a',
}

type PieSlice = { name: string; amount: number; color: string }
type PieItem = { name: string; value: number; percent: number }

const pieOption = (slices: PieSlice[]) => ({
  tooltip: {
    trigger: 'item',
    formatter: (item: PieItem) => `${item.name}<br/>${formatMoney(item.value)}（${Number(item.percent).toFixed(2)}%）`,
  },
  series: [
    {
      type: 'pie',
      // 直径留出外侧空间，两行标签才不会压在扇区上
      radius: '50%',
      center: ['50%', '52%'],
      data: slices
        .filter((item) => item.amount > 0)
        .map((item) => ({ name: item.name, value: item.amount, itemStyle: { color: item.color } })),
      label: {
        formatter: (item: PieItem) => `${item.name}\n${shortAmount(item.value)}\n(${Number(item.percent).toFixed(2)}%)`,
        color: 'inherit',
        fontSize: 13,
        lineHeight: 18,
      },
      labelLine: { length: 20, length2: 20 },
      labelLayout: { hideOverlap: false },
    },
  ],
})

const halfFen = (value: number | null | undefined) => Math.abs(Number(value) || 0) < 0.005
const percentText = (value: number) => `${((value || 0) * 100).toFixed(1)}%`
const monthLabel = (value?: string) => {
  if (!value) return ''
  const [yearText, monthText] = value.split('-')
  return `${yearText}年${Number(monthText)}月底`
}
const cycleClass = (row: AssetRow) =>
  row.isDebt ? '' : TURNAROUND_CLASSES[row.turnaroundCycle || 'T+0'] || TURNAROUND_CLASSES['T+0']

type Props = {
  active: boolean
  billId: string
  memberId: string
  memberName: string
  members: AssetMember[]
  onOpenMembers: () => void
  onSwitchTab: (tab: string) => void
}

export function AssetOverview({ active, billId, memberId, memberName, members, onOpenMembers, onSwitchTab }: Props) {
  const { modal } = App.useApp()
  /** null 表示沿用上一个盘点日 */
  const [manualAsOf, setManualAsOf] = useState<string | null>(null)
  /** 会话内：排除固定资产后卡片净资产/总资产扣减该类合计，总负债不变 */
  const [excludeFixed, setExcludeFixed] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const [locatedType, setLocatedType] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [rateOpen, setRateOpen] = useState(false)
  const [hkdInput, setHkdInput] = useState('')
  const [usdInput, setUsdInput] = useState('')
  const formDialog = useRef<AssetFormHandle>(null)
  const recordDialog = useRef<AssetRecordHandle>(null)

  useEffect(() => {
    setManualAsOf(null)
    setOpenGroups({})
    setLocatedType('')
  }, [memberId])

  const stats = useAssetStats(billId, memberId, active).data
  const overview = useAssetOverview(billId, memberId, manualAsOf, active).data
  const summary = overview?.summary
  const asOf = manualAsOf ?? overview?.asOf ?? ''

  const assetAmount = Number(summary?.assetAmount) || 0
  const debtAmount = Number(summary?.debtAmount) || 0
  const netAmount = Number(summary?.netAmount) || 0

  const allGroups = useMemo(() => [...(stats?.assetGroups || []), ...(stats?.debtGroups || [])], [stats])

  const fixedAssetAmount = useMemo(() => {
    const fromChanges = (summary?.categoryChanges || []).find((item) => item.typeName === '固定资产')
    if (fromChanges) return Number(fromChanges.current) || 0
    return Number((stats?.assetGroups || []).find((item) => item.typeName === '固定资产')?.amount) || 0
  }, [summary, stats])
  const displayAssetAmount = excludeFixed ? assetAmount - fixedAssetAmount : assetAmount
  const displayNetAmount = excludeFixed ? netAmount - fixedAssetAmount : netAmount

  const shownAssetChange = asOf ? Number(summary?.totalChange) || 0 : 0
  const shownDebtChange = asOf ? Number(summary?.debtChange) || 0 : 0

  const orderedChanges = useMemo(() => {
    const rows = summary?.categoryChanges || []
    return TYPE_ORDER.map(
      (name) => rows.find((item) => item.typeName === name) || { type: name, typeName: name, current: 0, prev: 0, change: 0 },
    )
  }, [summary])
  const changeMax = Math.max(...orderedChanges.map((item) => Number(item.current) || 0), 1)
  const barHeight = (current: number) => `${Math.max(16, Math.round(((Number(current) || 0) / changeMax) * 78))}%`
  const typePieTotal = orderedChanges.reduce((sum, item) => sum + (Number(item.current) || 0), 0)

  const fourSlices = useMemo(() => {
    const rows = allGroups.flatMap((group) => group.assets)
    return ['living', 'steady', 'longterm'].map((key) => ({
      name: fourLabel(key),
      amount: rows
        .filter((row) => !row.isDebt && row.fourMoneyType === key)
        .reduce((sum, row) => sum + (Number(row.latestAmount) || 0), 0),
      color: FOUR_PIE_COLORS[fourLabel(key)] || '#1f6f5b',
    }))
  }, [allGroups])
  const fourTotal = fourSlices.reduce((sum, item) => sum + item.amount, 0)

  const fourOption = useMemo(() => pieOption(fourSlices), [fourSlices])
  const typeOption = useMemo(
    () =>
      pieOption(
        orderedChanges.map((item) => ({
          name: item.typeName,
          amount: Number(item.current) || 0,
          color: TYPE_PIE_COLORS[item.typeName] || '#1f6f5b',
        })),
      ),
    [orderedChanges],
  )

  const orderedGroups = useMemo(() => {
    return TYPE_ORDER.map((name) => allGroups.find((item) => item.typeName === name))
      .filter((item) => item !== undefined)
      .map((group) => {
        const base = group.type === 'debt' ? debtAmount : assetAmount
        const groupTotal = Number(group.amount) || 0
        const shareOfGroup = (amount: number) => (groupTotal > 0 ? amount / groupTotal : 0)
        const buckets = new Map<string, AssetRow[]>()
        for (const row of group.assets) {
          const key = row.memberId || row.memberName || '未命名'
          const list = buckets.get(key) || []
          list.push(row)
          buckets.set(key, list)
        }
        const rank = (row: AssetRow) => Math.max(0, TURNAROUND_ORDER.indexOf(row.turnaroundCycle || 'T+0'))
        const groupMembers = [...buckets.values()]
          .map((assets) => {
            const amount = assets.reduce((sum, row) => sum + (Number(row.latestAmount) || 0), 0)
            const known = assets.filter((row) => row.prevAmount != null)
            return {
              memberId: assets[0]?.memberId || '',
              memberName: assets[0]?.memberName || '未命名',
              amount,
              change: known.length ? known.reduce((sum, row) => sum + (Number(row.change) || 0), 0) : null,
              percent: shareOfGroup(amount),
              assets: assets
                .map((row) => ({ ...row, percent: shareOfGroup(Number(row.latestAmount) || 0) }))
                .sort((left, right) => rank(left) - rank(right)),
            }
          })
          .sort((left, right) => left.memberName.localeCompare(right.memberName, 'zh'))
        return { ...group, percent: base > 0 ? group.amount / base : 0, members: groupMembers }
      })
  }, [allGroups, assetAmount, debtAmount])
  const hasOverviewRows = allGroups.some((group) => group.assets.length > 0)

  const toggleGroup = (type: string) => setOpenGroups((current) => ({ ...current, [type]: !current[type] }))

  const focusGroup = (typeName: string) => {
    const group = orderedGroups.find((item) => item.typeName === typeName)
    if (!group) return
    setOpenGroups((current) => ({ ...current, [group.type]: true }))
    setLocatedType(group.type)
    requestAnimationFrame(() => {
      document.getElementById(`group-${group.type}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  const fourHost = useEChart(fourOption, active)
  const typeHost = useEChart(typeOption, active, focusGroup)

  const deleteAsset = (row: AssetRow) => {
    modal.confirm({
      title: '确认删除',
      content: '资产项目与历史记录将同时删除，无法恢复，确认要删除吗？',
      okText: '确定',
      cancelText: '取消',
      centered: true,
      onOk: async () => {
        setDeletingId(row.id)
        const res = await delAsset({ id: row.id })
        setDeletingId('')
        if (res.retCode !== 0) {
          notifyFail(res, '删除失败')
          return
        }
        await reloadAssets(billId)
      },
    })
  }

  const openRates = () => {
    setHkdInput(String(summary?.hkdRate || ''))
    setUsdInput(String(summary?.usdRate || ''))
    setRateOpen(true)
  }

  const saveRates = async () => {
    const res = await saveExchangeRate({ billId, hkdRate: hkdInput, usdRate: usdInput })
    if (res.retCode !== 0) return notifyFail(res, '汇率必须大于0')
    setRateOpen(false)
    await reloadAssets(billId)
  }

  return (
    <section className="overview" style={active ? undefined : { display: 'none' }}>
      <div className="top">
        <aside className="summary">
          <div className="summary-head">
            <h2>家庭资产</h2>
            <label className="exclude-fixed">
              <span>排除固定资产</span>
              <Switch size="small" checked={excludeFixed} onChange={setExcludeFixed} />
            </label>
          </div>
          <div className="metric">
            <div className="label">净资产</div>
            <div className="num up">{formatMoney(displayNetAmount)}</div>
          </div>
          <div className="metric">
            <div className="label">总资产</div>
            <div className="num">{formatMoney(displayAssetAmount)}</div>
          </div>
          <div className="metric">
            <div className="label">总负债</div>
            <div className="num down">{formatMoney(debtAmount)}</div>
          </div>
          <div className="actions">
            <button type="button" className="asset-btn primary" onClick={() => formDialog.current?.openCreate(memberId)}>
              登记资产
            </button>
            <button type="button" className="asset-btn" onClick={onOpenMembers}>
              成员
            </button>
            <button type="button" className="asset-btn" onClick={openRates}>
              汇率
            </button>
          </div>
          <div className="fx-line">
            金额均为人民币，外币按 1 港币 = {formatMoney(summary?.hkdRate ?? 0)} 元 · 1 美元 = {formatMoney(summary?.usdRate ?? 0)} 元 折算
            {summary?.ratesSaved ? '' : '。当前是尚未保存的初始值'}
          </div>
        </aside>

        <div className="chart-card change-card">
          <div className="change-head">
            <span>总资产</span>
            <span className={`change-num ${changeClass(shownAssetChange)}`}>{changeText(shownAssetChange)} 元</span>
            <span className="split">总负债</span>
            <span className={`change-num ${changeClass(halfFen(shownDebtChange) ? 0 : shownDebtChange)}`}>
              {halfFen(shownDebtChange) ? '没有变化' : `${changeText(shownDebtChange)} 元`}
            </span>
          </div>
          <div className="change-sub">
            截至
            <DatePicker
              className="compare-date"
              value={asOf ? dayjs(asOf) : null}
              format="YYYY-MM-DD"
              placeholder="选择日期"
              allowClear
              onChange={(value) => setManualAsOf(value ? value.format('YYYY-MM-DD') : '')}
            />
            {!asOf ? <span>还没有上一次登记</span> : null}
          </div>
          <div className="vchange">
            {orderedChanges.map((item) => (
              <div key={item.typeName} className="vchange-col" onClick={() => focusGroup(item.typeName)}>
                <div className="vchange-plot">
                  <div className={`vchange-label ${halfFen(item.change) ? 'muted' : changeClass(item.change)}`}>
                    {halfFen(item.change) ? '没有变化' : compactDelta(item.change)}
                  </div>
                  <div className="vchange-bar" style={{ height: barHeight(item.current) }}>
                    {shortAmount(item.current)}
                  </div>
                </div>
                <div className="vchange-name">{item.typeName}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="pie-col">
          <div className="chart-card pie-card pie-link" onClick={() => onSwitchTab('four')}>
            <h3>四笔钱</h3>
            <div className="legend">点击进入四笔钱。活钱、稳健、长期，不含保险，也不含负债</div>
            {!fourTotal ? <div className="pie-empty">暂无</div> : <div ref={fourHost} className="pie-host" />}
          </div>
          <div className="chart-card pie-card">
            <h3>资产类型</h3>
            <div className="legend">点击某一类，定位到下方表格并展开</div>
            {!typePieTotal ? <div className="pie-empty">暂无</div> : <div ref={typeHost} className="pie-host" />}
          </div>
        </div>
      </div>

      <div className="groups">
        {hasOverviewRows ? (
          <div className="sheet-head">
            <span>名称</span>
            <span>占本组</span>
            <span>当前金额</span>
            <span>换算</span>
            <span>较上次盘点</span>
            <span />
          </div>
        ) : null}
        {orderedGroups.map((group) => (
          <div key={group.type} id={`group-${group.type}`} className={`group${locatedType === group.type ? ' located' : ''}`}>
            <div className="group-head" data-fold={group.typeName} onClick={() => toggleGroup(group.type)}>
              <span>
                <i className="caret">{openGroups[group.type] ? '▾' : '▸'}</i>
                {group.typeName}
              </span>
              <span>
                占{group.type === 'debt' ? '负债' : '资产'} {percentText(group.percent)}
              </span>
              <span>{formatMoney(group.amount)}</span>
              <span>{shortAmount(group.amount)}</span>
              <span className={changeClass(group.change)}>{changeText(group.change)}</span>
              <span />
            </div>
            {openGroups[group.type]
              ? group.members.map((member) => (
                  <Fragment key={member.memberId || member.memberName}>
                    <div className="member-head">
                      <span>{member.memberName}</span>
                      <span>{percentText(member.percent)}</span>
                      <span>{formatMoney(member.amount)}</span>
                      <span>{shortAmount(member.amount)}</span>
                      <span className={changeClass(member.change)}>{changeText(member.change)}</span>
                      <span />
                    </div>
                    {member.assets.map((row) => (
                      <div
                        key={row.id}
                        className={`asset-row ${cycleClass(row)}`}
                        title={row.isDebt ? undefined : turnaroundLabel(row.turnaroundCycle)}
                        onClick={() => recordDialog.current?.open(row)}
                      >
                        <span>{row.name}</span>
                        <span>{percentText(row.percent)}</span>
                        <span>
                          {formatMoney(row.latestAmount)}
                          {rawNote(row.currency, row.rawAmount) ? <em className="fx">{rawNote(row.currency, row.rawAmount)}</em> : null}
                        </span>
                        <span>{shortAmount(row.latestAmount)}</span>
                        <span className={changeClass(row.prevAmount == null ? null : row.change)}>
                          {row.prevAmount == null ? '—' : changeText(row.change)}
                        </span>
                        <span className="row-actions">
                          <button
                            type="button"
                            className="link"
                            onClick={(event) => {
                              event.stopPropagation()
                              formDialog.current?.openEdit(row)
                            }}
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            className="link danger"
                            disabled={deletingId === row.id}
                            onClick={(event) => {
                              event.stopPropagation()
                              deleteAsset(row)
                            }}
                          >
                            删除
                          </button>
                        </span>
                      </div>
                    ))}
                  </Fragment>
                ))
              : null}
          </div>
        ))}
      </div>

      <LedgerCard active={active} billId={billId} memberId={memberId} memberName={memberName} />

      <AssetFormDialog ref={formDialog} billId={billId} members={members} />
      <AssetRecordDialog ref={recordDialog} billId={billId} />

      <Modal
        title="汇率"
        width={420}
        rootClassName="asset-modal"
        open={rateOpen}
        onCancel={() => setRateOpen(false)}
        footer={
          <Button type="primary" onClick={() => void saveRates()}>
            保存
          </Button>
        }
      >
        <p className="hint">1 单位外币折合多少人民币。改汇率不会改原币盘点。</p>
        <Form layout="vertical" component="div">
          <Form.Item label="港币">
            <Input value={hkdInput} onChange={(event) => setHkdInput(event.target.value)} />
          </Form.Item>
          <Form.Item label="美元">
            <Input value={usdInput} onChange={(event) => setUsdInput(event.target.value)} />
          </Form.Item>
        </Form>
      </Modal>
    </section>
  )
}

type LedgerProps = { active: boolean; billId: string; memberId: string; memberName: string }

/** 年度收支对账 */
function LedgerCard({ active, billId, memberId, memberName }: LedgerProps) {
  const [year, setYear] = useState(() => dayjs().year())
  const result: LedgerResult | undefined = useAssetLedger(billId, memberId, year, active).data
  const listed = (result?.years || []).filter((item) => Number.isFinite(item))
  const years = listed.length ? listed : [dayjs().year()]

  // 当前年份不在可选列表时跳到最后一个有数据的年份
  useEffect(() => {
    const list = (result?.years || []).filter((item) => Number.isFinite(item))
    if (list.length && !list.includes(year)) setYear(list[list.length - 1])
  }, [result, year])

  const assetSub =
    !result || result.assetChange == null
      ? '缺少盘点数据'
      : `${monthLabel(result.endMonth)} ${formatMoney(result.closingAsset)} − ${monthLabel(result.openingMonth)} ${formatMoney(result.openingAsset)}`

  return (
    <section className="ledger-card">
      <div className="ledger-head">
        <h3>年度收支对账</h3>
        <Select
          className="ledger-year"
          value={year}
          onChange={setYear}
          options={years.map((item) => ({ value: item, label: `${item} 年` }))}
        />
        <span className="ledger-range">{result?.message ? result.message : `统计至 ${monthLabel(result?.endMonth)}`}</span>
      </div>
      {result?.quantityRules?.length ? (
        <div className="ledger-rules">
          {result.quantityRules.map((rule) => (
            <span key={rule.id} className="rule-tag">
              {rule.name}：{rule.quantity} {rule.unitName || '单位'} × {formatMoney(rule.unitPrice)} 元/{rule.unitName || '单位'}
              {rule.belongUserName ? `（归属 ${rule.belongUserName}）` : rule.quantity > 0 ? '（未指定归属人）' : ''}
            </span>
          ))}
        </div>
      ) : null}
      <div className="ledger-stats">
        <div>
          <div className="label">记账总收入</div>
          <div className="num up">{formatMoney(result?.income)}</div>
        </div>
        <div>
          <div className="label">记账总支出</div>
          <div className="num down">{formatMoney(result?.expense)}</div>
        </div>
        <div>
          <div className="label">收支结余</div>
          <div className={`num ${changeClass(result?.surplus)}`}>{changeText(result?.surplus)}</div>
          <div className="sub">总收入 − 总支出</div>
        </div>
        <div>
          <div className="label">总资产变化</div>
          <div className={`num ${changeClass(result?.assetChange)}`}>{changeText(result?.assetChange)}</div>
          <div className="sub">{assetSub}</div>
        </div>
        <div>
          <div className="label">
            差额{' '}
            {result?.equal != null ? (
              <span className={`ledger-tag ${result.equal ? 'ok' : 'warn'}`}>{result.equal ? '相等' : '不相等'}</span>
            ) : null}
          </div>
          <div className={`num ${changeClass(result?.diff)}`}>{changeText(result?.diff)}</div>
          <div className="sub">总资产变化 − 收支结余</div>
        </div>
      </div>
      <div className="ledger-note">
        同期净资产变化 {changeText(result?.netChange)}
        。差额不为 0 时，常见原因是投资或房产估值涨跌、记账漏记或重复、资产没有及时盘点，以及还贷本金没有记成支出。
        {!memberId ? (
          '看全部时，每一笔收入和支出各记一次。'
        ) : result?.unmatched ? (
          result.message || '该成员没有对应的记账账号。收入和支出按 0 计。'
        ) : (
          <>
            收入只计归属「{memberName}」的收入。分摊按有效收入，与概览分账一致。
            {(result?.effectiveIncome || []).map((person, index) => (
              <span key={person.userId}>
                {index ? '，' : ''}
                {person.name} {formatMoney(person.effectiveIncome)}
              </span>
            ))}
            。支出含只归属他的 {formatMoney(result?.exclusive)}，共同支出拆入 {formatMoney(result?.sharedShare)}，公共支出拆入{' '}
            {formatMoney(result?.publicShare)}。
          </>
        )}
      </div>
    </section>
  )
}
