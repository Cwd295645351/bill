import type { AssetSnapshotRecord } from '../../types/entities'
import { and, desc, eq, gte, inArray, lte, ne, sql } from 'drizzle-orm'
import { assetRecords, assets, db, type DbTransaction } from '../../database'
import dayjs from 'dayjs'
import { suspendedMemberMessage } from './member-service'

/**
 * 获取每个资产在指定时间点之前的最新快照（参数化查询，防 SQL 注入）
 * @param {string[]} assetIds 资产 id 列表
 * @param {number} maxTimestamp 最大时间戳
 */
const getLatestSnapshotsBefore = async (
  assetIds: (string | null | undefined)[],
  maxTimestamp: number
): Promise<AssetSnapshotRecord[]> => {
  const ids = assetIds.map((id) => (id ? String(id) : '')).filter(Boolean)
  if (!ids.length) return []
  const latest = db
    .select({
      assetId: assetRecords.assetId,
      maxDate: sql<number>`max(${assetRecords.date})`.as('max_date')
    })
    .from(assetRecords)
    .where(and(inArray(assetRecords.assetId, ids), lte(assetRecords.date, maxTimestamp), eq(assetRecords.isDel, false)))
    .groupBy(assetRecords.assetId)
    .as('latest')
  const rows = await db
    .select({
      id: assetRecords.id,
      assetId: assetRecords.assetId,
      amount: assetRecords.amount,
      date: assetRecords.date
    })
    .from(assetRecords)
    .innerJoin(latest, and(eq(assetRecords.assetId, latest.assetId), eq(assetRecords.date, latest.maxDate)))
    .where(eq(assetRecords.isDel, false))
  return rows.map((row) => ({
    id: row.id,
    assetId: row.assetId,
    amount: Number(row.amount) || 0,
    date: Number(row.date),
    isDel: false
  }))
}

/**
 * 获取每个资产最近 N 条记录（应用层分组，避免复杂 SQL）
 */
const getRecentRecordsGrouped = async (assetIds: (string | null | undefined)[], limitPerAsset = 2) => {
  const ids = assetIds.map((id) => (id ? String(id) : '')).filter(Boolean)
  if (!ids.length) return {}
  const records = await db
    .select()
    .from(assetRecords)
    .where(and(inArray(assetRecords.assetId, ids), eq(assetRecords.isDel, false)))
    .orderBy(desc(assetRecords.date))
  const map: Record<string, AssetSnapshotRecord[]> = {}
  for (const row of records) {
    const key = row.assetId || ''
    if (!map[key]) map[key] = []
    if (map[key].length < limitPerAsset) map[key].push(row)
  }
  return map
}

/**
 * 同一自然日内，把时间放在已有盘点之后 1 毫秒，并且不跨出这一天。
 * 这一天还没有别的盘点时，保留调用方给出的时间。
 * @param assetId 资产 id
 * @param dateInput 用户选择的日期时间戳
 * @param excludeId 修改时排除自己
 * @param transaction 调用方事务。传入后读取同一事务里尚未提交的盘点
 */
const placeRecordDate = async (
  assetId: string,
  dateInput: number,
  excludeId?: string,
  transaction?: DbTransaction
) => {
  const start = dayjs(dateInput).startOf('day').valueOf()
  const end = dayjs(dateInput).endOf('day').valueOf()
  const filters = [eq(assetRecords.assetId, assetId), eq(assetRecords.isDel, false), gte(assetRecords.date, start), lte(assetRecords.date, end)]
  if (excludeId) filters.push(ne(assetRecords.id, excludeId))
  const runner = transaction ?? db
  const [latest] = await runner
    .select()
    .from(assetRecords)
    .where(and(...filters))
    .orderBy(desc(assetRecords.date))
    .limit(1)
  if (!latest) {
    const ts = Number(dateInput)
    if (!Number.isFinite(ts) || ts < start || ts > end) return start
    return ts
  }
  const next = Number(latest.date) + 1
  return next > end ? end : next
}

/**
 * 按未删除盘点的日期从新到旧，重算当前金额和最近更新日期。
 * 金额和日期与主表相同时，MySQL 会返回 0 行，这只表示没有变化，资产仍在。
 * @param assetId 资产 id
 * @param transaction 调用方事务
 */
const recomputeLatestAmount = async (assetId: string, transaction?: DbTransaction) => {
  const where = and(eq(assets.id, assetId), eq(assets.isDel, false))
  const rows = transaction
    ? await transaction.select().from(assets).where(where).for('update').limit(1)
    : await db.select().from(assets).where(where).limit(1)
  const asset = rows[0]
  if (!asset) return null
  if (await suspendedMemberMessage(asset.memberId)) return null
  const runner = transaction ?? db
  const [latest] = await runner
    .select()
    .from(assetRecords)
    .where(and(eq(assetRecords.assetId, assetId), eq(assetRecords.isDel, false)))
    .orderBy(desc(assetRecords.date))
    .limit(1)
  if (!latest) return null
  await runner
    .update(assets)
    .set({ latestAmount: latest.amount, lastUpdatedDate: latest.date })
    .where(and(eq(assets.id, assetId), eq(assets.isDel, false)))
  return latest
}

export { getLatestSnapshotsBefore, getRecentRecordsGrouped, placeRecordDate, recomputeLatestAmount }
