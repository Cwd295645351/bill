import type { BillUserRecord, OverviewRuleRecord, OverviewRuleYearRecord, TransactionRecord, UserRecord } from '../../types/entities'
import type { Locale } from '../../http/locale'
import type { FiveYearCostResult, SettlementInput, SettlementResult } from './types'
import { and, asc, eq, gte, inArray, lte } from 'drizzle-orm'
import { billOverviewRules, billOverviewRuleYears, billUsers, db, transactions, users } from '../../database'
import dayjs from 'dayjs'
import { buildSettlement, mergeSettlementResults, withoutParties } from './settlement'
import { readBillRole } from '../access'
import { loadCatalogNameEnMap, resolveCatalogNameEn } from '../catalog'
import { fixMoney } from '../../utils/money'
import { INVEST_COST_TYPE_ID } from './invest'

/** 一年的支出分组。datas 只放该年计入支出的流水 */
interface YearGroupInput {
  name: string
  datas?: TransactionRecord[]
  totalIncome: number
  memberIncomes: Record<string, number>
  memberExpenses: Record<string, number>
}

/** 数量型规则输入。数量未填、为空字符串时按 0 */
interface QuantityInput {
  ruleId?: string
  quantity?: number | string | null
  belongUserId?: string
}

/** 送进分账的一条规则。名称留在这里，计算不读它 */
interface SettlementRuleInput {
  id: string
  name: string
  ruleType: string
  unitPrice?: number | null
  costTypeId?: string | null
}

/** 分摊行。在流水上补付款人姓名后送进分账 */
interface SettlementLine {
  id: string
  type: number
  money: number
  userId: string
  payerName: string
  belongUserId?: string | null
  belongUserName?: string | null
  costTypeId?: string | null
  costTypeName?: string | null
  reimbursement?: number | null
}

export const batchDeal = (
  groups: YearGroupInput[],
  members: { userId: string; name: string }[],
  costNameEnMap?: Parameters<typeof resolveCatalogNameEn>[0]
): FiveYearCostResult => {
  // 对一年的支出数据进行汇总
  const deal = (rows: TransactionRecord[] | undefined) => {
    const map = new Map<string, { id: string; name: string; value: number }>()
    ;(rows || []).forEach((item) => {
      const money = Number(item.money) || 0
      const id = String(item.costTypeId || '')
      const name = String(item.costTypeName || '未分类')
      if (map.has(id)) {
        map.get(id)!.value += money
      } else {
        map.set(id, { id, name, value: money })
      }
    })
    return map
  }

  // 汇总所有年份出现过的支出类型
  const allTypes = new Map<string, string>()
  const yearlyMaps = groups.map((g) => {
    const map = deal(g.datas)
    map.forEach((item, id) => {
      if (!allTypes.has(id)) {
        allTypes.set(id, item.name)
      }
    })
    return map
  })

  // 按 costTypeId 升序排序
  const sortedTypeIds = Array.from(allTypes.keys()).sort((a, b) => Number(a) - Number(b))
  const typeNames = sortedTypeIds.map((id) => allTypes.get(id) || '')
  const typeEn = sortedTypeIds.map((id) => resolveCatalogNameEn(costNameEnMap || new Map(), id, allTypes.get(id)))

  const datas = groups.map((g, idx) => {
    const map = yearlyMaps[idx]
    const values = sortedTypeIds.map((id) => {
      const item = map.get(id)
      return item ? fixMoney(item.value) : 0
    })
    const total = fixMoney(values.reduce((sum, value) => sum + Number(value), 0))
    const investIndex = sortedTypeIds.indexOf(INVEST_COST_TYPE_ID)
    const investCost = investIndex === -1 ? 0 : Number(values[investIndex])
    return {
      name: g.name,
      datas: values,
      total,
      investCost,
      consumption: fixMoney(total - investCost),
      totalIncome: g.totalIncome,
      memberIncomes: g.memberIncomes,
      memberExpenses: g.memberExpenses
    }
  })

  return {
    type: typeNames,
    typeEn,
    members,
    datas
  }
}

/**
 * 校验数量规则输入。通过时返回归一化后的数组。
 * 未出现在请求里的已启用数量规则按数量 0。
 */
