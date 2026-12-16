import { and, count, desc, eq, inArray, like } from 'drizzle-orm'
import { billUsers, bills, db, transactions, users } from '../../database/index'
import { listBillMemberEvents } from './action-log-service'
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

/** 账本列表。只返回笔数和人数，不返回金额。 */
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
            cnt: count()
          })
          .from(transactions)
          .where(and(inArray(transactions.billId, billIds), eq(transactions.isDel, false)))
          .groupBy(transactions.billId)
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
  const txCountMap = new Map(txRows.map((row) => [String(row.billId || ''), Number(row.cnt) || 0]))
  const creatorMap = new Map(creators.map((creator) => [creator.id, creator]))

  const list: BillListItem[] = rows.map((plain) => {
    const creator = creatorMap.get(String(plain.creator))
    return {
      id: plain.id,
      name: plain.name,
      creatorId: plain.creator,
      creatorName: creator?.nickName || creator?.username || '',
      memberCount: memberCountMap.get(String(plain.id)) || 0,
      transactionCount: txCountMap.get(String(plain.id)) || 0,
      createdAt: plain.createdAt,
      isDel: !!plain.isDel
    }
  })

  return { list, total: Number(counted?.total) || 0, page, pageSize }
}

/** 账本详情。不返回成员名单和金额。 */
const getBillDetail = async (id: string): Promise<BillDetailResult | null> => {
  const [bill] = await db.select(billColumns).from(bills).where(eq(bills.id, id)).limit(1)
  if (!bill) return null
  const [memberCounted, creatorRows, txCounted, memberEvents] = await Promise.all([
    db.select({ total: count() }).from(billUsers).where(eq(billUsers.billId, id)),
    db
      .select({ id: users.id, username: users.username, nickName: users.nickName })
      .from(users)
      .where(eq(users.id, String(bill.creator)))
      .limit(1),
    db
      .select({ total: count() })
      .from(transactions)
      .where(and(eq(transactions.billId, id), eq(transactions.isDel, false))),
    listBillMemberEvents(id)
  ])

  const creator = creatorRows[0]

  return {
    id: bill.id,
    name: bill.name,
    creatorId: bill.creator,
    creatorName: creator?.nickName || creator?.username || '',
    memberCount: Number(memberCounted[0]?.total) || 0,
    transactionCount: Number(txCounted[0]?.total) || 0,
    createdAt: bill.createdAt,
    isDel: !!bill.isDel,
    memberEvents
  }
}

export { listBills, getBillDetail }
