import type { TransactionRecord } from '../../types/entities'
import type { ViewOrigin } from '../../http/view-origin'
import type {
  CurrentMonthBelongCost,
  CurrentMonthCostInput,
  CurrentMonthCostResult,
  TransactionFilterInput,
  TransactionListResult,
  TransactionMonthSummary
} from './types'
import { and, asc, count, desc, eq, gt, gte, inArray, isNull, like, lt, lte, or, sql, type SQL } from 'drizzle-orm'
import { db, transactions } from '../../database'
import { listMembers } from '../bill'
import { readBillRole } from '../access'
import { loadCatalogNameEnMap, resolveCatalogNameEn } from '../catalog'
import { attachImagesToList } from './image-service'
import { buildBelongWhere, toBelongResponse } from './belong-users'
import dayjs from 'dayjs'
import { toTimestamp, formatDate } from '../../utils/dateUtil'
import { createXlsx } from '../../utils/xlsx'
import { fixMoney } from '../../utils/money'

/** 将单个 id 或 id 数组统一为数组 */
const toIdList = (value: unknown) => {
  if (value == null || value === '') return null
  return Array.isArray(value) ? value : [value]
}

const orderDesc = [desc(transactions.date), desc(transactions.id)]
const orderAsc = [asc(transactions.date), asc(transactions.id)]

const addCondition = (parts: SQL[], condition: SQL | undefined) => {
  if (condition) parts.push(condition)
}

/** 金额比较。未识别的比较符按大于等于处理 */
const moneyCondition = (condition: string | undefined, amount: number) => {
  if (condition === 'gt') return gt(transactions.money, amount)
  if (condition === 'lt') return lt(transactions.money, amount)
  if (condition === 'lte') return lte(transactions.money, amount)
  if (condition === 'eq') return eq(transactions.money, amount)
  return gte(transactions.money, amount)
}

/** 组装明细筛选条件。日期、金额、备注、归属人放进同一组 AND */
const buildConditions = (data: TransactionFilterInput, extra?: SQL) => {
  const parts: SQL[] = []
  if (data.billId) addCondition(parts, eq(transactions.billId, data.billId))
  if (data.type != null && data.type !== '') addCondition(parts, eq(transactions.type, Number(data.type)))
  addCondition(parts, eq(transactions.isDel, false))

  const amount = Number(data.rangeMoney ?? 0)
  if (Number.isFinite(amount)) addCondition(parts, moneyCondition(data.condition, amount))

  const beginTs = toTimestamp(data.beginDate)
  const endTs = toTimestamp(data.endDate)
  if (beginTs != null && endTs != null) {
    addCondition(parts, gte(transactions.date, beginTs))
    addCondition(parts, lte(transactions.date, endTs))
  } else if (beginTs != null) {
    addCondition(parts, gte(transactions.date, beginTs))
  } else if (endTs != null) {
    addCondition(parts, lte(transactions.date, endTs))
  }

  if (data.remark) addCondition(parts, like(transactions.remark, `%${data.remark}%`))
  if (data.costTypeId) addCondition(parts, eq(transactions.costTypeId, data.costTypeId))
  if (data.payMethodId) addCondition(parts, eq(transactions.payMethodId, data.payMethodId))
  if (data.incomesTypeId) addCondition(parts, eq(transactions.incomesTypeId, data.incomesTypeId))
  const userIds = toIdList(data.userId)
  if (userIds?.length) addCondition(parts, inArray(transactions.userId, userIds.map((id) => String(id))))
  addCondition(parts, buildBelongWhere(data.belongUserIds))
  addCondition(parts, extra)
  return and(...parts)
}

/** 比游标更早：日期更小，或同一天且 id 更小（与 date DESC, id DESC 一致） */
const olderThanCursor = (cursorDate: number, cursorId: string | null | undefined) => {
  if (!cursorId) return lt(transactions.date, cursorDate)
  return or(
    lt(transactions.date, cursorDate),
    and(eq(transactions.date, cursorDate), lt(transactions.id, cursorId))
  )
}

