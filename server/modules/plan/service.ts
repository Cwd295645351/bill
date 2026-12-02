import { randomUUID } from 'crypto'
import { and, eq } from 'drizzle-orm'
import { billPlanBuys, bills, db, type DbTransaction } from '../../database/index'
import { readBillRole } from '../access'
import type { AddPlanInput, DeletePlanInput, EditPlanInput, PlanListInput, PlanListResult } from './types'

/** 优先级按整数写入，与原先整型列一致 */
const toPriority = (priority: string) => Number.parseInt(priority, 10)

/** 只读取本账本的计划。账本不存在时返回 null */
export async function loadPlanBuy(billId: string | null | undefined, transaction?: DbTransaction | null) {
  if (!billId) return null
  const runner = transaction ?? db
  const billRows = await runner.select({ id: bills.id }).from(bills).where(eq(bills.id, billId)).limit(1)
  if (!billRows[0]) return null
  const rows = await runner.select().from(billPlanBuys).where(eq(billPlanBuys.billId, billId))
  return {
    details: rows.map((item) => ({
      id: item.id,
      title: item.title,
      context: item.context,
      priority: item.priority,
      isBuy: item.isBuy,
      isDel: item.isDel
    }))
  }
}

/** 查询账本计划。先确认成员，再读取未删除且未购买的计划 */
export const getList = async ({ userId, billId }: PlanListInput): Promise<[string, null] | [null, PlanListResult]> => {
  const role = await readBillRole(userId, billId)
  if (role.kind === 'invalid' || role.kind === 'not_found') return ['未找到账本', null]
  if (role.kind !== 'member') return ['该用户并未加入此账本', null]
  const rows = await db
    .select()
    .from(billPlanBuys)
    .where(and(eq(billPlanBuys.billId, billId), eq(billPlanBuys.isDel, false), eq(billPlanBuys.isBuy, false)))
  const details = rows.map((item) => ({
    id: item.id,
    title: item.title,
    context: item.context,
    priority: item.priority,
    isBuy: false as const,
    isDel: false as const
  }))
  return [null, { count: details.length, details }]
}

/** 新增账本计划 */
export const add = async ({ billId, userId, context, priority, title }: AddPlanInput) => {
  if ((await readBillRole(userId, billId)).kind !== 'member') return ['该用户并未加入此账本', null]
  try {
    await db.insert(billPlanBuys).values({
      id: randomUUID(),
      billId,
      title,
      context,
      priority: toPriority(priority),
      isBuy: false,
      isDel: false
    })
    return [null, true]
  } catch (e: unknown) {
    console.error(e)
    return ['新增失败', null]
  }
}

/** 编辑账本计划。内容未变化时 MySQL 的影响行数是 0，再确认这条计划还在 */
export const edit = async ({ billId, id, userId, context, priority, title }: EditPlanInput) => {
  if ((await readBillRole(userId, billId)).kind !== 'member') return ['该用户并未加入此账本', null]
  try {
    const [header] = await db
      .update(billPlanBuys)
      .set({ title, context, priority: toPriority(priority) })
      .where(and(eq(billPlanBuys.id, id), eq(billPlanBuys.billId, billId), eq(billPlanBuys.isDel, false)))
    if (!header.affectedRows) {
      const exists = await db
        .select({ id: billPlanBuys.id })
        .from(billPlanBuys)
        .where(and(eq(billPlanBuys.id, id), eq(billPlanBuys.billId, billId), eq(billPlanBuys.isDel, false)))
        .limit(1)
      if (!exists[0]) return ['不存在该计划', null]
    }
    return [null, true]
  } catch (e: unknown) {
    console.error(e)
    return ['编辑失败', null]
  }
}

/** 删除账本计划。只把这一行标成已删除 */
const removePlan = async ({ id, billId, userId }: DeletePlanInput) => {
  if ((await readBillRole(userId, billId)).kind !== 'member') return ['该用户并未加入此账本', null]
  try {
    const [header] = await db
      .update(billPlanBuys)
      .set({ isDel: true })
      .where(and(eq(billPlanBuys.id, id), eq(billPlanBuys.billId, billId), eq(billPlanBuys.isDel, false)))
    if (!header.affectedRows) return ['不存在该计划', null]
    return [null, true]
  } catch (e: unknown) {
    console.error(e)
    return ['删除失败', null]
  }
}

export { removePlan as delete }
