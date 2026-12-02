import type { AssetRecord, BillUserRecord, MemberRecord, RetirePlanRecord, TransactionRecord } from '../../types/entities'
import type { RetirePlanInput, RetirePlanResult, SaveRetirePlanInput } from './types'
import { and, asc, eq, gte, isNull, sql } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { assetRetirePlans, assets, billUsers, db, members, transactions } from '../../database'
import dayjs from 'dayjs'
import { isMultiBelong, isPublicBelong, splitBelongIds } from '../transaction'
import { allocatePublic } from '../overview'
import { getLatestSnapshotsBefore } from './record-service'
import { getBillRates, toCny } from './fx'
import { applyActiveMemberScope } from './member-service'
import { countsAsExpense } from '../budget/spend'

const round2 = (value: number) => Math.round(value * 100) / 100

const monthKey = (stamp: number) => dayjs(stamp).format('YYYY-MM')

/** 近 N 年窗口，截止本月。早于第一笔记账的月份不放进来 */
const windowMonths = (years: number, firstStamp: number | null) => {
  const count = years === 5 ? 60 : 36
  const end = dayjs().startOf('month')
  const start = end.subtract(count - 1, 'month')
  const first = firstStamp == null ? null : dayjs(firstStamp).startOf('month')
  const months: string[] = []
  let cursor = start
  while (cursor.isBefore(end) || cursor.isSame(end, 'month')) {
    if (!first || !cursor.isBefore(first, 'month')) months.push(cursor.format('YYYY-MM'))
    cursor = cursor.add(1, 'month')
  }
  return months
}

interface Flow {
  income: Record<string, number>
  expense: Record<string, number>
}

/** 把记账按月归到每个人。全部视图下，共同和公共支出平均拆开，使各人相加仍等于原金额一次 */
const monthFlows = (rows: TransactionRecord[], people: { userId: string; name: string }[], household: boolean) => {
  const ids = people.map((item) => item.userId)
  const idSet = new Set(ids)
  const byMonth = new Map<string, Flow>()
  const ensure = (key: string) => {
    const found = byMonth.get(key)
    if (found) return found
    const flow: Flow = { income: {}, expense: {} }
    ids.forEach((id) => {
      flow.income[id] = 0
      flow.expense[id] = 0
    })
    byMonth.set(key, flow)
    return flow
  }
  // 只取布尔值。类型谓词会把「不是多人」收成空归属，和实际分支不一致
  const multiBelong = (value: string): boolean => isMultiBelong(value)
  rows.forEach((row) => {
    const key = monthKey(Number(row.date))
    const flow = ensure(key)
    const cents = Math.round((Number(row.money) || 0) * 100)
    // 空归属与未填都按「全部」处理，和 isPublicBelong 的结果相同
    const belongUserId = typeof row.belongUserId === 'string' ? row.belongUserId : ''
    if (Number(row.type) === 2) {
      if (!isPublicBelong(belongUserId) && idSet.has(belongUserId)) flow.income[belongUserId] += cents
      return
    }
    if (!countsAsExpense(row.type, row.reimbursement)) return
    if (!household) {
      if (!isPublicBelong(belongUserId) && !multiBelong(belongUserId) && idSet.has(belongUserId)) {
        flow.expense[belongUserId] += cents
      }
      return
    }
    if (isPublicBelong(belongUserId)) {
      const shares = allocatePublic(cents, ids.map(() => 1))
      ids.forEach((id, index) => {
        flow.expense[id] += shares[index] || 0
      })
      return
    }
    if (multiBelong(belongUserId)) {
      const group = splitBelongIds(belongUserId).filter((id) => idSet.has(id))
      const shares = allocatePublic(cents, group.map(() => 1))
      group.forEach((id, index) => {
        flow.expense[id] += shares[index] || 0
      })
      return
    }
    if (idSet.has(belongUserId)) flow.expense[belongUserId] += cents
  })
  return byMonth
}

const averageOf = (
  people: { userId: string; name: string }[],
  months: string[],
  flows: Map<string, Flow>,
  field: 'income' | 'expense',
  skipIdle: boolean
) => {
  const idle: { name: string; month: string }[] = []
  const value = people.reduce((sum, person) => {
    const used = months.filter((month) => {
      const cents = flows.get(month)?.[field][person.userId] || 0
      if (field === 'income' && cents <= 0) idle.push({ name: person.name, month })
      if (field === 'income' && skipIdle && cents <= 0) return false
      return true
    })
    const total = used.reduce((inner, month) => inner + (flows.get(month)?.[field][person.userId] || 0), 0)
    return sum + (used.length ? total / used.length : 0)
  }, 0)
  return { value: round2(value / 100), idle }
}

