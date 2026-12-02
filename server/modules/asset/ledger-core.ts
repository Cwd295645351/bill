import type {
  AssetRecord,
  BillUserRecord,
  MemberRecord,
  OverviewRuleRecord,
  OverviewRuleYearRecord,
  TransactionRecord
} from '../../types/entities'
import type { LedgerInput, LedgerQuantityInput, LedgerResult } from './types'
import { and, asc, eq, gte, lte, sql } from 'drizzle-orm'
import {
  assets,
  billOverviewRules,
  billOverviewRuleYears,
  billUsers,
  db,
  members,
  transactions
} from '../../database'
import dayjs from 'dayjs'
import { buildSettlement } from '../overview'
import { countsAsExpense } from '../budget/spend'
import { getLatestSnapshotsBefore } from './record-service'
import { getBillRates, toCny } from './fx'
import { applyActiveMemberScope } from './member-service'

const round2 = (value: number) => Math.round(value * 100) / 100

/** 记账年份查询行。year 是日期表达式的别名，不是表列 */
interface LedgerYearRow {
  year?: string | number | null
}

/** 某月底的人民币总资产和净资产。没有任何盘点时为空 */
const totalsAt = async (assets: AssetRecord[], rates: { hkdRate: number; usdRate: number }, monthEnd: number) => {
  const ids = assets.map((asset) => asset.id).filter((id) => Boolean(id))
  if (!ids.length) return { asset: null as number | null, net: null as number | null }
  const snaps = await getLatestSnapshotsBefore(ids, monthEnd)
  if (!snaps.length) return { asset: null, net: null }
  let assetSum = 0
  let debtSum = 0
  let seenAsset = false
  snaps.forEach((snap) => {
    const asset = assets.find((item) => item.id === snap.assetId)
    if (!asset) return
    const amount = toCny(snap.amount, asset.currency, rates)
    if (asset.isDebt) debtSum += amount
    else {
      assetSum += amount
      seenAsset = true
    }
  })
  return {
    asset: seenAsset ? round2(assetSum) : null,
    net: round2(assetSum - debtSum)
  }
}

/** 有记账的年份 */
const ledgerYears = async (billId: string) => {
  const rows = await db
    .selectDistinct({ year: sql<string>`to_char(to_timestamp(${transactions.date} / 1000.0), 'YYYY')`.as('year') })
    .from(transactions)
    .where(and(eq(transactions.billId, billId), eq(transactions.isDel, false)))
    .orderBy(sql`year`)
  return (rows as LedgerYearRow[]).map((row) => Number(row.year)).filter((year) => Number.isFinite(year))
}

/**
 * 年度对账。单人支出调用概览的 buildSettlement，不另写分摊。
 * 不写记账，也不写概览规则。
 */
