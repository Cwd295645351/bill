import { and, count, desc, eq, gte, lte } from 'drizzle-orm'
import { randomUUID } from 'crypto'
import { assetRecords, assets, db } from '../../database'
import { toTimestamp } from '../../utils/dateUtil'
import { placeRecordDate, recomputeLatestAmount } from './record-service'
import { suspendedMemberMessage } from './member-service'
import type {
  AddAssetRecordInput,
  AssetRecordResult,
  AssetRecordsInput,
  AssetRecordsResult,
  DeleteAssetRecordInput,
  EditAssetRecordInput
} from './types'

/** 主动回滚，并把原文案交回调用方 */
class TxStop extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TxStop'
  }
}

/** 盘点金额允许为 0 */
const readAmount = (amount: unknown): [string, null] | [null, number] => {
  if (amount === undefined || amount === null || amount === '') return ['金额不能为空', null]
  const value = Number(amount)
  if (!Number.isFinite(value) || value < 0) return ['盘点金额必须大于等于0', null]
  return [null, value]
}

/** 添加资产记录
 * @param {string} assetId 资产id
 * @param {number} amount 金额
 * @param {number} date 日期
 * @returns {Array} [错误信息, 资产记录对象]
 */
export const addAssetRecord = async ({ assetId, amount, date }: AddAssetRecordInput): Promise<[string | null, null] | [null, AssetRecordResult]> => {
  if (!assetId) return ['资产id不能为空', null]
  const [amountErr, value] = readAmount(amount)
  if (amountErr || value == null) return [amountErr, null]
  const ts = toTimestamp(date)
  if (ts == null) return ['日期不能为空', null]

  try {
    return await db.transaction(async (tx) => {
      const [asset] = await tx
        .select()
        .from(assets)
        .where(and(eq(assets.id, String(assetId)), eq(assets.isDel, false)))
        .for('update')
        .limit(1)
      if (!asset) throw new TxStop('资产不存在')
      const suspended = await suspendedMemberMessage(asset.memberId)
      if (suspended) throw new TxStop(suspended)
      const placed = await placeRecordDate(String(assetId), ts, undefined, tx)
      const record: AssetRecordResult = {
        id: randomUUID(),
        assetId: String(assetId),
        amount: value,
        date: placed,
        isDel: false
      }
      const inserted = await tx.insert(assetRecords).values({
        id: record.id as string,
        assetId: record.assetId as string,
        amount: value,
        date: placed,
        isDel: false
      })
      if (!inserted[0]?.affectedRows) throw new TxStop('盘点记录创建失败')
      const latest = await recomputeLatestAmount(String(assetId), tx)
      if (latest == null) throw new TxStop('资产主表更新失败，资产可能已被删除')
      return [null, record]
    })
  } catch (error) {
    if (error instanceof TxStop) return [error.message, null]
    throw error
  }
}

/** 编辑资产记录
 * @param {string} id 资产记录id
 * @param {string} assetId 资产id
 * @param {number} amount 金额
 * @param {number} date 日期
 * @returns {Array} [错误信息, 资产记录对象]
 */
export const editAssetRecord = async ({ id, assetId, amount, date }: EditAssetRecordInput): Promise<[string | null, null] | [null, AssetRecordResult]> => {
  if (!id) return ['资产记录id不能为空', null]
  if (!assetId) return ['资产id不能为空', null]
  const [amountErr, value] = readAmount(amount)
  if (amountErr || value == null) return [amountErr, null]
  const ts = toTimestamp(date)
  if (ts == null) return ['日期不能为空', null]
  const [current] = await db.select().from(assetRecords).where(and(eq(assetRecords.id, id), eq(assetRecords.isDel, false))).limit(1)
  if (!current) return ['编辑资产记录失败，资产记录可能已被删除', null]
  if (String(current.assetId || '') !== String(assetId)) return ['盘点不属于该资产', null]

  const ownerId = String(current.assetId)
  try {
    return await db.transaction(async (tx) => {
      const [asset] = await tx
        .select()
        .from(assets)
        .where(and(eq(assets.id, ownerId), eq(assets.isDel, false)))
        .for('update')
        .limit(1)
      if (!asset) throw new TxStop('资产主表更新失败，资产可能已被删除')
      const suspended = await suspendedMemberMessage(asset.memberId)
      if (suspended) throw new TxStop(suspended)
      const [row] = await tx
        .select()
        .from(assetRecords)
        .where(and(eq(assetRecords.id, id), eq(assetRecords.assetId, ownerId), eq(assetRecords.isDel, false)))
        .for('update')
        .limit(1)
      if (!row) throw new TxStop('编辑资产记录失败，资产记录可能已被删除')
      const placed = await placeRecordDate(ownerId, ts, String(id), tx)
      await tx
        .update(assetRecords)
        .set({ amount: value, date: placed })
        .where(and(eq(assetRecords.id, id), eq(assetRecords.assetId, ownerId), eq(assetRecords.isDel, false)))
      const [res] = await tx
        .select()
        .from(assetRecords)
        .where(and(eq(assetRecords.id, id), eq(assetRecords.assetId, ownerId), eq(assetRecords.isDel, false)))
        .limit(1)
      if (!res) throw new TxStop('编辑资产记录失败，资产记录可能已被删除')
      const latest = await recomputeLatestAmount(ownerId, tx)
      if (latest == null) throw new TxStop('资产主表更新失败，资产可能已被删除')
      return [null, res]
    })
  } catch (error) {
    if (error instanceof TxStop) return [error.message, null]
    throw error
  }
}