/** 比游标更新：日期更大，或同一天且 id 更大 */
const newerThanCursor = (cursorDate: number, cursorId: string | null | undefined) => {
  if (!cursorId) return gt(transactions.date, cursorDate)
  return or(
    gt(transactions.date, cursorDate),
    and(eq(transactions.date, cursorDate), gt(transactions.id, cursorId))
  )
}

/** 导出表头。不是流水列 */
interface ExportHeader {
  key: string
  name: string
}

const MIN_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100

const clampPageSize = (raw: number | string | undefined) => {
  const size = Number(raw)
  if (!Number.isFinite(size) || size < MIN_PAGE_SIZE) return MIN_PAGE_SIZE
  return Math.min(MAX_PAGE_SIZE, Math.floor(size))
}

/** 多取 1 条判断是否还有下一页，返回给前端的数据不含这 1 条 */
const queryPage = async (where: SQL | undefined, order: SQL[], pageSize: number | string | undefined) => {
  const size = clampPageSize(pageSize)
  const found = (await db.select().from(transactions).where(where).orderBy(...order).limit(size + 1)) as TransactionRecord[]
  const hasMore = found.length > size
  return { rows: hasMore ? found.slice(0, size) : found, hasMore }
}

const countRows = async (where: SQL | undefined) => {
  const [row] = await db.select({ total: count() }).from(transactions).where(where)
  return Number(row?.total ?? 0)
}

/** 按筛选条件在库内按东八区月份聚合，避免把全表明细拉进 Node */
const loadMonthSummaries = async (where: SQL | undefined): Promise<TransactionMonthSummary[]> => {
  const monthExpr = sql<string>`to_char(to_timestamp(${transactions.date} / 1000.0) AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM')`
  const rows = await db
    .select({
      month: monthExpr,
      count: count(),
      money: sql<string | number | null>`coalesce(sum(${transactions.money}), 0)`
    })
    .from(transactions)
    .where(where)
    .groupBy(monthExpr)
    .orderBy(sql`${monthExpr} desc`)
  return rows.map((row) => ({
    month: String(row.month || ''),
    count: Number(row.count) || 0,
    money: fixMoney(Number(row.money) || 0)
  }))
}