const normalizeQuantityInputs = (
  rawInputs: QuantityInput[] | null | undefined,
  enabledRules: OverviewRuleRecord[],
  memberIds: Set<string>
): [string | null, { ruleId: string; quantity: number; belongUserId: string }[] | null] => {
  const inputs = Array.isArray(rawInputs) ? rawInputs : []
  const quantityRules = enabledRules.filter((rule) => rule.ruleType === 'quantity')
  const ruleById = new Map<string, OverviewRuleRecord>(quantityRules.map((rule) => [rule.id || '', rule]))
  const seen = new Set()
  const normalized: { ruleId: string; quantity: number; belongUserId: string }[] = []
  for (const input of inputs) {
    const ruleId = input && input.ruleId
    const rule = ruleId ? ruleById.get(ruleId) : undefined
    if (!ruleId || !rule) return ['数量规则不存在或未启用', null]
    if (seen.has(ruleId)) continue
    seen.add(ruleId)
    const rawQty = input.quantity
    const quantity = rawQty === undefined || rawQty === null || rawQty === '' ? 0 : Number(rawQty)
    if (!Number.isFinite(quantity) || quantity < 0) return [`${rule.name}数量不能为负`, null]
    const belongUserId = input.belongUserId || ''
    if (quantity > 0 && !belongUserId) return ['归属人不是该账本成员', null]
    // 归属人已离开账本时，不中断结算。扣减只作用于当前成员，这条数量本轮不扣，已保存的年度数量不动
    if (quantity > 0 && !memberIds.has(belongUserId)) {
      normalized.push({ ruleId, quantity: 0, belongUserId: '' })
      continue
    }
    normalized.push({ ruleId, quantity, belongUserId })
  }
  quantityRules.forEach((rule) => {
    if (rule.id && !seen.has(rule.id)) normalized.push({ ruleId: rule.id, quantity: 0, belongUserId: '' })
  })
  return [null, normalized]
}