/** 从开始月到本月（目标月更早则只到目标月）的月底净资产 */
const netSeries = async (assets: AssetRecord[], rates: { hkdRate: number; usdRate: number }, startMonth: string, targetMonth: string | null) => {
  const start = dayjs(`${startMonth}-01`)
  if (!start.isValid()) return []
  const now = dayjs().startOf('month')
  const target = targetMonth ? dayjs(`${targetMonth}-01`) : null
  const end = target && target.isValid() && target.isBefore(now, 'month') ? target : now
  const points: { month: string; value: number | null }[] = []
  let cursor = start.startOf('month')
  const ids = assets.map((asset) => asset.id).filter((id): id is string => Boolean(id))
  while (cursor.isBefore(end) || cursor.isSame(end, 'month')) {
    if (!ids.length) {
      points.push({ month: cursor.format('YYYY-MM'), value: null })
    } else {
      const snaps = await getLatestSnapshotsBefore(ids, cursor.endOf('month').valueOf())
      if (!snaps.length) points.push({ month: cursor.format('YYYY-MM'), value: null })
      else {
        let assetSum = 0
        let debtSum = 0
        snaps.forEach((snap) => {
          const asset = assets.find((item) => item.id === snap.assetId)
          if (!asset) return
          const amount = toCny(snap.amount, asset.currency, rates)
          if (asset.isDebt) debtSum += amount
          else assetSum += amount
        })
        points.push({ month: cursor.format('YYYY-MM'), value: round2(assetSum - debtSum) })
      }
    }
    cursor = cursor.add(1, 'month')
  }
  return points
}

const currentNet = async (billId: string, memberId: string | null) => {
  const [scopeErr, scope] = await applyActiveMemberScope(billId, memberId || '')
  if (scopeErr || !scope) return { net: 0, assets: [] as AssetRecord[], rates: await getBillRates(billId), error: scopeErr }
  const assetRows = (await db.select().from(assets).where(scope)) as AssetRecord[]
  const rates = await getBillRates(billId)
  let assetSum = 0
  let debtSum = 0
  assetRows.forEach((asset) => {
    const amount = toCny(asset.latestAmount, asset.currency, rates)
    if (asset.isDebt) debtSum += amount
    else assetSum += amount
  })
  return { net: round2(assetSum - debtSum), assets: assetRows, rates, error: null as string | null }
}

const readPlan = async (billId: string, memberId: string | null): Promise<RetirePlanRecord | null> => {
  const where = memberId
    ? and(eq(assetRetirePlans.billId, billId), eq(assetRetirePlans.memberId, memberId))
    : and(eq(assetRetirePlans.billId, billId), isNull(assetRetirePlans.memberId))
  const [row] = await db.select().from(assetRetirePlans).where(where).limit(1)
  return (row as RetirePlanRecord | undefined) || null
}

