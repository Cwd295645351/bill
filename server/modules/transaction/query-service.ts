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
import { and, asc, count, desc, eq, gt, gte, inArray, isNull, like, lt, lte, or, type SQL } from 'drizzle-orm'
import { db, transactions } from '../../database'
import { listMembers } from '../bill'
import { readBillRole } from '../access'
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

/** 多取 1 条判断是否还有下一页，返回给前端的数据不含这 1 条 */
const queryPage = async (where: SQL | undefined, order: SQL[], pageSize: number | string | undefined) => {
  const size = Number(pageSize)
  const limited = Number.isFinite(size)
  const base = db.select().from(transactions).where(where).orderBy(...order)
  const found = limited ? await base.limit(size + 1) : await base
  const rows = found as TransactionRecord[]
  const hasMore = limited && rows.length > size
  return { rows: hasMore ? rows.slice(0, size) : rows, hasMore }
}

const countRows = async (where: SQL | undefined) => {
  const [row] = await db.select({ total: count() }).from(transactions).where(where)
  return Number(row?.total ?? 0)
}

/** 按筛选条件聚合各月笔数与金额，归月使用 dayjs，避免数据库时区与前端不一致 */
const loadMonthSummaries = async (where: SQL | undefined): Promise<TransactionMonthSummary[]> => {
  const rows = await db.select({ date: transactions.date, money: transactions.money }).from(transactions).where(where)
  const map = new Map<string, { month: string; count: number; money: number }>()
  rows.forEach((row) => {
    const month = dayjs(Number(row.date)).format('YYYY-MM')
    let item = map.get(month)
    if (!item) {
      item = { month, count: 0, money: 0 }
      map.set(month, item)
    }
    item.count += 1
    item.money += Number(row.money) || 0
  })
  return [...map.values()]
    .map((item) => ({ ...item, money: fixMoney(item.money) }))
    .sort((a, b) => (a.month < b.month ? 1 : -1))
}

// 查询列表
export const getList = async (
  data: TransactionFilterInput,
  origin: ViewOrigin
): Promise<[string, null] | [null, TransactionListResult]> => {
  const member = await readBillRole(data.viewerUserId, data.billId)
  if (member.kind !== 'member') return ['不是该账本成员', null]
  const pageIndex = data.pageIndex
  const pageSize = data.pageSize
  const filterWhere = buildConditions(data)
  const direction = data.direction
  const anchorTs = toTimestamp(data.anchorDate)
  const useCursor = direction === 'latest' || direction === 'older' || direction === 'newer' || anchorTs != null
  // 未传游标参数时保持原来的页码分页，供总览、移动端继续使用
  if (!useCursor) {
    const size = Number(pageSize)
    const offset = Number(pageIndex) * size
    const base = db.select().from(transactions).where(filterWhere).orderBy(desc(transactions.date))
    const found = Number.isFinite(size)
      ? await base.limit(size).offset(Number.isFinite(offset) ? offset : 0)
      : await base
    const length = await countRows(filterWhere)
    if (found) {
      const datas = (await attachImagesToList(found as TransactionRecord[], origin)).map(toBelongResponse)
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

  const total = await countRows(filterWhere)
  const datas = (await attachImagesToList(pageRows, origin)).map(toBelongResponse)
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
  const res = await db
    .select({
      type: transactions.type,
      money: transactions.money,
      belongUserId: transactions.belongUserId,
      costTypeId: transactions.costTypeId,
      costTypeName: transactions.costTypeName,
      belongUserName: transactions.belongUserName,
      userId: transactions.userId
    })
    .from(transactions)
    .where(and(...parts))
  let totalCost = 0,
    belongUserCosts: { belongUserId?: string | null; belongUserName?: string | null; userId?: string | null; money: number }[] = [],
    costTypeCost: { type?: string | number | null; name?: string | null; money: number }[] = []
  res.forEach((row) => {
    const money = Number(row.money) || 0
    totalCost += money
    // 统计各个归属人支出的金额
    const user = belongUserCosts.find((ite) => ite.belongUserId === row.belongUserId && ite.userId === row.userId)
    if (user) {
      user.money += money
    } else {
      belongUserCosts.push({
        belongUserId: row.belongUserId,
        belongUserName: row.belongUserName,
        userId: row.userId,
        money
      })
    }
    // 统计当月各个支出类型的金额
    const costType = costTypeCost.find((ite) => ite.type === row.costTypeId)
    if (costType) {
      costType.money += money
    } else {
      costTypeCost.push({ type: row.costTypeId, name: row.costTypeName, money })
    }
  })

  const belongCosts: CurrentMonthBelongCost[] = belongUserCosts.map((item) =>
    toBelongResponse({ ...item, money: fixMoney(item.money) })
  )
  // 按照从大到小排序
  costTypeCost = costTypeCost
    .sort((a, b) => (b.money || 0) - (a.money || 0))
    .map((item) => ({ ...item, money: fixMoney(item.money) }))

  if (res) return [null, { totalCost: fixMoney(totalCost), belongUserCosts: belongCosts, costTypeCost }]
  else return ['查询失败', null]
}

// 导出交易明细
export const exportData = async (data: TransactionFilterInput) => {
  const member = await readBillRole(data.viewerUserId, data.billId)
  if (member.kind === 'not_member') return ['不是该账本成员', null]
  if (member.kind !== 'member') return ['未找到账本', null]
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
    .where(buildConditions(data))
    .orderBy(desc(transactions.date))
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
