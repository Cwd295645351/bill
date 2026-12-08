import { and, count, eq, gte, inArray, lte, sql } from 'drizzle-orm'
import { aiCallAudits, bills, db, transactions, userWechats, users } from '../../database/index'
import { shanghaiKeyFromTimestamp, shanghaiRange } from './time-window'

const emptyDayBuckets = (keys: string[]) =>
  keys.map((date) => ({ date, count: 0, expenseSum: 0, incomeSum: 0 }))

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
    db
      .select({
        type: transactions.type,
        cnt: count(),
        sum: sql<string | number | null>`SUM(${transactions.money})`
      })
      .from(transactions)
      .where(eq(transactions.isDel, false))
      .groupBy(transactions.type),
    db
      .select({ total: count() })
      .from(users)
      .where(and(gte(users.createdAt, startMs), lte(users.createdAt, endMs))),
    db
      .select({ total: count() })
      .from(bills)
      .where(and(gte(bills.createdAt, startMs), lte(bills.createdAt, endMs)))
  ])

  let transactionCount = 0
  let expenseSum = 0
  let incomeSum = 0
  for (const row of txAgg) {
    const cnt = Number(row.cnt) || 0
    const sum = Number(row.sum) || 0
    transactionCount += cnt
    if (Number(row.type) === 1) expenseSum += sum
    else incomeSum += sum
  }

  const txRows = await db
    .select({ date: transactions.date, type: transactions.type, money: transactions.money })
    .from(transactions)
    .where(and(eq(transactions.isDel, false), gte(transactions.date, startMs), lte(transactions.date, endMs)))

  const txTrendMap = new Map(emptyDayBuckets(window.keys).map((day) => [day.date, { ...day }]))
  for (const row of txRows) {
    const key = shanghaiKeyFromTimestamp(Number(row.date))
    const bucket = txTrendMap.get(key)
    if (!bucket) continue
    bucket.count += 1
    const money = Number(row.money) || 0
    if (Number(row.type) === 1) bucket.expenseSum += money
    else bucket.incomeSum += money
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

  // 趋势按日期倒序：最新自然日在前
  const trendKeysDesc = [...window.keys].reverse()

  return {
    userCount: activeUserIds.length,
    billCount: Number(billCounted[0]?.total) || 0,
    wechatBindCount: Number(wechatCounted[0]?.total) || 0,
    transactionCount,
    expenseSum,
    incomeSum,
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
    aiTrend: trendKeysDesc.map((key) => aiTrendMap.get(key)!)
  }
}

export { getOverview }
