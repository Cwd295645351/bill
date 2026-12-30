import type { Locale } from '../../http/locale'
import type {
  CategoryRecordsInput,
  CategoryRecordsResult,
  MobileCategorySlice,
  MobileOverviewInput,
  MobileOverviewResult
} from './types'
import { and, asc, desc, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm'
import { db, transactions, users } from '../../database'
import dayjs from 'dayjs'
import { getBlance } from './query-service'
import { getSettlement } from './settlement-route'
import { toCents } from './settlement'
import { isPublicBelong, sameBelongIds, splitBelongIds } from '../transaction'
import { fixMoney } from '../../utils/money'

/** 未报销支出：类型为支出，且报销标记为空或 0 */
const unreimbursed = () => or(eq(transactions.reimbursement, 0), isNull(transactions.reimbursement))

interface CategorySeed {
  costTypeId: string
  name: string
  money: number
  count: number
}

/**
 * 解析手机概览的闭区间。开始取当天 00:00:00，结束取当天结束。
 * @param beginDate 开始日期
 * @param endDate 结束日期
 * @returns 失败文案或两端时间戳
 */
const parseRange = (beginDate: string, endDate: string): [string, null] | [null, { begin: number; end: number }] => {
  const begin = dayjs(beginDate)
  const end = dayjs(endDate)
  if (!beginDate || !begin.isValid()) return ['开始时间不能为空', null]
  if (!endDate || !end.isValid()) return ['结束时间不能为空', null]
  if (begin.startOf('day').valueOf() > end.startOf('day').valueOf()) return ['开始时间不能晚于结束时间', null]
  return [null, { begin: begin.startOf('day').valueOf(), end: end.endOf('day').valueOf() }]
}

/** 这笔支出是否属于成员筛选：本人、全部，或多人名单里有该成员 */
const touchesMember = (belongUserId: string | null | undefined, memberId: string) => {
  if (isPublicBelong(belongUserId)) return true
  return splitBelongIds(belongUserId).includes(memberId)
}

/**
 * 除最后一项外四舍五入到两位小数，最后一项用差额补齐到 100.00。
 * @param items 已按金额从高到低排好的分类
 * @returns 带 percent 的分类
 */
const attachPercent = (items: CategorySeed[]): MobileCategorySlice[] => {
  if (!items.length) return []
  if (items.length === 1) return [{ ...items[0], percent: '100.00' }]
  const totalCents = items.reduce((sum, item) => sum + toCents(item.money), 0)
  let used = 0
  return items.map((item, index) => {
    if (index === items.length - 1) return { ...item, percent: ((10000 - used) / 100).toFixed(2) }
    const bps = totalCents === 0 ? 0 : Math.round((toCents(item.money) * 10000) / totalCents)
    used += bps
    return { ...item, percent: (bps / 100).toFixed(2) }
  })
}

/** 记账人姓名。当前成员优先，否则查用户表 */
const payerNameOf = (userId: string | null | undefined, memberNames: Map<string, string>, outsiderNames: Map<string, string>) =>
  memberNames.get(userId || '') || outsiderNames.get(userId || '') || '未知'

/**
 * 手机概览主查询。只读已保存的年度配置，不接收数量输入。
 * @param query 查询参数
 * @param userId 当前用户
 * @returns 失败文案或概览数据
 */
export const getMobileOverview = async (
  query: MobileOverviewInput,
  userId: string | null | undefined,
  locale: Locale = 'zh-CN'
): Promise<[string | null, null] | [null, MobileOverviewResult]> => {
  const billId = String(query.billId || '')
  const [rangeErr, range] = parseRange(String(query.beginDate || ''), String(query.endDate || ''))
  if (rangeErr || !range) return [rangeErr, null]

  const cumulativeIncome = query.cumulativeIncome === true
  const [balanceErr, balance] = await getBlance({ billId, beginDate: range.begin, endDate: range.end }, userId)
  if (!balance || typeof balance === 'string') return [balanceErr, null]
  const [settleErr, settlement] = await getSettlement(
    { billId, beginDate: range.begin, endDate: range.end, cumulativeIncome },
    userId,
    locale
  )
  if (!settlement || typeof settlement === 'string') return [settleErr, null]
  const rangesDiffer =
    Number(settlement.incomeBeginDate) !== Number(settlement.expenseBeginDate) ||
    Number(settlement.incomeEndDate) !== Number(settlement.expenseEndDate)
  let totalIncome = Number(balance.totalIncomes) || 0
  if (rangesDiffer) {
    const [incomeErr, incomeBalance] = await getBlance(
      { billId, beginDate: settlement.incomeBeginDate, endDate: settlement.incomeEndDate },
      userId
    )
    if (!incomeBalance || typeof incomeBalance === 'string') return [incomeErr, null]
    totalIncome = Number(incomeBalance.totalIncomes) || 0
  }

  const expenses = await db
    .select({ costTypeId: transactions.costTypeId, belongUserId: transactions.belongUserId })
    .from(transactions)
    .where(and(
      eq(transactions.billId, billId),
      gte(transactions.date, range.begin),
      lte(transactions.date, range.end),
      eq(transactions.isDel, false),
      eq(transactions.type, 1),
      unreimbursed()
    ))

  const allCounts = new Map<string, number>()
  expenses.forEach((row) => {
    const key = String(row.costTypeId || '')
    allCounts.set(key, (allCounts.get(key) || 0) + 1)
  })

  const members = (settlement.members || []).map((member) => ({
    userId: String(member.userId || ''),
    name: String(member.name || '')
  }))
  const memberCounts = new Map<string, Map<string, number>>()
  members.forEach((member: { userId: string }) => memberCounts.set(member.userId, new Map()))
  if (members.length > 1) {
    expenses.forEach((row) => {
      const key = String(row.costTypeId || '')
      members.forEach((member: { userId: string }) => {
        if (!touchesMember(row.belongUserId, member.userId)) return
        const bucket = memberCounts.get(member.userId)
        if (!bucket) return
        bucket.set(key, (bucket.get(key) || 0) + 1)
      })
    })
  }

  const toCategory = (
    slices: { costTypeId: string; name: string; nameEn?: string | null; money: number }[],
    counts: Map<string, number>
  ) =>
    attachPercent(
      (slices || []).map((slice) => ({
        costTypeId: String(slice.costTypeId || ''),
        name: String(slice.name || '未分类'),
        nameEn: slice.nameEn ?? null,
        money: Number(slice.money) || 0,
        count: counts.get(String(slice.costTypeId || '')) || 0
      }))
    )

  const pies = settlement.pies || { all: [], members: [] }
  const categories = {
    all: toCategory(pies.all || [], allCounts),
    members:
      members.length <= 1
        ? []
        : (pies.members || []).map((member) => ({
            userId: String(member.userId || ''),
            name: String(member.name || ''),
            slices: toCategory(member.slices || [], memberCounts.get(String(member.userId || '')) || new Map())
          }))
  }

  const [first] = await db
    .select({ date: transactions.date })
    .from(transactions)
    .where(and(eq(transactions.billId, billId), eq(transactions.isDel, false)))
    .orderBy(asc(transactions.date))
    .limit(1)
  const [last] = await db
    .select({ date: transactions.date })
    .from(transactions)
    .where(and(eq(transactions.billId, billId), eq(transactions.isDel, false)))
    .orderBy(desc(transactions.date))
    .limit(1)
  const currentYear = dayjs().year()
  const recordMin = first ? dayjs(Number(first.date)).year() : currentYear
  const recordMax = last ? dayjs(Number(last.date)).year() : currentYear
  const minYear = Math.min(recordMin, currentYear)
  const maxYear = Math.max(recordMax, currentYear + 10)

  const incomes = (settlement.members || [])
    .filter((member) => Number(member.income) > 0)
    .map((member) => ({
      userId: String(member.userId || ''),
      name: String(member.name || ''),
      money: fixMoney(Number(member.income) || 0)
    }))
  const effectiveIncomes = (settlement.members || []).map((member) => ({
    userId: String(member.userId || ''),
    name: String(member.name || ''),
    money: fixMoney(Number(member.effectiveIncome) || 0)
  }))

  const result: MobileOverviewResult = {
    totalCost: Number(balance.totalCost) || 0,
    investCost: Number(balance.investCost) || 0,
    consumptionCost: Number(balance.consumptionCost) || 0,
    totalIncome,
    incomes,
    effectiveIncomes,
    lines: settlement.lines || [],
    members,
    categories,
    minYear,
    maxYear,
    expenseBeginDate: Number(settlement.expenseBeginDate),
    expenseEndDate: Number(settlement.expenseEndDate),
    incomeBeginDate: Number(settlement.incomeBeginDate),
    incomeEndDate: Number(settlement.incomeEndDate)
  }
  return [null, result]
}

/**
 * 某一分类的原始支出。手机和电脑概览点分类都走这里。金额是记账原金额。
 * @param query 查询参数，memberId 为空表示全部；belongExact 为真时按精确归属组合筛
 * @param userId 当前用户
 * @returns 失败文案或明细
 */
export const getCategoryRecords = async (
  query: CategoryRecordsInput,
  userId: string | null | undefined
): Promise<[string | null, null] | [null, CategoryRecordsResult]> => {
  const billId = String(query.billId || '')
  const costTypeId = String(query.costTypeId || '')
  if (!costTypeId) return ['分类不能为空', null]
  const [rangeErr, range] = parseRange(String(query.beginDate || ''), String(query.endDate || ''))
  if (rangeErr || !range) return [rangeErr, null]

  const belongExact = query.belongExact === true
  const exactIds = Array.isArray(query.belongUserIds) ? query.belongUserIds : []
  const memberId = belongExact ? '' : query.memberId ? String(query.memberId) : ''
  if (belongExact) {
    if (exactIds.some((id) => typeof id !== 'string' || id === '')) return ['归属人列表无效', null]
    if (new Set(exactIds).size !== exactIds.length) return ['归属人列表无效', null]
  }
  const [settleErr, settlement] = await getSettlement(
    { billId, beginDate: range.begin, endDate: range.end, cumulativeIncome: false },
    userId
  )
  if (!settlement || typeof settlement === 'string') return [settleErr, null]
  const memberNames = new Map<string, string>(
    (settlement.members || []).map((member) => [String(member.userId || ''), String(member.name || '')])
  )
  if (belongExact) {
    if (exactIds.some((id) => !memberNames.has(id))) return ['归属人不是该账本成员', null]
  } else if (memberId && !memberNames.has(memberId)) {
    return ['归属人不是该账本成员', null]
  }

  const rows = await db
    .select({
      id: transactions.id,
      date: transactions.date,
      money: transactions.money,
      remark: transactions.remark,
      userId: transactions.userId,
      belongUserId: transactions.belongUserId,
      belongUserName: transactions.belongUserName
    })
    .from(transactions)
    .where(and(
      eq(transactions.billId, billId),
      gte(transactions.date, range.begin),
      lte(transactions.date, range.end),
      eq(transactions.isDel, false),
      eq(transactions.costTypeId, costTypeId),
      eq(transactions.type, 1),
      unreimbursed()
    ))

  const matched = rows.filter((row) => {
    if (belongExact) return sameBelongIds(splitBelongIds(row.belongUserId), exactIds)
    return !memberId || touchesMember(row.belongUserId, memberId)
  })
  matched.sort((left, right) => {
    const byDate = Number(right.date) - Number(left.date)
    if (byDate !== 0) return byDate
    return String(right.id).localeCompare(String(left.id))
  })

  const outsiderIds = [
    ...new Set(matched.map((row) => String(row.userId || '')).filter((id) => id && !memberNames.has(id)))
  ]
  const outsiderUsers = outsiderIds.length
    ? await db
        .select({ id: users.id, nickName: users.nickName })
        .from(users)
        .where(inArray(users.id, outsiderIds))
    : []
  const outsiderNames = new Map<string, string>(outsiderUsers.map((item) => [item.id || '', item.nickName || '']))

  const result: CategoryRecordsResult = {
    total: matched.length,
    records: matched.map((row) => ({
      id: String(row.id || ''),
      date: dayjs(Number(row.date)).format('YYYY-MM-DD'),
      payerName: payerNameOf(row.userId, memberNames, outsiderNames),
      belongName: row.belongUserName ? String(row.belongUserName) : '全部',
      money: Number(row.money) || 0,
      remark: row.remark ? String(row.remark) : ''
    }))
  }
  return [null, result]
}

