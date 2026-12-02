import { eq } from 'drizzle-orm'
import { billBudgetDetails, billBudgets, db, transactions, users } from './index'
import { yearFromTimestamp } from '../utils/dateUtil'
import { countsAsExpense } from '../modules/budget/spend'

const round2 = (value: number) => Number(value.toFixed(2))

const add = (bag: Map<string, number>, key: string, money: number) => {
  bag.set(key, (bag.get(key) || 0) + money)
}

/**
 * 每次启动按未删除流水重算累计收入、累计支出和预算已用。
 * 不改预算总额，不增删预算行。口径与「是否计入支出」一致。
 */
export async function rebuildLedgerTotals() {
  const rows = await db
    .select({
      userId: transactions.userId,
      billId: transactions.billId,
      type: transactions.type,
      money: transactions.money,
      date: transactions.date,
      costTypeId: transactions.costTypeId,
      reimbursement: transactions.reimbursement
    })
    .from(transactions)
    .where(eq(transactions.isDel, false))

  const expenses = new Map<string, number>()
  const incomes = new Map<string, number>()
  const yearCost = new Map<string, number>()
  const typeCost = new Map<string, number>()
  for (const row of rows) {
    const money = Number(row.money)
    if (!Number.isFinite(money)) continue
    const userId = String(row.userId || '')
    if (Number(row.type) === 2) {
      if (userId) add(incomes, userId, money)
      continue
    }
    if (!countsAsExpense(row.type, row.reimbursement)) continue
    if (userId) add(expenses, userId, money)
    const billId = String(row.billId || '')
    const year = yearFromTimestamp(row.date)
    if (!billId || !Number.isFinite(year)) continue
    const yearKey = `${billId}:${year}`
    add(yearCost, yearKey, money)
    const costTypeId = String(row.costTypeId || '')
    if (costTypeId) add(typeCost, `${yearKey}:${costTypeId}`, money)
  }

  await db.transaction(async (tx) => {
    const userRows = await tx.select({ id: users.id }).from(users)
    for (const user of userRows) {
      await tx
        .update(users)
        .set({ expenses: round2(expenses.get(user.id) || 0), incomes: round2(incomes.get(user.id) || 0) })
        .where(eq(users.id, user.id))
    }
    const budgets = await tx.select().from(billBudgets)
    for (const budget of budgets) {
      const yearKey = `${budget.billId}:${Number(budget.date)}`
      await tx
        .update(billBudgets)
        .set({ currCost: round2(yearCost.get(yearKey) || 0) })
        .where(eq(billBudgets.id, budget.id))
      const details = await tx
        .select()
        .from(billBudgetDetails)
        .where(eq(billBudgetDetails.budgetId, budget.id))
      for (const detail of details) {
        const cost = typeCost.get(`${yearKey}:${String(detail.costTypeId || '')}`) || 0
        await tx.update(billBudgetDetails).set({ cost: round2(cost) }).where(eq(billBudgetDetails.id, detail.id))
      }
    }
  })
}