/** 删除资产记录
 * @param {string} id 资产记录id
 * @returns {Array} [错误信息, 是否成功]
 */
export const delAssetRecord = async ({ id }: DeleteAssetRecordInput) => {
  if (!id) return ['资产记录id不能为空', null]

  const [record] = await db.select().from(assetRecords).where(and(eq(assetRecords.id, id), eq(assetRecords.isDel, false))).limit(1)
  if (!record) return ['资产记录不存在', null]
  const assetId = String(record.assetId || '')

  try {
    return await db.transaction(async (tx) => {
      const [asset] = await tx
        .select()
        .from(assets)
        .where(and(eq(assets.id, assetId), eq(assets.isDel, false)))
        .for('update')
        .limit(1)
      if (!asset) throw new TxStop('资产主表更新失败，资产可能已被删除')
      const suspended = await suspendedMemberMessage(asset.memberId)
      if (suspended) throw new TxStop(suspended)
      const [row] = await tx
        .select()
        .from(assetRecords)
        .where(and(eq(assetRecords.id, id), eq(assetRecords.assetId, assetId), eq(assetRecords.isDel, false)))
        .for('update')
        .limit(1)
      if (!row) throw new TxStop('删除资产记录失败，资产记录可能已被删除')
      const [counted] = await tx
        .select({ total: count() })
        .from(assetRecords)
        .where(and(eq(assetRecords.assetId, assetId), eq(assetRecords.isDel, false)))
      if (Number(counted?.total) <= 1) throw new TxStop('只剩一条记录时不能删除')
      const updated = await tx
        .update(assetRecords)
        .set({ isDel: true })
        .where(and(eq(assetRecords.id, id), eq(assetRecords.assetId, assetId), eq(assetRecords.isDel, false)))
      if (!updated[0]?.affectedRows) throw new TxStop('删除资产记录失败，资产记录可能已被删除')
      const latest = await recomputeLatestAmount(assetId, tx)
      if (latest == null) throw new TxStop('资产主表更新失败，资产可能已被删除')
      return [null, true] as [null, true]
    })
  } catch (error) {
    if (error instanceof TxStop) return [error.message, null]
    throw error
  }
}

/** 获取资产记录
 * @param {string} assetId 资产id
 * @param {number} startDate 开始日期
 * @param {number} endDate 结束日期
 * @returns {Array} [错误信息, 资产记录列表]
 */
export const getAssetRecords = async ({ assetId, startDate, endDate, page, pageSize }: AssetRecordsInput): Promise<[string | null, null] | [null, AssetRecordsResult]> => {
  if (!assetId) return ['资产id不能为空', null]
  const [asset] = await db
    .select({ memberId: assets.memberId })
    .from(assets)
    .where(and(eq(assets.id, String(assetId)), eq(assets.isDel, false)))
    .limit(1)
  if (!asset) return ['资产不存在', null]
  const suspended = await suspendedMemberMessage(asset.memberId)
  if (suspended) return [suspended, null]
  const filters = [eq(assetRecords.assetId, String(assetId)), eq(assetRecords.isDel, false)]
  // 起止日先换成毫秒，盘点时间列仍按毫秒比较
  const startTs = startDate ? toTimestamp(startDate) : null
  const endTs = endDate ? toTimestamp(endDate) : null
  if (startTs != null) filters.push(gte(assetRecords.date, startTs))
  if (endTs != null) filters.push(lte(assetRecords.date, endTs))
  const where = and(...filters)
  const paged = page !== undefined && page !== null && page !== '' || pageSize !== undefined && pageSize !== null && pageSize !== ''
  if (!paged) {
    const res = await db.select().from(assetRecords).where(where).orderBy(desc(assetRecords.date))
    return [null, res]
  }
  const pageNum = Math.max(1, Number(page) || 1)
  const size = Math.max(1, Number(pageSize) || 10)
  const [counted] = await db.select({ total: count() }).from(assetRecords).where(where)
  const list = await db
    .select()
    .from(assetRecords)
    .where(where)
    .orderBy(desc(assetRecords.date))
    .limit(size)
    .offset((pageNum - 1) * size)
  return [null, { list, total: Number(counted?.total ?? 0), page: pageNum, pageSize: size }]
}
