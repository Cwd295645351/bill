import { randomUUID } from 'crypto'
import { and, eq, gte, inArray, lte, sql } from 'drizzle-orm'
import { billBudgetDetails, billBudgets, db, transactions, type DbTransaction } from '../../database/index'
import { loadCatalogNameEnMap, loadTypeLists, resolveCatalogNameEn, type CatalogNameEntry } from '../catalog'
import { lockBill, readBillRole } from '../access'
import { unreimbursedExpenseFilter } from './spend'
import dayjs from 'dayjs'
import type { AddBudgetInput, BudgetListInput, BudgetListResult, DeleteBudgetInput, EditBudgetInput } from './types'

const round2 = (value: number) => Number(value.toFixed(2))

/** 沿错误和 cause 查找 PostgreSQL 唯一约束冲突 23505 */
const isDuplicateKey = (err: unknown): boolean => {
  const seen = new Set<unknown>()
  let current: unknown = err
  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current)
    const row = current as { code?: unknown; cause?: unknown }
    if (row.code === '23505') return true
    current = row.cause
  }
  return false
}

/** 事务内外共用查询入口 */
const clientOf = (tx?: DbTransaction | null) => (tx ?? db) as typeof db

/** 把年度行和明细拼成对外返回的结构 */
const toYearRow = (
  budget: { id: string; date: number; totalBudget: number; currCost: number },
  details: Array<{ id: string; costTypeId: string; costTypeName: string; budget: number; cost: number }>,
  costNameEnMap?: Map<string, CatalogNameEntry>
): BudgetListResult => ({
  id: budget.id,
  date: budget.date,
  totalBudget: Number(budget.totalBudget),
  currCost: Number(budget.currCost),
  details: details.map((item) => ({
    id: item.id,
    costTypeId: item.costTypeId,
    costTypeName: item.costTypeName,
    costTypeNameEn: costNameEnMap ? resolveCatalogNameEn(costNameEnMap, item.costTypeId, item.costTypeName) : null,
    budget: Number(item.budget),
    cost: Number(item.cost)
  }))
})

/** 只读取本账本的预算。账本不存在时返回空数组，是否存在由调用方另查 */
export async function loadBudgets(billId: string | null | undefined, tx?: DbTransaction | null): Promise<BudgetListResult[]> {
  const client = clientOf(tx)
  const budgets = await client.select().from(billBudgets).where(eq(billBudgets.billId, billId || ''))
  const budgetIds = budgets.map((item) => item.id)
  const [budgetDetails, nameEnMap] = await Promise.all([
    budgetIds.length
      ? client.select().from(billBudgetDetails).where(inArray(billBudgetDetails.budgetId, budgetIds))
      : Promise.resolve([]),
    loadCatalogNameEnMap(billId, tx)
  ])
  return budgets.map((budget) => {
    const details = budgetDetails.filter((item) => item.budgetId === budget.id)
    return toYearRow(budget, details, nameEnMap.cost)
  })
}

/** 读取某一账本某一年的预算行与明细 */
export const loadYearBudget = async (
  billId: string | null | undefined,
  year: number,
  tx?: DbTransaction | null
): Promise<BudgetListResult | null> => {
  const client = clientOf(tx)
  const [budget] = await client
    .select()
    .from(billBudgets)
    .where(and(eq(billBudgets.billId, billId || ''), eq(billBudgets.date, year)))
    .limit(1)
  if (!budget) return null
  const [details, nameEnMap] = await Promise.all([
    client.select().from(billBudgetDetails).where(eq(billBudgetDetails.budgetId, budget.id)),
    loadCatalogNameEnMap(billId, tx)
  ])
  return toYearRow(budget, details, nameEnMap.cost)
}

/** 统计某年未报销支出。传入支出类型时只统计该分类 */
export const sumCountedExpense = async (
  billId: string | null | undefined,
  year: number,
  costTypeId: unknown,
  tx: DbTransaction
) => {
  const begin = dayjs(`${year}-01-01`).startOf('day').valueOf()
  const end = dayjs(`${year}-12-31`).endOf('day').valueOf()
  const rows = await tx
    .select({ money: transactions.money })
    .from(transactions)
    .where(
      and(
        eq(transactions.billId, billId || ''),
        eq(transactions.isDel, false),
        gte(transactions.date, begin),
        lte(transactions.date, end),
        unreimbursedExpenseFilter,
        costTypeId != null && costTypeId !== '' ? eq(transactions.costTypeId, String(costTypeId)) : undefined
      )
    )
  return round2(rows.reduce((sum, row) => sum + (Number(row.money) || 0), 0))
}