const buildLedger = async ({ billId, year, memberId, quantityInputs }: LedgerInput): Promise<[string | null, null] | [null, LedgerResult]> => {
  if (!billId) return ['账本id不能为空', null]
  const yearNum = Number(year) || dayjs().year()
  const now = dayjs()
  const endMonth = yearNum === now.year() ? now.month() + 1 : 12
  const begin = dayjs(`${yearNum}-01-01`).startOf('year').valueOf()
  const end = dayjs(`${yearNum}-${String(endMonth).padStart(2, '0')}-01`).endOf('month').valueOf()

  const years = await ledgerYears(String(billId))
  const rules = await db
    .select()
    .from(billOverviewRules)
    .where(and(eq(billOverviewRules.billId, String(billId)), eq(billOverviewRules.enabled, true))) as OverviewRuleRecord[]
  const savedYears = await db
    .select()
    .from(billOverviewRuleYears)
    .where(and(eq(billOverviewRuleYears.billId, String(billId)), eq(billOverviewRuleYears.year, yearNum))) as OverviewRuleYearRecord[]
  const savedYearMap = new Map<string, { quantity: number; belongUserId: string }>()
  savedYears.forEach((item) => {
    savedYearMap.set(String(item.ruleId), {
      quantity: Number(item.quantity) || 0,
      belongUserId: item.belongUserId ? String(item.belongUserId) : ''
    })
  })

  const billUserRows = await db
    .select()
    .from(billUsers)
    .where(eq(billUsers.billId, String(billId)))
    .orderBy(asc(billUsers.id)) as BillUserRecord[]
  const userMap = new Map<string, string>()
  billUserRows.forEach((u) => {
    if (u.userId) userMap.set(String(u.userId), u.userName || '')
  })

  const quantityRules = rules.filter((rule) => rule.ruleType === 'quantity').map((rule) => {
    const saved = savedYearMap.get(String(rule.id))
    const belongUserId = saved ? saved.belongUserId : ''
    return {
      id: rule.id,
      name: rule.name,
      unitName: rule.unitName || '',
      unitPrice: Number(rule.unitPrice) || 0,
      quantity: saved ? saved.quantity : 0,
      belongUserId,
      belongUserName: belongUserId ? (userMap.get(belongUserId) || '') : ''
    }
  })
  const memberIds = new Set<string>(billUserRows.map((item) => item.userId).filter((id) => Boolean(id)))
  const inputs = Array.isArray(quantityInputs) ? quantityInputs : []
  for (const input of inputs) {
    const quantity = input?.quantity === undefined || input?.quantity === null || input?.quantity === '' ? 0 : Number(input.quantity)
    if (!Number.isFinite(quantity) || quantity < 0) return ['数量不能为负', null]
  }

  // 构造最终参与计算的 inputs：如果调用方传了有效输入优先使用；若传空或未传则回退使用该年已保存的配置
  const inputRuleMap = new Map<string, LedgerQuantityInput>()
  inputs.forEach((input) => {
    if (input && input.ruleId) inputRuleMap.set(String(input.ruleId), input)
  })
  const effectiveInputs = quantityRules.map((rule) => {
    const fromInput = inputRuleMap.get(String(rule.id))
    if (fromInput && (fromInput.quantity !== '' && fromInput.quantity != null)) {
      return {
        ruleId: String(rule.id),
        quantity: Number(fromInput.quantity) || 0,
        belongUserId: String(fromInput.belongUserId || '')
      }
    }
    const saved = savedYearMap.get(String(rule.id))
    return {
      ruleId: String(rule.id),
      quantity: saved ? saved.quantity : 0,
      belongUserId: saved ? saved.belongUserId : ''
    }
  })

  const txRows = await db
    .select({
      id: transactions.id,
      billId: transactions.billId,
      userId: transactions.userId,
      date: transactions.date,
      type: transactions.type,
      money: transactions.money,
      isDel: transactions.isDel,
      belongUserId: transactions.belongUserId,
      costTypeId: transactions.costTypeId,
      costTypeName: transactions.costTypeName,
      belongUserName: transactions.belongUserName,
      reimbursement: transactions.reimbursement
    })
    .from(transactions)
    .where(and(
      eq(transactions.billId, String(billId)),
      gte(transactions.date, begin),
      lte(transactions.date, end),
      eq(transactions.isDel, false)
    )) as TransactionRecord[]
  let income = 0
  let expense = 0
  txRows.forEach((row) => {
    const money = Number(row.money) || 0
    if (Number(row.type) === 2) income += money
    if (countsAsExpense(row.type, row.reimbursement)) expense += money
  })
  income = round2(income)
  expense = round2(expense)

  let assetWhere = and(eq(assets.billId, String(billId)), eq(assets.isDel, false))
  let unmatched = false
  let person: BillUserRecord | null = null
  if (memberId) {
    const [assetMember] = await db
      .select()
      .from(members)
      .where(and(eq(members.id, String(memberId)), eq(members.billId, String(billId)), eq(members.isDel, false)))
      .limit(1) as MemberRecord[]
    if (!assetMember) return ['成员不存在', null]
    assetWhere = and(assetWhere, eq(assets.memberId, String(memberId)))
    const linkedUserId = assetMember.userId ? String(assetMember.userId) : ''
    person = linkedUserId
      ? billUserRows.find((item) => String(item.userId) === linkedUserId) || null
      : null
    unmatched = !person
  } else {
    const [scopeErr, scope] = await applyActiveMemberScope(String(billId), '')
    if (scopeErr || !scope) return [scopeErr, null]
    assetWhere = scope
  }

  let exclusive = 0
  let sharedShare = 0
  let publicShare = 0
  let effectiveIncome: { userId: string; name: string; effectiveIncome: number }[] = []
  if (person) {
    const settlement = buildSettlement({
      members: billUserRows.map((item) => ({ userId: String(item.userId || ''), name: String(item.userName || '') })),
      rules: rules.map((item) => ({
        id: String(item.id || ''),
        ruleType: item.ruleType,
        unitPrice: item.unitPrice,
        costTypeId: item.costTypeId
      })),
      quantityInputs: effectiveInputs,
      transactions: txRows.map((row) => ({
        type: row.type,
        money: row.money,
        userId: row.userId,
        belongUserId: row.belongUserId,
        belongUserName: row.belongUserName,
        costTypeId: row.costTypeId,
        costTypeName: row.costTypeName,
        reimbursement: row.reimbursement
      }))
    })
    const mine = settlement.members.find((item) => item.userId === person?.userId)
    income = Number(mine?.income) || 0
    expense = Number(mine?.borne) || 0
    exclusive = Number(mine?.exclusive) || 0
    sharedShare = Number(mine?.sharedShare) || 0
    publicShare = Number(mine?.publicShare) || 0
    effectiveIncome = settlement.members.map((item) => ({
      userId: item.userId,
      name: item.name,
      effectiveIncome: Math.max(Number(item.effectiveIncome) || 0, 0)
    }))
  } else if (!unmatched && memberIds.size) {
    const settlement = buildSettlement({
      members: billUserRows.map((item) => ({ userId: String(item.userId || ''), name: String(item.userName || '') })),
      rules: rules.map((item) => ({
        id: String(item.id || ''),
        ruleType: item.ruleType,
        unitPrice: item.unitPrice,
        costTypeId: item.costTypeId
      })),
      quantityInputs: effectiveInputs,
      transactions: txRows.map((row) => ({
        type: row.type,
        money: row.money,
        belongUserId: row.belongUserId,
        costTypeId: row.costTypeId,
        reimbursement: row.reimbursement
      }))
    })
    effectiveIncome = settlement.members.map((item) => ({
      userId: item.userId,
      name: item.name,
      effectiveIncome: Math.max(Number(item.effectiveIncome) || 0, 0)
    }))
  }

  if (unmatched) {
    income = 0
    expense = 0
  }

  const assetRows = (await db.select().from(assets).where(assetWhere)) as AssetRecord[]
  const rates = await getBillRates(String(billId))
  const prevDec = dayjs(`${yearNum}-01-01`).subtract(1, 'month').endOf('month')
  let opening = await totalsAt(assetRows, rates, prevDec.valueOf())
  let openingMonth = `${yearNum - 1}-12`
  if (opening.asset == null) {
    for (let month = 1; month <= endMonth; month += 1) {
      const monthEnd = dayjs(`${yearNum}-${String(month).padStart(2, '0')}-01`).endOf('month')
      const cell = await totalsAt(assetRows, rates, monthEnd.valueOf())
      if (cell.asset != null) {
        opening = cell
        openingMonth = monthEnd.format('YYYY-MM')
        break
      }
    }
  }
  const closingEnd = dayjs(`${yearNum}-${String(endMonth).padStart(2, '0')}-01`).endOf('month')
  const closing = await totalsAt(assetRows, rates, closingEnd.valueOf())
  const assetChange = opening.asset == null || closing.asset == null ? null : round2(closing.asset - opening.asset)
  const netChange = opening.net == null || closing.net == null ? null : round2(closing.net - opening.net)
  const surplus = round2(income - expense)
  const diff = assetChange == null ? null : round2(assetChange - surplus)

  return [null, {
    year: yearNum,
    years,
    endMonth: closingEnd.format('YYYY-MM'),
    openingMonth,
    openingAsset: opening.asset,
    closingAsset: closing.asset,
    income,
    expense,
    surplus,
    exclusive,
    sharedShare,
    publicShare,
    effectiveIncome,
    unmatched,
    message: unmatched ? '该成员没有对应的记账账号' : (txRows.length ? '' : '这一年还没有记账'),
    assetChange,
    netChange,
    diff,
    equal: diff == null ? null : Math.abs(diff) < 0.01,
    quantityRules
  }]
}

export { buildLedger }
