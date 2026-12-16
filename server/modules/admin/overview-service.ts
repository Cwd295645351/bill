import { and, count, eq, gte, inArray, lte, sql } from 'drizzle-orm'
import { aiCallAudits, bills, db, securityEvents, transactions, userWechats, users } from '../../database/index'
import { activeStreamCount } from '../ai/active-streams'
import { shanghaiKeyFromTimestamp, shanghaiRange, shanghaiToday } from './time-window'

const emptyDayBuckets = (keys: string[]) => keys.map((date) => ({ date, count: 0 }))

const emptyAiBuckets = (keys: string[]) =>
  keys.map((date) => ({ date, total: 0, success: 0, totalTokens: 0 }))

/** 运营总览：存量 + 近 7/30 日趋势 */
const getOverview = async (range: 7 | 30) => {
  const window = shanghaiRange(range)
  const startMs = window.startAt.getTime()
  const endMs = window.endAt.getTime()

  const activeUsers = await db.select({ id: users.id }).from(users).where(eq(users.isDel, false))
  const activeUserIds = activeUsers.map((user) => String(user.id))

  const [billCounted, wechatCounted, txAgg, newUserCounted, newBillCounted] = await Promise.all([
    db.select({ total: count() }).from(bills).where(eq(bills.isDel, false)),
    activeUserIds.length
      ? db.select({ total: count() }).from(userWechats).where(inArray(userWechats.userId, activeUserIds))
      : Promise.resolve([{ total: 0 }]),
    db.select({ total: count() }).from(transactions).where(eq(transactions.isDel, false)),
    db
      .select({ total: count() })
      .from(users)
      .where(and(gte(users.createdAt, startMs), lte(users.createdAt, endMs))),
    db
      .select({ total: count() })
      .from(bills)
      .where(and(gte(bills.createdAt, startMs), lte(bills.createdAt, endMs)))
  ])

  const transactionCount = Number(txAgg[0]?.total) || 0

  const txRows = await db
    .select({ date: transactions.date })
    .from(transactions)
    .where(and(eq(transactions.isDel, false), gte(transactions.date, startMs), lte(transactions.date, endMs)))

  const txTrendMap = new Map(emptyDayBuckets(window.keys).map((day) => [day.date, { ...day }]))
  for (const row of txRows) {
    const key = shanghaiKeyFromTimestamp(Number(row.date))
    const bucket = txTrendMap.get(key)
    if (!bucket) continue
    bucket.count += 1
  }

  const aiRows = await db
    .select({
      createdAt: aiCallAudits.createdAt,
      outcome: aiCallAudits.outcome,
      totalTokens: aiCallAudits.totalTokens
    })
    .from(aiCallAudits)
    .where(and(gte(aiCallAudits.createdAt, startMs), lte(aiCallAudits.createdAt, endMs)))

  const aiTrendMap = new Map(emptyAiBuckets(window.keys).map((day) => [day.date, { ...day }]))
  let aiTotal = 0
  let aiSuccess = 0

  const [aiTokenRow] = await db
    .select({
      promptTokens: sql<string | number | null>`SUM(${aiCallAudits.promptTokens})`,
      completionTokens: sql<string | number | null>`SUM(${aiCallAudits.completionTokens})`,
      totalTokens: sql<string | number | null>`SUM(${aiCallAudits.totalTokens})`
    })
    .from(aiCallAudits)
    .where(and(gte(aiCallAudits.createdAt, startMs), lte(aiCallAudits.createdAt, endMs)))

  const promptTokens = Number(aiTokenRow?.promptTokens) || 0
  const completionTokens = Number(aiTokenRow?.completionTokens) || 0
  const totalTokens = Number(aiTokenRow?.totalTokens) || 0

  for (const row of aiRows) {
    aiTotal += 1
    if (row.outcome === 'success') aiSuccess += 1
    const key = shanghaiKeyFromTimestamp(Number(row.createdAt))
    const bucket = aiTrendMap.get(key)
    if (!bucket) continue
    bucket.total += 1
    if (row.outcome === 'success') bucket.success += 1
    bucket.totalTokens += Number(row.totalTokens) || 0
  }

  const today = shanghaiToday()
  const todayStart = today.startAt.getTime()
  const todayEnd = today.endAt.getTime()
  const [failCounted, pauseCounted] = await Promise.all([
    db
      .select({ total: count() })
      .from(securityEvents)
      .where(
        and(
          eq(securityEvents.action, 'password_mismatch'),
          gte(securityEvents.createdAt, todayStart),
          lte(securityEvents.createdAt, todayEnd)
        )
      ),
    db
      .select({ total: count() })
      .from(securityEvents)
      .where(
        and(
          eq(securityEvents.action, 'login_paused'),
          gte(securityEvents.createdAt, todayStart),
          lte(securityEvents.createdAt, todayEnd)
        )
      )
  ])

  // 趋势按日期倒序：最新自然日在前
  const trendKeysDesc = [...window.keys].reverse()

  return {
    userCount: activeUserIds.length,
    billCount: Number(billCounted[0]?.total) || 0,
    wechatBindCount: Number(wechatCounted[0]?.total) || 0,
    transactionCount,
    newUserCount: Number(newUserCounted[0]?.total) || 0,
    newBillCount: Number(newBillCounted[0]?.total) || 0,
    range,
    transactionTrend: trendKeysDesc.map((key) => txTrendMap.get(key)!),
    aiTotal,
    aiSuccess,
    successRate: aiTotal === 0 ? null : aiSuccess / aiTotal,
    promptTokens,
    completionTokens,
    totalTokens,
    aiTrend: trendKeysDesc.map((key) => aiTrendMap.get(key)!),
    todayLoginFailCount: Number(failCounted[0]?.total) || 0,
    todayPauseCount: Number(pauseCounted[0]?.total) || 0,
    activeStreamCount: activeStreamCount()
  }
}

export { getOverview }