// 查询列表
export const getList = async (
  data: TransactionFilterInput,
  origin: ViewOrigin
): Promise<[string, null] | [null, TransactionListResult]> => {
  const member = await readBillRole(data.viewerUserId, data.billId)
  if (member.kind !== 'member') return ['不是该账本成员', null]
  const pageIndex = data.pageIndex
  const pageSize = clampPageSize(data.pageSize)
  const filterWhere = buildConditions(data)
  const direction = data.direction
  const anchorTs = toTimestamp(data.anchorDate)
  const useCursor = direction === 'latest' || direction === 'older' || direction === 'newer' || anchorTs != null
  // 未传游标参数时保持原来的页码分页，供总览、移动端继续使用
  if (!useCursor) {
    const offset = Number(pageIndex) * pageSize
    const found = await db
      .select()
      .from(transactions)
      .where(filterWhere)
      .orderBy(desc(transactions.date))
      .limit(pageSize)
      .offset(Number.isFinite(offset) ? offset : 0)
    const length = await countRows(filterWhere)
    if (found) {
      const [withImages, nameEnMap] = await Promise.all([
        attachImagesToList(found as TransactionRecord[], origin),
        loadCatalogNameEnMap(data.billId)
      ])
      const datas = withImages.map((row) => ({
        ...toBelongResponse(row),
        costTypeNameEn: resolveCatalogNameEn(nameEnMap.cost, row.costTypeId, row.costTypeName),
        incomesTypeNameEn: resolveCatalogNameEn(nameEnMap.income, row.incomesTypeId, row.incomesTypeName),
        payMethodNameEn: resolveCatalogNameEn(nameEnMap.payMethod, row.payMethodId, row.payMethodName)
      }))
      return [null, { total: length, datas }]
    }
    return ['查询失败', null]
  }

  let pageRows: TransactionRecord[] = []
  let hasOlder = false
  let hasNewer = false

  if (anchorTs != null && direction !== 'older' && direction !== 'newer') {
    // 定位：该日及更早一页 + 该日之后一页
    const anchorEnd = dayjs(anchorTs).endOf('day').valueOf()
    const olderWhere = buildConditions(data, lte(transactions.date, anchorEnd))
    const newerWhere = buildConditions(data, gt(transactions.date, anchorEnd))
    const older = await queryPage(olderWhere, orderDesc, pageSize)
    const newer = await queryPage(newerWhere, orderAsc, pageSize)
    pageRows = [...newer.rows].reverse().concat(older.rows)
    hasOlder = older.hasMore
    hasNewer = newer.hasMore
  } else if (direction === 'older' || direction === 'newer') {
    const cursorDate = toTimestamp(data.cursorDate)
    if (cursorDate == null) return ['游标日期不能为空', null]
    const page = await queryPage(
      buildConditions(data, direction === 'older' ? olderThanCursor(cursorDate, data.cursorId) : newerThanCursor(cursorDate, data.cursorId)),
      direction === 'older' ? orderDesc : orderAsc,
      pageSize
    )
    pageRows = direction === 'older' ? page.rows : [...page.rows].reverse()
    hasOlder = direction === 'older' ? page.hasMore : true
    hasNewer = direction === 'newer' ? page.hasMore : true
  } else {
    const page = await queryPage(filterWhere, orderDesc, pageSize)
    pageRows = page.rows
    hasOlder = page.hasMore
    hasNewer = false
  }

  const [total, withImages, nameEnMap] = await Promise.all([
    countRows(filterWhere),
    attachImagesToList(pageRows, origin),
    loadCatalogNameEnMap(data.billId)
  ])
  const datas = withImages.map((row) => ({
    ...toBelongResponse(row),
    costTypeNameEn: resolveCatalogNameEn(nameEnMap.cost, row.costTypeId, row.costTypeName),
    incomesTypeNameEn: resolveCatalogNameEn(nameEnMap.income, row.incomesTypeId, row.incomesTypeName),
    payMethodNameEn: resolveCatalogNameEn(nameEnMap.payMethod, row.payMethodId, row.payMethodName)
  }))
  const retData: TransactionListResult = { total, datas, hasOlder, hasNewer }
  if (data.withMonthSummary) {
    retData.monthSummaries = await loadMonthSummaries(filterWhere)
  }
  return [null, retData]
}

