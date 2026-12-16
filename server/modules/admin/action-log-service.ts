import { and, count, desc, eq, gte, inArray, lte } from 'drizzle-orm'
import { actionLogs, db, users } from '../../database/index'
import { resolveTimeBounds } from './time-window'
import type { ActionLogListInput, ActionLogListItem, ActionLogListResult, BillMemberEvent } from './types'

const pageParams = (page?: number, pageSize?: number) => {
  const p = Math.max(1, Number(page) || 1)
  const size = Math.min(100, Math.max(1, Number(pageSize) || 20))
  return { page: p, pageSize: size, offset: (p - 1) * size }
}

const displayName = (user?: { nickName?: string | null; username?: string | null } | null) =>
  user?.nickName || user?.username || ''

const toItem = (
  row: typeof actionLogs.$inferSelect,
  userMap: Map<string, { nickName: string; username: string }>
): ActionLogListItem => ({
  id: row.id,
  createdAt: row.createdAt,
  scope: row.scope,
  action: row.action,
  actorUserId: row.actorUserId,
  actorName: displayName(userMap.get(row.actorUserId)),
  billId: row.billId,
  targetUserId: row.targetUserId,
  targetUserName: row.targetUserId ? displayName(userMap.get(row.targetUserId)) : '',
  targetKind: row.targetKind,
  targetId: row.targetId,
  summary: row.summary
})

const loadUserMap = async (ids: string[]) => {
  const unique = [...new Set(ids.filter(Boolean))]
  if (!unique.length) return new Map<string, { nickName: string; username: string }>()
  const rows = await db
    .select({ id: users.id, username: users.username, nickName: users.nickName })
    .from(users)
    .where(inArray(users.id, unique))
  return new Map(rows.map((user) => [user.id, user]))
}

/** 操作记录列表。scope 缺省 admin；缺省不限时间 */
const listActionLogs = async (opts: ActionLogListInput): Promise<ActionLogListResult> => {
  const { page, pageSize, offset } = pageParams(opts.page, opts.pageSize)
  const scope = opts.scope === 'bill' ? 'bill' : 'admin'
  const bounds = resolveTimeBounds({
    beginDate: opts.beginDate,
    endDate: opts.endDate,
    range: opts.range
  })
  const filters = [eq(actionLogs.scope, scope)]
  if (opts.action) filters.push(eq(actionLogs.action, opts.action))
  if (opts.billId) filters.push(eq(actionLogs.billId, opts.billId))
  if (bounds.startMs != null) filters.push(gte(actionLogs.createdAt, bounds.startMs))
  if (bounds.endMs != null) filters.push(lte(actionLogs.createdAt, bounds.endMs))

  const where = and(...filters)
  const [counted] = await db.select({ total: count() }).from(actionLogs).where(where)
  const rows = await db
    .select()
    .from(actionLogs)
    .where(where)
    .orderBy(desc(actionLogs.createdAt))
    .limit(pageSize)
    .offset(offset)

  const userMap = await loadUserMap([
    ...rows.map((row) => row.actorUserId),
    ...rows.map((row) => row.targetUserId || '')
  ])
  return {
    list: rows.map((row) => toItem(row, userMap)),
    total: Number(counted?.total) || 0,
    page,
    pageSize
  }
}

/** 某账本全部成员变更，倒序，不设条数上限。只返回动作与时间。 */
const listBillMemberEvents = async (billId: string): Promise<BillMemberEvent[]> => {
  return db
    .select({
      id: actionLogs.id,
      createdAt: actionLogs.createdAt,
      action: actionLogs.action
    })
    .from(actionLogs)
    .where(and(eq(actionLogs.scope, 'bill'), eq(actionLogs.billId, billId)))
    .orderBy(desc(actionLogs.createdAt))
}

export { listActionLogs, listBillMemberEvents }
