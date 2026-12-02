import { and, count, desc, eq, inArray, like, or } from 'drizzle-orm'
import { aiCallAudits, bills, db, users } from '../../database/index'
import type { AiAuditListInput, AiAuditListItem, AiAuditListResult } from './types'

const pageParams = (page?: number, pageSize?: number) => {
  const p = Math.max(1, Number(page) || 1)
  const size = Math.min(100, Math.max(1, Number(pageSize) || 20))
  return { page: p, pageSize: size, offset: (p - 1) * size }
}

/** AI 审计列表 */
const listAiAudits = async (opts: AiAuditListInput): Promise<AiAuditListResult> => {
  const { page, pageSize, offset } = pageParams(opts.page, opts.pageSize)
  const filters = []
  if (opts.outcome === 'success' || opts.outcome === 'error') {
    filters.push(eq(aiCallAudits.outcome, opts.outcome))
  }

  if (opts.keyword && opts.keyword.trim()) {
    const kw = `%${opts.keyword.trim()}%`
    const matchedUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(or(like(users.username, kw), like(users.nickName, kw)))
    const userIds = matchedUsers.map((user) => user.id)
    if (!userIds.length) {
      return { list: [], total: 0, page, pageSize }
    }
    filters.push(inArray(aiCallAudits.userId, userIds))
  }

  const where = and(...filters)
  const [counted] = await db.select({ total: count() }).from(aiCallAudits).where(where)
  const rows = await db
    .select()
    .from(aiCallAudits)
    .where(where)
    .orderBy(desc(aiCallAudits.createdAt))
    .limit(pageSize)
    .offset(offset)

  const uids = [...new Set(rows.map((row) => String(row.userId)))]
  const bids = [...new Set(rows.map((row) => String(row.billId)))]
  const [userRows, billRows] = await Promise.all([
    uids.length
      ? db
          .select({ id: users.id, username: users.username, nickName: users.nickName })
          .from(users)
          .where(inArray(users.id, uids))
      : Promise.resolve([]),
    bids.length
      ? db.select({ id: bills.id, name: bills.name }).from(bills).where(inArray(bills.id, bids))
      : Promise.resolve([])
  ])
  const userMap = new Map(userRows.map((user) => [user.id, user]))
  const billMap = new Map(billRows.map((bill) => [bill.id, bill]))

  const list: AiAuditListItem[] = rows.map((plain) => {
    const user = userMap.get(String(plain.userId))
    const bill = billMap.get(String(plain.billId))
    return {
      id: plain.id,
      createdAt: plain.createdAt,
      userId: plain.userId,
      userName: user?.nickName || user?.username || '',
      billId: plain.billId,
      billName: bill?.name || '',
      capability: plain.capability,
      outcome: plain.outcome,
      errorCategory: plain.errorCategory,
      durationMs: plain.durationMs,
      promptTokens: plain.promptTokens,
      completionTokens: plain.completionTokens,
      totalTokens: plain.totalTokens,
      dailyCount: plain.dailyCount,
      upstreamRequested: plain.upstreamRequested
    }
  })

  return { list, total: Number(counted?.total) || 0, page, pageSize }
}

export { listAiAudits }