/** 读取计划，并附上月均收支。单人支出不调用分账 */
const getRetirePlan = async ({ billId, memberId, incomeYears, expenseYears, skipIdle }: RetirePlanInput): Promise<[string | null, null] | [null, RetirePlanResult]> => {
  if (!billId) return ['账本id不能为空', null]
  const scope = memberId ? String(memberId) : null
  if (scope) {
    const [assetMember] = await db
      .select()
      .from(members)
      .where(and(eq(members.id, scope), eq(members.billId, String(billId)), eq(members.isDel, false)))
      .limit(1) as MemberRecord[]
    if (!assetMember) return ['成员不存在', null]
  }
  const plan = await readPlan(String(billId), scope)
  const billUserRows = (await db
    .select()
    .from(billUsers)
    .where(eq(billUsers.billId, String(billId)))
    .orderBy(asc(billUsers.id))) as BillUserRecord[]
  let people = billUserRows.map((item) => ({ userId: String(item.userId), name: String(item.userName || '') }))
  let unmatched = false
  if (scope) {
    const [assetMember] = await db
      .select()
      .from(members)
      .where(and(eq(members.id, scope), eq(members.billId, String(billId)), eq(members.isDel, false)))
      .limit(1) as MemberRecord[]
    const linkedUserId = assetMember?.userId ? String(assetMember.userId) : ''
    const matched = linkedUserId ? people.find((item) => item.userId === linkedUserId) : undefined
    if (!matched) {
      unmatched = true
      people = []
    } else {
      people = [matched]
    }
  }
  const [first] = await db
    .select({ date: transactions.date })
    .from(transactions)
    .where(and(eq(transactions.billId, String(billId)), eq(transactions.isDel, false)))
    .orderBy(asc(transactions.date))
    .limit(1)
  const inYears = Number(incomeYears) === 5 ? 5 : 3
  const outYears = Number(expenseYears) === 5 ? 5 : 3
  const skip = skipIdle === undefined || skipIdle === null || skipIdle === '' ? true : !['0', 'false', '否'].includes(String(skipIdle))
  const incomeMonths = windowMonths(inYears, first ? Number(first.date) : null)
  const expenseMonths = windowMonths(outYears, first ? Number(first.date) : null)
  const from = dayjs((incomeMonths[0] && expenseMonths[0] && incomeMonths[0] < expenseMonths[0] ? incomeMonths[0] : expenseMonths[0]) || dayjs().format('YYYY-MM') + '-01')
  const rows = people.length
    ? await db
      .select({
        type: transactions.type,
        money: transactions.money,
        belongUserId: transactions.belongUserId,
        date: transactions.date,
        reimbursement: transactions.reimbursement
      })
      .from(transactions)
      .where(and(
        eq(transactions.billId, String(billId)),
        eq(transactions.isDel, false),
        gte(transactions.date, from.startOf('month').valueOf())
      )) as TransactionRecord[]
    : []
  const flows = monthFlows(rows, people, !scope)
  const incomeAvg = people.length ? averageOf(people, incomeMonths, flows, 'income', skip) : { value: 0, idle: [] }
  const expenseAvg = people.length ? averageOf(people, expenseMonths, flows, 'expense', false) : { value: 0, idle: [] }
  const idleMonths = people.length ? averageOf(people, incomeMonths, flows, 'income', false).idle : []
  const { net, assets, rates, error } = await currentNet(String(billId), scope)
  if (error) return [error, null]
  const startMonth = plan?.startMonth ? String(plan.startMonth) : ''
  const targetMonth = plan?.targetMonth ? String(plan.targetMonth) : ''
  const series = startMonth ? await netSeries(assets, rates, startMonth, targetMonth || null) : []
  return [null, {
    plan: plan
      ? { amount: Number(plan.amount), startMonth, targetMonth: targetMonth || null }
      : null,
    monthlyIncome: unmatched || !rows.length ? 0 : incomeAvg.value,
    monthlyExpense: unmatched || !rows.length ? 0 : expenseAvg.value,
    idleMonths,
    skipIdle: skip,
    unmatched,
    message: unmatched ? '该成员没有对应的记账账号' : (!rows.length ? '还没有可统计的记账' : ''),
    netWorth: net,
    series
  }]
}

const saveRetirePlan = async ({ billId, memberId, amount, startMonth, targetMonth }: SaveRetirePlanInput): Promise<[string | null, null] | [null, RetirePlanResult]> => {
  if (!billId) return ['账本id不能为空', null]
  const target = Number(amount)
  if (!Number.isFinite(target) || target <= 0) return ['目标金额必须大于0', null]
  if (!startMonth || !dayjs(`${startMonth}-01`).isValid()) return ['开始月份不能为空', null]
  if (dayjs(`${startMonth}-01`).startOf('month').isAfter(dayjs().startOf('month'))) return ['开始月份不能晚于本月', null]
  if (targetMonth) {
    if (!dayjs(`${targetMonth}-01`).isValid()) return ['目标月份不正确', null]
    if (!dayjs(`${targetMonth}-01`).startOf('month').isAfter(dayjs().startOf('month'))) return ['目标月份必须晚于本月', null]
  }
  const scope = memberId ? String(memberId) : null
  if (scope) {
    const [assetMember] = await db
      .select()
      .from(members)
      .where(and(eq(members.id, scope), eq(members.billId, String(billId)), eq(members.isDel, false)))
      .limit(1) as MemberRecord[]
    if (!assetMember) return ['成员不存在', null]
  }
  const current = await readPlan(String(billId), scope)
  const targetText = targetMonth ? String(targetMonth) : null
  if (current) {
    await db
      .update(assetRetirePlans)
      .set({
        amount: target,
        startMonth: String(startMonth),
        targetMonth: targetText === null ? sql`null` : targetText
      })
      .where(eq(assetRetirePlans.id, String(current.id)))
  } else {
    await db.insert(assetRetirePlans).values({
      id: randomUUID(),
      billId: String(billId),
      memberId: scope,
      amount: target,
      startMonth: String(startMonth),
      targetMonth: targetText
    })
  }
  return getRetirePlan({ billId, memberId: scope || '' })
}

export { getRetirePlan, saveRetirePlan }
