import { and, count, desc, eq, inArray, like, or } from 'drizzle-orm'
import { aiCallAudits, billUsers, bills, db, userWechats, users } from '../../database/index'
import type { UserDetailRecentAi, UserDetailResult, UserListInput, UserListItem, UserListResult } from './types'

const pageParams = (page?: number, pageSize?: number) => {
  const p = Math.max(1, Number(page) || 1)
  const size = Math.min(100, Math.max(1, Number(pageSize) || 20))
  return { page: p, pageSize: size, offset: (p - 1) * size }
}

const userColumns = {
  id: users.id,
  username: users.username,
  nickName: users.nickName,
  incomes: users.incomes,
  expenses: users.expenses,
  isDel: users.isDel,
  createdAt: users.createdAt
}

/** 用户列表 */
const listUsers = async (opts: UserListInput): Promise<UserListResult> => {
  const { page, pageSize, offset } = pageParams(opts.page, opts.pageSize)
  const filters = []
  if (!opts.includeDeleted) filters.push(eq(users.isDel, false))
  if (opts.keyword && opts.keyword.trim()) {
    const kw = `%${opts.keyword.trim()}%`
    filters.push(or(like(users.username, kw), like(users.nickName, kw)))
  }
  const where = and(...filters)

  const [counted] = await db.select({ total: count() }).from(users).where(where)
  const rows = await db
    .select(userColumns)
    .from(users)
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(pageSize)
    .offset(offset)

  const ids = rows.map((row) => String(row.id))
  const [wechatRows, memberships] = ids.length
    ? await Promise.all([
        db.select({ userId: userWechats.userId }).from(userWechats).where(inArray(userWechats.userId, ids)),
        db.select({ userId: billUsers.userId }).from(billUsers).where(inArray(billUsers.userId, ids))
      ])
    : [[], []]
  const wechatSet = new Set(wechatRows.map((row) => row.userId))
  const billCountMap = new Map<string, number>()
  for (const row of memberships) {
    billCountMap.set(row.userId, (billCountMap.get(row.userId) || 0) + 1)
  }

  const list: UserListItem[] = rows.map((plain) => ({
    id: plain.id,
    username: plain.username,
    nickName: plain.nickName,
    wechatBound: wechatSet.has(String(plain.id)),
    createdAt: plain.createdAt,
    billCount: billCountMap.get(String(plain.id)) || 0,
    incomes: Number(plain.incomes) || 0,
    expenses: Number(plain.expenses) || 0,
    isDel: !!plain.isDel
  }))

  return { list, total: Number(counted?.total) || 0, page, pageSize }
}

/** 用户详情 */
const getUserDetail = async (id: string): Promise<UserDetailResult | null> => {
  const [user] = await db.select(userColumns).from(users).where(eq(users.id, id)).limit(1)
  if (!user) return null
  const [wechat, memberships, recentAi] = await Promise.all([
    db.select({ id: userWechats.id }).from(userWechats).where(eq(userWechats.userId, id)).limit(1),
    db.select({ billId: billUsers.billId }).from(billUsers).where(eq(billUsers.userId, id)),
    db
      .select()
      .from(aiCallAudits)
      .where(eq(aiCallAudits.userId, id))
      .orderBy(desc(aiCallAudits.createdAt))
      .limit(20)
  ])
  const billIds = memberships.map((item) => item.billId)
  const billRows = billIds.length
    ? await db
        .select({ id: bills.id, name: bills.name, creator: bills.creator })
        .from(bills)
        .where(inArray(bills.id, billIds))
    : []

  return {
    id: user.id,
    username: user.username,
    nickName: user.nickName,
    wechatBound: wechat.length > 0,
    createdAt: user.createdAt,
    billCount: billRows.length,
    incomes: Number(user.incomes) || 0,
    expenses: Number(user.expenses) || 0,
    isDel: !!user.isDel,
    bills: billRows.map((bill) => ({
      id: bill.id,
      name: bill.name,
      isCreator: String(bill.creator) === String(id)
    })),
    recentAi: recentAi.map((item): UserDetailRecentAi => ({
      id: item.id,
      createdAt: item.createdAt,
      billId: item.billId,
      capability: item.capability,
      outcome: item.outcome,
      errorCategory: item.errorCategory,
      durationMs: item.durationMs,
      promptTokens: item.promptTokens,
      completionTokens: item.completionTokens,
      totalTokens: item.totalTokens,
      dailyCount: item.dailyCount,
      upstreamRequested: item.upstreamRequested
    }))
  }
}

export { listUsers, getUserDetail }