/** 给已有年度行的已用金额做增量。没有该年则返回 false */
const bumpExistingYearCost = async (billId: string, year: number, delta: number, tx: DbTransaction) => {
  const [yearRow] = await tx
    .select({ id: billBudgets.id })
    .from(billBudgets)
    .where(and(eq(billBudgets.billId, billId), eq(billBudgets.date, year)))
    .limit(1)
  if (!yearRow) return false
  await tx
    .update(billBudgets)
    .set({ currCost: sql`${billBudgets.currCost} + ${delta}` })
    .where(eq(billBudgets.id, yearRow.id))
  return true
}

/** 给已有分类明细的已用金额做增量。没有明细则跳过 */
const bumpExistingDetailCost = async (
  billId: string,
  year: number,
  costTypeId: unknown,
  delta: number,
  tx: DbTransaction
) => {
  if (costTypeId == null || costTypeId === '') return
  const [yearRow] = await tx
    .select({ id: billBudgets.id })
    .from(billBudgets)
    .where(and(eq(billBudgets.billId, billId), eq(billBudgets.date, year)))
    .limit(1)
  if (!yearRow) return
  await tx
    .update(billBudgetDetails)
    .set({ cost: sql`${billBudgetDetails.cost} + ${delta}` })
    .where(and(eq(billBudgetDetails.budgetId, yearRow.id), eq(billBudgetDetails.costTypeId, String(costTypeId))))
}

/**
 * 在已锁账本的事务内，按带符号差额更新年度和分类已用。
 * 流水必须先落库；新建年度行时用该年全量未报销支出填初值。
 * 调用方传入的事务与记一笔是同一次，这里不再另开事务。
 */
export async function applyBudgetDelta(
  billId: string | null | undefined,
  year: number,
  costTypeId: unknown,
  delta: number,
  tx: DbTransaction
) {
  if (!billId || !Number.isFinite(year) || !Number.isInteger(year) || year < 1971 || year > 9999) return
  const amount = round2(delta)
  if (!amount) return

  const updated = await bumpExistingYearCost(billId, year, amount, tx)
  if (updated) {
    await bumpExistingDetailCost(billId, year, costTypeId, amount, tx)
    return
  }
  if (amount < 0) return

  const yearSpent = await sumCountedExpense(billId, year, null, tx)
  try {
    await tx.insert(billBudgets).values({
      id: randomUUID(),
      billId,
      date: year,
      totalBudget: 0,
      currCost: yearSpent
    })
  } catch (err: unknown) {
    // 同年预算已存在。只累加已有行，不合并、不删除预算行
    if (!isDuplicateKey(err)) throw err
    await bumpExistingYearCost(billId, year, amount, tx)
    await bumpExistingDetailCost(billId, year, costTypeId, amount, tx)
  }
}

/**
 * 批量写入后按年份和「年份 + 分类」分别增量。
 * 同年多分类时，年度已用只加一次年份汇总。
 */
export async function applyBudgetBatchDeltas(
  billId: string | null | undefined,
  yearDeltas: Map<number, number>,
  typeDeltas: Map<string, number>,
  tx: DbTransaction
) {
  if (!billId) return
  for (const [year, delta] of yearDeltas) {
    await applyBudgetDelta(billId, year, null, delta, tx)
  }
  for (const [key, delta] of typeDeltas) {
    const sep = key.indexOf(':')
    if (sep < 0) continue
    const year = Number(key.slice(0, sep))
    const costTypeId = key.slice(sep + 1)
    if (!costTypeId || !Number.isFinite(year)) continue
    await bumpExistingDetailCost(billId, year, costTypeId, round2(delta), tx)
  }
}

// 查询预算列表。先确认成员，再读取该年预算
export const getList = async (data: BudgetListInput): Promise<[string, null] | [null, BudgetListResult]> => {
  const year = Number(data.date)
  const role = await readBillRole(data.userId, data.billId)
  if (role.kind === 'invalid' || role.kind === 'not_found') return ['未找到账本', null]
  if (role.kind !== 'member') return ['该用户并未加入此账本', null]
  const res = (await loadYearBudget(data.billId, year)) || { totalBudget: 0, currCost: 0, details: [] }
  return [null, res]
}

