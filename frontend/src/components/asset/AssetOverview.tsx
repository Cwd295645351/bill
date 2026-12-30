import i18n, { useLocale } from '@/i18n'
import { useTranslation } from 'react-i18next'
import { App, Button, DatePicker, Form, Input, Modal, Select, Switch } from 'antd'
import dayjs from 'dayjs'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { delAsset, saveExchangeRate } from '@/api/asset'
import { AssetFormDialog, type AssetFormHandle } from '@/components/asset/AssetFormDialog'
import { AssetRecordDialog, type AssetRecordHandle } from '@/components/asset/AssetRecordDialog'
import {
  TURNAROUND_TYPES,
  assetTypeLabel,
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

const TYPE_ORDER = ['living', 'longterm', 'steady', 'receivable', 'debt'] as const
const TURNAROUND_ORDER: string[] = TURNAROUND_TYPES.map((item) => item.value)
const TURNAROUND_CLASSES: Record<string, string> = {
  'T+0': 'cycle-t0',
  'T+1': 'cycle-t1',
  长期: 'cycle-longterm',
  不可提现: 'cycle-nonwithdrawable',
}
const FOUR_PIE_COLORS: Record<string, string> = { living: '#1f6f5b', steady: '#3d8b74', longterm: '#c4893a' }
const TYPE_PIE_COLORS: Record<string, string> = {
  living: '#1f6f5b',
  longterm: '#c4893a',
  steady: '#8a6a3b',
  receivable: '#4d6b62',
  debt: '#c2413a',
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
  return i18n.t('asset:overview.monthEnd', { year: yearText, month: Number(monthText) })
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
  const { t } = useTranslation(['asset', 'common'])
  const locale = useLocale()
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
    const fromChanges = (summary?.categoryChanges || []).find((item) => item.type === 'steady')
    if (fromChanges) return Number(fromChanges.current) || 0
    return Number((stats?.assetGroups || []).find((item) => item.type === 'steady')?.amount) || 0
  }, [summary, stats])
  const displayAssetAmount = excludeFixed ? assetAmount - fixedAssetAmount : assetAmount
  const displayNetAmount = excludeFixed ? netAmount - fixedAssetAmount : netAmount

  const shownAssetChange = asOf ? Number(summary?.totalChange) || 0 : 0
  const shownDebtChange = asOf ? Number(summary?.debtChange) || 0 : 0

  const orderedChanges = useMemo(() => {
    const rows = summary?.categoryChanges || []
    return TYPE_ORDER.map(
      (typeKey) => rows.find((item) => item.type === typeKey) || { type: typeKey, typeName: assetTypeLabel(typeKey), current: 0, prev: 0, change: 0 },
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
      color: FOUR_PIE_COLORS[key] || '#1f6f5b',
    }))
  }, [allGroups, locale])
  const fourTotal = fourSlices.reduce((sum, item) => sum + item.amount, 0)

  const fourOption = useMemo(() => pieOption(fourSlices), [fourSlices])
  const typeOption = useMemo(
    () =>
      pieOption(
        orderedChanges.map((item) => ({
          name: assetTypeLabel(item.type || item.typeName),
          amount: Number(item.current) || 0,
          color: TYPE_PIE_COLORS[item.type] || '#1f6f5b',
        })),
      ),
    [orderedChanges],
  )

  const orderedGroups = useMemo(() => {
    return TYPE_ORDER.map((typeKey) => allGroups.find((item) => item.type === typeKey))
      .filter((item) => item !== undefined)
      .map((group) => {
        const base = group.type === 'debt' ? debtAmount : assetAmount
        const groupTotal = Number(group.amount) || 0
        const shareOfGroup = (amount: number) => (groupTotal > 0 ? amount / groupTotal : 0)
        const buckets = new Map<string, AssetRow[]>()
        for (const row of group.assets) {
          const key = row.memberId || row.memberName || t('asset:unnamed')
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
              memberName: assets[0]?.memberName || t('asset:unnamed'),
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

  const focusGroup = (typeOrName: string) => {
    const group = orderedGroups.find((item) => item.type === typeOrName || item.typeName === typeOrName || assetTypeLabel(item.type) === typeOrName)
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
      title: t('common:status.confirmDelete'),
      content: t('asset:overview.deleteContent'),
      okText: t('common:actions.confirm'),
      cancelText: t('common:actions.cancel'),
      centered: true,
      onOk: async () => {
        setDeletingId(row.id)
        const res = await delAsset({ id: row.id })
        setDeletingId('')
        if (res.retCode !== 0) {
          notifyFail(res, t('common:status.deleteFailed'))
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
    if (res.retCode !== 0) return notifyFail(res, t('asset:overview.rateInvalid'))
    setRateOpen(false)
    await reloadAssets(billId)
  }

  return (
    <section className="overview" style={active ? undefined : { display: 'none' }}>
      <div className="top">
        <aside className="summary">
          <div className="summary-head">
            <h2>{t('asset:overview.title')}</h2>
            <label className="exclude-fixed">
              <span>{t('asset:overview.excludeFixed')}</span>
              <Switch size="small" checked={excludeFixed} onChange={setExcludeFixed} />
            </label>
          </div>
          <div className="metric">
            <div className="label">{t('asset:overview.netWorth')}</div>
            <div className="num up">{formatMoney(displayNetAmount)}</div>
          </div>
          <div className="metric">
            <div className="label">{t('asset:overview.totalAssets')}</div>
            <div className="num">{formatMoney(displayAssetAmount)}</div>
          </div>
          <div className="metric">
            <div className="label">{t('asset:overview.totalDebt')}</div>
            <div className="num down">{formatMoney(debtAmount)}</div>
          </div>
          <div className="actions">
            <button type="button" className="asset-btn primary" onClick={() => formDialog.current?.openCreate(memberId)}>
              {t('asset:overview.addAsset')}
            </button>
            <button type="button" className="asset-btn" onClick={onOpenMembers}>
              {t('asset:overview.members')}
            </button>
            <button type="button" className="asset-btn" onClick={openRates}>
              {t('asset:overview.rates')}
            </button>
          </div>
          <div className="fx-line">
            {t('asset:overview.rateNotice', { hkd: formatMoney(summary?.hkdRate ?? 0), usd: formatMoney(summary?.usdRate ?? 0) })}
            {summary?.ratesSaved ? '' : t('asset:overview.rateUnsaved')}
          </div>
        </aside>

        <div className="chart-card change-card">
          <div className="change-head">
            <span>{t('asset:overview.totalAssets')}</span>
            <span className={`change-num ${changeClass(shownAssetChange)}`}>{changeText(shownAssetChange)} {t('asset:overview.yuan')}</span>
            <span className="split">{t('asset:overview.totalDebt')}</span>
            <span className={`change-num ${changeClass(halfFen(shownDebtChange) ? 0 : shownDebtChange)}`}>
              {halfFen(shownDebtChange) ? t('asset:noChange') : `${changeText(shownDebtChange)} ${t('asset:overview.yuan')}`}
            </span>
          </div>
          <div className="change-sub">
            {t('asset:overview.asOf')}
            <DatePicker
              className="compare-date"
              value={asOf ? dayjs(asOf) : null}
              format="YYYY-MM-DD"
              placeholder={t('asset:overview.selectDate')}
              allowClear
              onChange={(value) => setManualAsOf(value ? value.format('YYYY-MM-DD') : '')}
            />
            {!asOf ? <span>{t('asset:overview.noPrevRecord')}</span> : null}
          </div>
          <div className="vchange">
            {orderedChanges.map((item) => (
              <div key={item.type} className="vchange-col" onClick={() => focusGroup(item.type)}>
                <div className="vchange-plot">
                  <div className={`vchange-label ${halfFen(item.change) ? 'muted' : changeClass(item.change)}`}>
                    {halfFen(item.change) ? t('asset:noChange') : compactDelta(item.change)}
                  </div>
                  <div className="vchange-bar" style={{ height: barHeight(item.current) }}>
                    {shortAmount(item.current)}
                  </div>
                </div>
                <div className="vchange-name">{assetTypeLabel(item.type || item.typeName)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="pie-col">
          <div className="chart-card pie-card pie-link" onClick={() => onSwitchTab('four')}>
            <h3>{t('asset:overview.fourTitle')}</h3>
            <div className="legend">{t('asset:overview.fourLegend')}</div>
            {!fourTotal ? <div className="pie-empty">{t('asset:four.empty')}</div> : <div ref={fourHost} className="pie-host" />}
          </div>
          <div className="chart-card pie-card">
            <h3>{t('asset:overview.typeTitle')}</h3>
            <div className="legend">{t('asset:overview.typeLegend')}</div>
            {!typePieTotal ? <div className="pie-empty">{t('asset:four.empty')}</div> : <div ref={typeHost} className="pie-host" />}
          </div>
        </div>
      </div>

      <div className="groups">
        {hasOverviewRows ? (
          <div className="sheet-head">
            <span>{t('asset:overview.colName')}</span>
            <span>{t('asset:overview.colGroupShare')}</span>
            <span>{t('asset:overview.colCurrent')}</span>
            <span>{t('asset:overview.colConverted')}</span>
            <span>{t('asset:overview.colVsPrev')}</span>
            <span />
          </div>
        ) : null}
        {orderedGroups.map((group) => (
          <div key={group.type} id={`group-${group.type}`} className={`group${locatedType === group.type ? ' located' : ''}`}>
            <div className="group-head" data-fold={group.type} onClick={() => toggleGroup(group.type)}>
              <span>
                <i className="caret">{openGroups[group.type] ? '▾' : '▸'}</i>
                {assetTypeLabel(group.type || group.typeName)}
              </span>
              <span>
                {group.type === 'debt' ? t('asset:overview.shareOfDebt', { percent: percentText(group.percent) }) : t('asset:overview.shareOfAssets', { percent: percentText(group.percent) })}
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
                            {t('common:actions.edit')}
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
                            {t('common:actions.delete')}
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
        title={t('asset:overview.rateModalTitle')}
        width={420}
        rootClassName="asset-modal"
        open={rateOpen}
        onCancel={() => setRateOpen(false)}
        footer={
          <Button type="primary" onClick={() => void saveRates()}>
            {t('common:actions.save')}
          </Button>
        }
      >
        <p className="hint">{t('asset:overview.rateModalHint')}</p>
        <Form layout="vertical" component="div">
          <Form.Item label={t('asset:currencies.HKD')}>
            <Input value={hkdInput} onChange={(event) => setHkdInput(event.target.value)} />
          </Form.Item>
          <Form.Item label={t('asset:currencies.USD')}>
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
  const { t } = useTranslation(['asset', 'common'])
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
      ? t('asset:overview.missingSnapshot')
      : `${monthLabel(result.endMonth)} ${formatMoney(result.closingAsset)} − ${monthLabel(result.openingMonth)} ${formatMoney(result.openingAsset)}`

  return (
    <section className="ledger-card">
      <div className="ledger-head">
        <h3>{t('asset:overview.reconcileTitle')}</h3>
        <Select
          className="ledger-year"
          value={year}
          onChange={setYear}
          options={years.map((item) => ({ value: item, label: t('asset:overview.yearOption', { year: item }) }))}
        />
        <span className="ledger-range">{result?.message ? result.message : t('asset:overview.statsUntil', { month: monthLabel(result?.endMonth) })}</span>
      </div>
      {result?.quantityRules?.length ? (
        <div className="ledger-rules">
          {result.quantityRules.map((rule) => (
            <span key={rule.id} className="rule-tag">
              {t('asset:overview.ruleLine', { name: rule.name, qty: rule.quantity, unit: rule.unitName || t('common:currency.unit'), price: formatMoney(rule.unitPrice) })}
              {rule.belongUserName ? t('asset:overview.ruleBelong', { name: rule.belongUserName }) : rule.quantity > 0 ? t('asset:overview.ruleUnassigned') : ''}
            </span>
          ))}
        </div>
      ) : null}
      <div className="ledger-stats">
        <div>
          <div className="label">{t('asset:overview.ledgerIncome')}</div>
          <div className="num up">{formatMoney(result?.income)}</div>
        </div>
        <div>
          <div className="label">{t('asset:overview.ledgerExpense')}</div>
          <div className="num down">{formatMoney(result?.expense)}</div>
        </div>
        <div>
          <div className="label">{t('asset:overview.ledgerSurplus')}</div>
          <div className={`num ${changeClass(result?.surplus)}`}>{changeText(result?.surplus)}</div>
          <div className="sub">{t('asset:overview.ledgerSurplusSub')}</div>
        </div>
        <div>
          <div className="label">{t('asset:overview.assetChange')}</div>
          <div className={`num ${changeClass(result?.assetChange)}`}>{changeText(result?.assetChange)}</div>
          <div className="sub">{assetSub}</div>
        </div>
        <div>
          <div className="label">
            {t('asset:overview.diffLabel')}{' '}
            {result?.equal != null ? (
              <span className={`ledger-tag ${result.equal ? 'ok' : 'warn'}`}>{result.equal ? t('asset:overview.equal') : t('asset:overview.notEqual')}</span>
            ) : null}
          </div>
          <div className={`num ${changeClass(result?.diff)}`}>{changeText(result?.diff)}</div>
          <div className="sub">{t('asset:overview.diffSub')}</div>
        </div>
      </div>
      <div className="ledger-note">
        {t('asset:overview.netChangeNote', { change: changeText(result?.netChange) })}
        {t('asset:overview.reconcileExplain')}
        {!memberId ? (
          t('asset:overview.reconcileAllNote')
        ) : result?.unmatched ? (
          result.message || t('asset:overview.reconcileNoAccount')
        ) : (
          <>
            {t('asset:overview.reconcileMemberIncome', { name: memberName })}
            {(result?.effectiveIncome || []).map((person, index) => (
              <span key={person.userId}>
                {index ? '，' : ''}
                {person.name} {formatMoney(person.effectiveIncome)}
              </span>
            ))}
            {t('asset:overview.reconcileMemberExpense', { exclusive: formatMoney(result?.exclusive), shared: formatMoney(result?.sharedShare) })}
            {formatMoney(result?.publicShare)}。
          </>
        )}
      </div>
    </section>
  )
}