// 查询当月收支和各归属人概况
export const getCurrentMonthCost = async (
  data: CurrentMonthCostInput,
  userId: string
): Promise<[string, null] | [null, CurrentMonthCostResult]> => {
  const member = await readBillRole(userId, data.billId)
  if (member.kind !== 'member') return ['不是该账本成员', null]
  const beginTs = toTimestamp(data.beginDate)
  const endTs = toTimestamp(data.endDate)
  const parts: SQL[] = []
  addCondition(parts, eq(transactions.billId, data.billId))
  addCondition(parts, eq(transactions.type, 1))
  addCondition(parts, eq(transactions.isDel, false))
  addCondition(parts, or(eq(transactions.reimbursement, 0), isNull(transactions.reimbursement)))
  if (beginTs != null && endTs != null) {
    addCondition(parts, gte(transactions.date, beginTs))
    addCondition(parts, lte(transactions.date, endTs))
  }
  const where = and(...parts)
  const [totalRow, belongRows, typeRows] = await Promise.all([
    db
      .select({ total: sql<string | number | null>`coalesce(sum(${transactions.money}), 0)` })
      .from(transactions)
      .where(where)
      .then((rows) => rows[0]),
    db
      .select({
        belongUserId: transactions.belongUserId,
        belongUserName: transactions.belongUserName,
        userId: transactions.userId,
        money: sql<string | number | null>`coalesce(sum(${transactions.money}), 0)`
      })
      .from(transactions)
      .where(where)
      .groupBy(transactions.belongUserId, transactions.belongUserName, transactions.userId),
    db
      .select({
        type: transactions.costTypeId,
        name: transactions.costTypeName,
        money: sql<string | number | null>`coalesce(sum(${transactions.money}), 0)`
      })
      .from(transactions)
      .where(where)
      .groupBy(transactions.costTypeId, transactions.costTypeName)
  ])

  const belongCosts: CurrentMonthBelongCost[] = belongRows.map((item) =>
    toBelongResponse({ ...item, money: fixMoney(Number(item.money) || 0) })
  )
  const nameEnMap = await loadCatalogNameEnMap(data.billId)
  const costTypeCost = typeRows
    .map((item) => ({
      type: item.type,
      name: item.name,
      nameEn: resolveCatalogNameEn(nameEnMap.cost, item.type, item.name),
      money: fixMoney(Number(item.money) || 0)
    }))
    .sort((a, b) => (b.money || 0) - (a.money || 0))

  return [null, { totalCost: fixMoney(Number(totalRow?.total) || 0), belongUserCosts: belongCosts, costTypeCost }]
}

const MAX_EXPORT_ROWS = 5000

// 导出交易明细
export const exportData = async (data: TransactionFilterInput) => {
  const member = await readBillRole(data.viewerUserId, data.billId)
  if (member.kind === 'not_member') return ['不是该账本成员', null]
  if (member.kind !== 'member') return ['未找到账本', null]
  const filterWhere = buildConditions(data)
  const total = await countRows(filterWhere)
  if (total > MAX_EXPORT_ROWS) return [`一次最多导出 ${MAX_EXPORT_ROWS} 条，请缩小日期范围`, null]
  const memberRows = await listMembers(data.billId)
  const users: Record<string, string | undefined> = {}
  memberRows.forEach((item: { id?: string; name?: string }) => {
    if (item.id) users[item.id] = item.name
  })

  const res = await db
    .select({
      date: transactions.date,
      costTypeName: transactions.costTypeName,
      userId: transactions.userId,
      belongUserName: transactions.belongUserName,
      money: transactions.money,
      remark: transactions.remark
    })
    .from(transactions)
    .where(filterWhere)
    .orderBy(desc(transactions.date))
    .limit(MAX_EXPORT_ROWS)
  const excelSrcData = res.map((row) => ({
    date: formatDate(row.date),
    costTypeName: row.costTypeName,
    belongUserName: row.belongUserName,
    money: row.money,
    remark: row.remark,
    userName: users[row.userId || '']
  }))
  const headerMaps: ExportHeader[] = [
    { key: 'date', name: '日期' },
    { key: 'costTypeName', name: '类型' },
    { key: 'belongUserName', name: '归属人' },
    { key: 'money', name: '金额' },
    { key: 'remark', name: '备注' },
    { key: 'userName', name: '记账人' }
  ]
  const buffer = createXlsx(excelSrcData, headerMaps)
  return buffer
}

/** 与 getList 同一 where 的金额合计，供助手明细观察；不改 HTTP 列表契约 */
export const sumListMoney = async (
  data: TransactionFilterInput
): Promise<[string, null] | [null, number]> => {
  const member = await readBillRole(data.viewerUserId, data.billId)
  if (member.kind !== 'member') return ['不是该账本成员', null]
  const filterWhere = buildConditions(data)
  const [row] = await db
    .select({ money: sql<string | number | null>`coalesce(sum(${transactions.money}), 0)` })
    .from(transactions)
    .where(filterWhere)
  return [null, fixMoney(Number(row?.money) || 0)]
}