// 新增预算
export const addBudget = async (data: AddBudgetInput) => {
  const year = Number(data.date)
  if (!Number.isInteger(year) || year < 1971 || year > 9999) return ['预算年份不正确', null]
  const money = round2(Number(data.money))
  if (!Number.isFinite(money) || money <= 0) return ['金额不正确', null]
  if ((await readBillRole(data.userId, data.billId)).kind !== 'member') return ['该用户并未加入此账本', null]
  const types = await loadTypeLists(data.billId)
  const costType = types.costTypes.find((item: { id?: string; name?: string }) => item.id === data.costTypeId)
  if (!costType) return ['支出类型不存在', null]

  try {
    return await db.transaction(async (tx) => {
      const locked = await lockBill(data.billId, tx)
      if (!locked) return ['未找到账本', null] as [string, null]
      const [yearRow] = await tx
        .select({ id: billBudgets.id })
        .from(billBudgets)
        .where(and(eq(billBudgets.billId, data.billId), eq(billBudgets.date, year)))
        .limit(1)
      const spent = await sumCountedExpense(data.billId, year, data.costTypeId, tx)
      if (yearRow) {
        const [exists] = await tx
          .select({ id: billBudgetDetails.id })
          .from(billBudgetDetails)
          .where(and(eq(billBudgetDetails.budgetId, yearRow.id), eq(billBudgetDetails.costTypeId, data.costTypeId)))
          .limit(1)
        if (exists) return ['已存在相关预算', null] as [string, null]
        await tx
          .update(billBudgets)
          .set({ totalBudget: sql`${billBudgets.totalBudget} + ${money}` })
          .where(eq(billBudgets.id, yearRow.id))
        await tx.insert(billBudgetDetails).values({
          id: randomUUID(),
          budgetId: yearRow.id,
          costTypeId: data.costTypeId,
          costTypeName: costType.name || '',
          budget: money,
          cost: spent
        })
      } else {
        const yearSpent = await sumCountedExpense(data.billId, year, null, tx)
        const budgetId = randomUUID()
        await tx.insert(billBudgets).values({
          id: budgetId,
          billId: data.billId,
          date: year,
          totalBudget: money,
          currCost: yearSpent
        })
        await tx.insert(billBudgetDetails).values({
          id: randomUUID(),
          budgetId,
          costTypeId: data.costTypeId,
          costTypeName: costType.name || '',
          budget: money,
          cost: spent
        })
      }
      return [null, true] as [null, true]
    })
  } catch (e: unknown) {
    console.error(e)
    return ['新增失败', null]
  }
}

// 修改预算
export const editBudget = async (data: EditBudgetInput) => {
  const money = round2(Number(data.money))
  if (!Number.isFinite(money) || money <= 0) return ['金额不正确', null]
  if ((await readBillRole(data.userId, data.billId)).kind !== 'member') return ['该用户并未加入此账本', null]
  const year = Number(data.date)
  try {
    return await db.transaction(async (tx) => {
      const locked = await lockBill(data.billId, tx)
      if (!locked) return ['未找到账本', null] as [string, null]
      const [yearRow] = await tx
        .select({ id: billBudgets.id })
        .from(billBudgets)
        .where(and(eq(billBudgets.billId, data.billId), eq(billBudgets.date, year)))
        .limit(1)
      if (!yearRow) return ['不存在该年度预算', null] as [string, null]
      const [detail] = await tx
        .select({ id: billBudgetDetails.id, budget: billBudgetDetails.budget })
        .from(billBudgetDetails)
        .where(and(eq(billBudgetDetails.id, data.id), eq(billBudgetDetails.budgetId, yearRow.id)))
        .limit(1)
      if (!detail) return ['不存在相关预算', null] as [string, null]
      const delta = round2(money - Number(detail.budget || 0))
      await tx
        .update(billBudgets)
        .set({ totalBudget: sql`${billBudgets.totalBudget} + ${delta}` })
        .where(eq(billBudgets.id, yearRow.id))
      await tx.update(billBudgetDetails).set({ budget: money }).where(eq(billBudgetDetails.id, detail.id))
      return [null, true] as [null, true]
    })
  } catch (e: unknown) {
    console.error(e)
    return ['编辑失败', null]
  }
}

export const deleteBudget = async (data: DeleteBudgetInput) => {
  if ((await readBillRole(data.userId, data.billId)).kind !== 'member') return ['该用户并未加入此账本', null]
  const year = Number(data.date)
  try {
    return await db.transaction(async (tx) => {
      const locked = await lockBill(data.billId, tx)
      if (!locked) return ['未找到账本', null] as [string, null]
      const [yearRow] = await tx
        .select({ id: billBudgets.id })
        .from(billBudgets)
        .where(and(eq(billBudgets.billId, data.billId), eq(billBudgets.date, year)))
        .limit(1)
      if (!yearRow) return ['不存在该年度预算', null] as [string, null]
      const [detail] = await tx
        .select({ id: billBudgetDetails.id, budget: billBudgetDetails.budget })
        .from(billBudgetDetails)
        .where(and(eq(billBudgetDetails.id, data.id), eq(billBudgetDetails.budgetId, yearRow.id)))
        .limit(1)
      if (!detail) return ['不存在相关预算', null] as [string, null]
      const delta = round2(-Number(detail.budget || 0))
      await tx
        .update(billBudgets)
        .set({ totalBudget: sql`${billBudgets.totalBudget} + ${delta}` })
        .where(eq(billBudgets.id, yearRow.id))
      await tx.delete(billBudgetDetails).where(eq(billBudgetDetails.id, detail.id))
      return [null, true] as [null, true]
    })
  } catch (e: unknown) {
    console.error(e)
    return ['删除失败', null]
  }
}

