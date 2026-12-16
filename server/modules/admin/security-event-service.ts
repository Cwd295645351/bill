import { and, count, desc, eq, gte, inArray, like, lte, or } from 'drizzle-orm'
import { db, securityEvents, users } from '../../database/index'
import { resolveTimeBounds } from './time-window'
import type { SecurityEventListInput, SecurityEventListItem, SecurityEventListResult } from './types'

const pageParams = (page?: number, pageSize?: number) => {
  const p = Math.max(1, Number(page) || 1)
  const size = Math.min(100, Math.max(1, Number(pageSize) || 20))
  return { page: p, pageSize: size, offset: (p - 1) * size }
}

const displayName = (user?: { nickName?: string | null; username?: string | null } | null) =>
  user?.nickName || user?.username || ''

/** 只有撞库和拒绝类事件才把来源地址返回给管理列表 */
const SOURCE_VISIBLE_ACTIONS = new Set([
  'password_mismatch',
  'login_paused',
  'login_paused_reject',
  'source_rate_limited',
  'wechat_bind_error'
])

const visibleSource = (action: string, source: string) => (SOURCE_VISIBLE_ACTIONS.has(action) ? source : null)

/** 安全事件列表。缺省东八区今日；range 优先于 beginDate/endDate */
const listSecurityEvents = async (opts: SecurityEventListInput): Promise<SecurityEventListResult> => {
  const { page, pageSize, offset } = pageParams(opts.page, opts.pageSize)
  const bounds = resolveTimeBounds({
    beginDate: opts.beginDate,
    endDate: opts.endDate,
    range: opts.range,
    defaultToday: true
  })
  const filters = []
  if (bounds.startMs != null) filters.push(gte(securityEvents.createdAt, bounds.startMs))
  if (bounds.endMs != null) filters.push(lte(securityEvents.createdAt, bounds.endMs))
  if (opts.action) filters.push(eq(securityEvents.action, opts.action))
  if (opts.outcome === 'success' || opts.outcome === 'error') {
    filters.push(eq(securityEvents.outcome, opts.outcome))
  }
  if (opts.userId) filters.push(eq(securityEvents.userId, opts.userId))

  if (opts.keyword && opts.keyword.trim()) {
    const kw = `%${opts.keyword.trim()}%`
    const matchedUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(or(like(users.username, kw), like(users.nickName, kw)))
    const userIds = matchedUsers.map((user) => user.id)
    const nameMatch = like(securityEvents.loginName, kw)
    if (userIds.length) filters.push(or(nameMatch, inArray(securityEvents.userId, userIds)))
    else filters.push(nameMatch)
  }

  const where = and(...filters)
  const [counted] = await db.select({ total: count() }).from(securityEvents).where(where)
  const rows = await db
    .select()
    .from(securityEvents)
    .where(where)
    .orderBy(desc(securityEvents.createdAt))
    .limit(pageSize)
    .offset(offset)

  const uids = [...new Set(rows.map((row) => row.userId).filter((id): id is string => Boolean(id)))]
  const userRows = uids.length
    ? await db
        .select({ id: users.id, username: users.username, nickName: users.nickName })
        .from(users)
        .where(inArray(users.id, uids))
    : []
  const userMap = new Map(userRows.map((user) => [user.id, user]))

  const list: SecurityEventListItem[] = rows.map((row) => {
    const user = row.userId ? userMap.get(row.userId) : undefined
    return {
      id: row.id,
      createdAt: row.createdAt,
      action: row.action,
      outcome: row.outcome,
      loginName: row.loginName,
      userId: row.userId,
      userName: displayName(user),
      channel: row.channel,
      source: visibleSource(row.action, row.source),
      detail: row.detail
    }
  })

  return { list, total: Number(counted?.total) || 0, page, pageSize }
}

export { listSecurityEvents }