/** 多人分账。不改总支出等汇总口径 */
export const getSettlement = async (
  data: SettlementInput,
  userId: string | null | undefined,
  locale: Locale = 'zh-CN'
): Promise<[string, null] | [null, SettlementResult]> => {
  const member = await readBillRole(userId, data.billId)
  if (member.kind !== 'member') return ['不是该账本成员', null]

  const billUserRows = (await db
    .select()
    .from(billUsers)
    .where(eq(billUsers.billId, data.billId))
    .orderBy(asc(billUsers.id))) as BillUserRecord[]
  const enabledRules = (await db
    .select()
    .from(billOverviewRules)
    .where(and(eq(billOverviewRules.billId, data.billId), eq(billOverviewRules.enabled, true)))) as OverviewRuleRecord[]
  const memberIds = new Set<string>()
  for (const item of billUserRows) {
    if (typeof item.userId === 'string' && item.userId) memberIds.add(item.userId)
  }

  const beginTs = Number(data.beginDate)
  const endTs = Number(data.endDate)
  const cumulativeIncome = data.cumulativeIncome === true
  const expenseBeginDate = beginTs
  const expenseEndDate = endTs
  const sameCalendarYear = dayjs(beginTs).year() === dayjs(endTs).year()
  if (cumulativeIncome && !sameCalendarYear) return ['跨年时不能按累计收入分', null]
  /** 收入开始取支出开始日所在自然年的 1 月 1 日。与 yearSegments 使用同一个 dayjs */
  const incomeBeginDate = cumulativeIncome ? dayjs(beginTs).startOf('year').valueOf() : beginTs
  const incomeEndDate = endTs
  const rangesDiffer = incomeBeginDate !== expenseBeginDate || incomeEndDate !== expenseEndDate
  const segments = rangesDiffer
    ? [{ year: dayjs(beginTs).year(), begin: incomeBeginDate, end: incomeEndDate }]
    : yearSegments(beginTs, endTs)
  const years = [...new Set(segments.map((segment) => segment.year))]
  const savedYears = (years.length
    ? await db
        .select()
        .from(billOverviewRuleYears)
        .where(and(eq(billOverviewRuleYears.billId, data.billId), inArray(billOverviewRuleYears.year, years)))
    : []) as OverviewRuleYearRecord[]
  const savedByYear = new Map<number, Map<string, { quantity: number; belongUserId: string }>>()
  savedYears.forEach((item) => {
    const year = Number(item.year)
    const bucket = savedByYear.get(year) || new Map<string, { quantity: number; belongUserId: string }>()
    bucket.set(String(item.ruleId), {
      quantity: Number(item.quantity) || 0,
      belongUserId: item.belongUserId ? String(item.belongUserId) : ''
    })
    savedByYear.set(year, bucket)
  })

  const queryBegin = rangesDiffer ? incomeBeginDate : beginTs
  const queryEnd = rangesDiffer ? incomeEndDate : endTs
  const rows = (await db
    .select({
      id: transactions.id,
      billId: transactions.billId,
      userId: transactions.userId,
      date: transactions.date,
      type: transactions.type,
      money: transactions.money,
      isDel: transactions.isDel,
      belongUserId: transactions.belongUserId,
      costTypeId: transactions.costTypeId,
      costTypeName: transactions.costTypeName,
      belongUserName: transactions.belongUserName,
      remark: transactions.remark,
      reimbursement: transactions.reimbursement
    })
    .from(transactions)
    .where(and(
      eq(transactions.billId, data.billId),
      gte(transactions.date, queryBegin),
      lte(transactions.date, queryEnd),
      eq(transactions.isDel, false)
    ))) as TransactionRecord[]

  const outsiderIds = [
    ...new Set(
      rows.map((row) => row.userId).filter((id): id is string => !!id && !memberIds.has(id))
    )
  ]
  const outsiderUsers = (outsiderIds.length
    ? await db.select({ id: users.id, nickName: users.nickName }).from(users).where(inArray(users.id, outsiderIds))
    : []) as UserRecord[]
  const outsiderNames = new Map<string, string>(outsiderUsers.map((item) => [item.id || '', item.nickName || '']))
  const memberNames = new Map<string, string>(billUserRows.map((item) => [item.userId || '', item.userName || '']))
  const members = billUserRows.map((item) => ({ userId: String(item.userId || ''), name: String(item.userName || '') }))
  const rules = enabledRules.map(
    (item): SettlementRuleInput => ({
      id: String(item.id || ''),
      name: item.name,
      ruleType: item.ruleType,
      unitPrice: item.unitPrice,
      costTypeId: item.costTypeId
    })
  )

  const toSettlementRow = (row: TransactionRecord): SettlementLine => ({
    id: row.id,
    type: row.type,
    money: row.money,
    userId: row.userId,
    payerName: memberNames.get(row.userId || '') || outsiderNames.get(row.userId || '') || '未知',
    belongUserId: row.belongUserId,
    belongUserName: row.belongUserName,
    costTypeId: row.costTypeId,
    costTypeName: row.costTypeName,
    reimbursement: row.reimbursement
  })

  const results = []
  if (rangesDiffer) {
    const year = dayjs(beginTs).year()
    const savedYearMap = savedByYear.get(year) || new Map<string, { quantity: number; belongUserId: string }>()
    const rawInputs = enabledRules
      .filter((rule) => rule.ruleType === 'quantity')
      .map((rule) => {
        const saved = savedYearMap.get(String(rule.id))
        return {
          ruleId: rule.id,
          quantity: saved ? saved.quantity : 0,
          belongUserId: saved ? saved.belongUserId : ''
        }
      })
    const [inputErr, quantityInputs] = normalizeQuantityInputs(rawInputs, enabledRules, memberIds)
    if (inputErr) return [inputErr, null]
    const weightRows = rows.filter((row) => {
      const time = Number(row.date)
      return time >= incomeBeginDate && time <= incomeEndDate
    })
    const expenseRows = weightRows.filter((row) => {
      const time = Number(row.date)
      return time >= expenseBeginDate && time <= expenseEndDate
    })
    results.push(
      buildSettlement({
        members,
        rules,
        quantityInputs: quantityInputs || [],
        transactions: expenseRows.map(toSettlementRow),
        weightTransactions: weightRows.map(toSettlementRow),
        locale
      })
    )
  } else {
    for (const segment of segments) {
      const savedYearMap = savedByYear.get(segment.year) || new Map<string, { quantity: number; belongUserId: string }>()
      const rawInputs = enabledRules
        .filter((rule) => rule.ruleType === 'quantity')
        .map((rule) => {
          const saved = savedYearMap.get(String(rule.id))
          return {
            ruleId: rule.id,
            quantity: saved ? saved.quantity : 0,
            belongUserId: saved ? saved.belongUserId : ''
          }
        })
      const [inputErr, quantityInputs] = normalizeQuantityInputs(rawInputs, enabledRules, memberIds)
      if (inputErr) return [inputErr, null]
      const segmentRows = rows.filter((row) => {
        const time = Number(row.date)
        return time >= segment.begin && time <= segment.end
      })
      results.push(
        buildSettlement({
          members,
          rules,
          quantityInputs: quantityInputs || [],
          transactions: segmentRows.map(toSettlementRow),
          locale
        })
      )
    }
  }

  const settled = results.length === 1 ? withoutParties(results[0]) : mergeSettlementResults(members, results, locale)
  const nameEnMap = await loadCatalogNameEnMap(data.billId)
  const attachSliceNameEn = <T extends { costTypeId: string; name: string; nameEn?: string | null }>(slices: T[]) =>
    slices.map((s) => ({
      ...s,
      nameEn: resolveCatalogNameEn(nameEnMap.cost, s.costTypeId, s.name)
    }))
  const pies = {
    all: attachSliceNameEn(settled.pies.all || []),
    members: (settled.pies.members || []).map((m) => ({
      ...m,
      slices: attachSliceNameEn(m.slices || [])
    }))
  }
  return [
    null,
    {
      ...settled,
      pies,
      expenseBeginDate,
      expenseEndDate,
      incomeBeginDate,
      incomeEndDate
    }
  ]
}

/** 按自然年切开闭区间。上一年结束于该年最后一毫秒，下一年从下一毫秒开始 */
const yearSegments = (beginTs: number, endTs: number) => {
  const segments: { year: number; begin: number; end: number }[] = []
  let cursor = beginTs
  while (cursor <= endTs) {
    const end = Math.min(dayjs(cursor).endOf('year').valueOf(), endTs)
    segments.push({ year: dayjs(cursor).year(), begin: cursor, end })
    cursor = end + 1
  }
  return segments
}


