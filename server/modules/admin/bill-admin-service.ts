import { and, count, desc, eq, inArray, like, sql } from 'drizzle-orm'
import { billUsers, bills, db, transactions, users } from '../../database/index'
import type { BillDetailResult, BillListInput, BillListItem, BillListResult } from './types'

const pageParams = (page?: number, pageSize?: number) => {
  const p = Math.max(1, Number(page) || 1)
  const size = Math.min(100, Math.max(1, Number(pageSize) || 20))
  return { page: p, pageSize: size, offset: (p - 1) * size }
}

const billColumns = {
  id: bills.id,
  name: bills.name,
  creator: bills.creator,
  isDel: bills.isDel,
  createdAt: bills.createdAt
}

/** 按账本和收支方向汇总未删除流水 */
const summarizeTransactions = (
  rows: Array<{ billId?: string; type: number; cnt: unknown; sum: unknown }>
) => {
  const moneyMap = new Map<string, { transactionCount: number; expenseSum: number; incomeSum: number }>()
  for (const row of rows) {
    const key = row.billId || ''
    const cur = moneyMap.get(key) || { transactionCount: 0, expenseSum: 0, incomeSum: 0 }
    const cnt = Number(row.cnt) || 0
    const sum = Number(row.sum) || 0
    cur.transactionCount += cnt
    if (Number(row.type) === 1) cur.expenseSum += sum
    else cur.incomeSum += sum
    moneyMap.set(key, cur)
  }
  return moneyMap
}

/** 账本列表 */
const listBills = async (opts: BillListInput): Promise<BillListResult> => {
  const { page, pageSize, offset } = pageParams(opts.page, opts.pageSize)
  const filters = []
  if (!opts.includeDeleted) filters.push(eq(bills.isDel, false))
  if (opts.keyword && opts.keyword.trim()) {
    filters.push(like(bills.name, `%${opts.keyword.trim()}%`))
  }
  const where = and(...filters)

  const [counted] = await db.select({ total: count() }).from(bills).where(where)
  const rows = await db
    .select(billColumns)
    .from(bills)
    .where(where)
    .orderBy(desc(bills.createdAt))
    .limit(pageSize)
    .offset(offset)

  const billIds = rows.map((row) => String(row.id))
  const creatorIds = [...new Set(rows.map((row) => String(row.creator)))]

  const [memberRows, txRows, creators] = await Promise.all([
    billIds.length
      ? db.select({ billId: billUsers.billId }).from(billUsers).where(inArray(billUsers.billId, billIds))
      : Promise.resolve([]),
    billIds.length
      ? db
          .select({
            billId: transactions.billId,
            type: transactions.type,
            cnt: count(),
            sum: sql<string | number | null>`SUM(${transactions.money})`
          })
          .from(transactions)
          .where(and(inArray(transactions.billId, billIds), eq(transactions.isDel, false)))
          .groupBy(transactions.billId, transactions.type)
      : Promise.resolve([]),
    creatorIds.length
      ? db
          .select({ id: users.id, username: users.username, nickName: users.nickName })
          .from(users)
          .where(inArray(users.id, creatorIds))
      : Promise.resolve([])
  ])

  const memberCountMap = new Map<string, number>()
  for (const row of memberRows) {
    memberCountMap.set(row.billId, (memberCountMap.get(row.billId) || 0) + 1)
  }
  const moneyMap = summarizeTransactions(txRows)
  const creatorMap = new Map(creators.map((creator) => [creator.id, creator]))

  const list: BillListItem[] = rows.map((plain) => {
    const creator = creatorMap.get(String(plain.creator))
    const money = moneyMap.get(String(plain.id)) || { transactionCount: 0, expenseSum: 0, incomeSum: 0 }
    return {
      id: plain.id,
      name: plain.name,
      creatorId: plain.creator,
      creatorName: creator?.nickName || creator?.username || '',
      memberCount: memberCountMap.get(String(plain.id)) || 0,
      transactionCount: money.transactionCount,
      expenseSum: money.expenseSum,
      incomeSum: money.incomeSum,
      createdAt: plain.createdAt,
      isDel: !!plain.isDel
    }
  })

  return { list, total: Number(counted?.total) || 0, page, pageSize }
}

/** 账本详情 */
const getBillDetail = async (id: string): Promise<BillDetailResult | null> => {
  const [bill] = await db.select(billColumns).from(bills).where(eq(bills.id, id)).limit(1)
  if (!bill) return null
  const [members, creatorRows, txAgg] = await Promise.all([
    db
      .select({ userId: billUsers.userId, userName: billUsers.userName })
      .from(billUsers)
      .where(eq(billUsers.billId, id)),
    db
      .select({ id: users.id, username: users.username, nickName: users.nickName })
      .from(users)
      .where(eq(users.id, String(bill.creator)))
      .limit(1),
    db
      .select({
        type: transactions.type,
        cnt: count(),
        sum: sql<string | number | null>`SUM(${transactions.money})`
      })
      .from(transactions)
      .where(and(eq(transactions.billId, id), eq(transactions.isDel, false)))
      .groupBy(transactions.type)
  ])

  const moneyMap = summarizeTransactions(txAgg.map((row) => ({ ...row, billId: id })))
  const money = moneyMap.get(id) || { transactionCount: 0, expenseSum: 0, incomeSum: 0 }
  const creator = creatorRows[0]

  return {
    id: bill.id,
    name: bill.name,
    creatorId: bill.creator,
    creatorName: creator?.nickName || creator?.username || '',
    memberCount: members.length,
    transactionCount: money.transactionCount,
    expenseSum: money.expenseSum,
    incomeSum: money.incomeSum,
    createdAt: bill.createdAt,
    isDel: !!bill.isDel,
    members: members.map((member) => ({ userId: member.userId, userName: member.userName }))
  }
}

export { listBills, getBillDetail }
