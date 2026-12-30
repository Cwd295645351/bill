import type { BillUserRecord, OverviewRuleRecord, OverviewRuleYearRecord, TransactionRecord } from '../../types/entities'
import type {
  BalanceBelongCost,
  BalanceCostTypeByBelong,
  BalanceRangeInput,
  BalanceRangeResult,
  FiveYearCostInput,
  FiveYearCostResult
} from './types'
import { and, asc, eq, gte, lte } from 'drizzle-orm'
import { billOverviewRules, billOverviewRuleYears, billUsers, db, transactions } from '../../database'
import dayjs from 'dayjs'
import { buildSettlement } from './settlement'
import { readBillRole } from '../access'
import { loadCatalogNameEnMap, resolveCatalogNameEn } from '../catalog'
import { loadOrderedMembers, PUBLIC_BELONG_NAME, splitBelongIds, toBelongResponse } from '../transaction'


import { batchDeal } from './settlement-route'
import { fixMoney } from '../../utils/money'
import { countsAsExpense } from '../budget/spend'
import { isInvestCost } from './invest'

interface RankItem {
  type?: string | number | null
  name?: string | null
  nameEn?: string | null
  money: number
  belongUserId?: string | null
  belongUserName?: string | null
  userId?: string | null
}

interface BelongTypeGroup {
  belongKey: string
  belongUserName: string
  slices: Map<string, { costTypeId: string; name: string; money: number }>
}

/** 成员序号。已离开账本的 id 排在当前成员之后 */
const memberOrderIndex = (id: string, memberIndex: Map<string, number>) =>
  memberIndex.has(id) ? memberIndex.get(id)! : memberIndex.size + 1

/**
 * 堆叠层顺序：公共全部 → 单人（成员序）→ 多人（人数少的在前，同人数按成员序）
 */
const compareBelongKeys = (leftKey: string, rightKey: string, memberIndex: Map<string, number>) => {
  const leftIds = splitBelongIds(leftKey)
  const rightIds = splitBelongIds(rightKey)
  const kind = (ids: string[]) => (ids.length === 0 ? 0 : ids.length === 1 ? 1 : 2)
  const leftKind = kind(leftIds)
  const rightKind = kind(rightIds)
  if (leftKind !== rightKind) return leftKind - rightKind
  if (leftKind === 1) return memberOrderIndex(leftIds[0], memberIndex) - memberOrderIndex(rightIds[0], memberIndex)
  if (leftKind === 2) {
    if (leftIds.length !== rightIds.length) return leftIds.length - rightIds.length
    for (let i = 0; i < leftIds.length; i++) {
      const delta = memberOrderIndex(leftIds[i], memberIndex) - memberOrderIndex(rightIds[i], memberIndex)
      if (delta) return delta
    }
  }
  return 0
}

// 查询收支和各归属人概况
export const getBlance = async (
  data: BalanceRangeInput,
  userId?: string | null | undefined
): Promise<[string, null] | [null, BalanceRangeResult]> => {
  const member = await readBillRole(userId, data.billId)
  if (member.kind !== 'member') return ['不是该账本成员', null]
  const [res, members, nameEnMap] = await Promise.all([
    db
      .select({
        type: transactions.type,
        money: transactions.money,
        belongUserId: transactions.belongUserId,
        costTypeId: transactions.costTypeId,
        costTypeName: transactions.costTypeName,
        belongUserName: transactions.belongUserName,
        userId: transactions.userId,
        reimbursement: transactions.reimbursement
      })
      .from(transactions)
      .where(and(
        eq(transactions.billId, data.billId),
        gte(transactions.date, data.beginDate),
        lte(transactions.date, data.endDate),
        eq(transactions.isDel, false)
      )),
    loadOrderedMembers(data.billId),
    loadCatalogNameEnMap(data.billId)
  ])
  let totalCost = 0,
    totalIncomes = 0,
    investCost = 0,
    belongUserCosts: RankItem[] = [],
    costTypeRank: Record<string, RankItem[]> = {}
  const belongTypeGroups = new Map<string, BelongTypeGroup>()
  res.forEach((item) => {
    const money = Number(item.money)
    const expense = countsAsExpense(item.type, item.reimbursement)
    const income = Number(item.type) === 2
    if (!expense && !income) return
    if (expense) {
      totalCost += money
      if (isInvestCost(item.costTypeId)) {
        investCost += money
      }
    } else {
      totalIncomes += money
    }
    // 统计各个归属人收支金额
    const user = belongUserCosts.find((ite) => ite.type === item.type && ite.belongUserId === item.belongUserId && ite.userId === item.userId)
    if (user) {
      user.money = (user.money || 0) + money
    } else {
      belongUserCosts.push({
        type: item.type,
        belongUserId: item.belongUserId,
        belongUserName: item.belongUserName,
        userId: item.userId,
        money
      })
    }

    if (expense) {
      const belongName = String(item.belongUserName)
      if (costTypeRank[belongName]) {
        // 有对应归属人类型
        const costType = costTypeRank[belongName].find((ite) => ite.type === item.costTypeId)
        if (costType) {
          costType.money += money
        } else {
          costTypeRank[belongName].push({ type: item.costTypeId, name: item.costTypeName, money })
        }
      } else {
        costTypeRank[belongName] = [
          {
            type: item.costTypeId,
            name: item.costTypeName,
            money
          }
        ]
      }
      const belongKey = item.belongUserId == null ? '' : String(item.belongUserId)
      let group = belongTypeGroups.get(belongKey)
      if (!group) {
        group = {
          belongKey,
          belongUserName: item.belongUserName ? String(item.belongUserName) : PUBLIC_BELONG_NAME,
          slices: new Map()
        }
        belongTypeGroups.set(belongKey, group)
      }
      const costTypeId = String(item.costTypeId || '')
      const slice = group.slices.get(costTypeId)
      if (slice) {
        slice.money += money
      } else {
        group.slices.set(costTypeId, {
          costTypeId,
          name: String(item.costTypeName || ''),
          money
        })
      }
    }
  })

  const belongCosts: BalanceBelongCost[] = belongUserCosts.map((item) => {
    const response = toBelongResponse({ ...item, money: fixMoney(item.money) })
    return {
      type: response.type,
      belongUserName: response.belongUserName,
      userId: response.userId,
      money: fixMoney(item.money),
      belongUserIds: response.belongUserIds
    }
  })
  Object.keys(costTypeRank).forEach((key) => {
    costTypeRank[key].forEach((item) => {
      item.money = fixMoney(item.money)
      item.nameEn = resolveCatalogNameEn(nameEnMap.cost, item.type != null ? String(item.type) : null, item.name)
    })
  })

  const memberIndex = new Map(members.map((item, index) => [item.userId, index]))
  const costTypeByBelong: BalanceCostTypeByBelong[] = [...belongTypeGroups.values()]
    .sort((left, right) => compareBelongKeys(left.belongKey, right.belongKey, memberIndex))
    .map((group) => ({
      belongUserIds: splitBelongIds(group.belongKey),
      belongUserName: group.belongUserName || PUBLIC_BELONG_NAME,
      slices: [...group.slices.values()].map((slice) => ({
        costTypeId: slice.costTypeId,
        name: slice.name,
        nameEn: resolveCatalogNameEn(nameEnMap.cost, slice.costTypeId, slice.name),
        money: fixMoney(slice.money)
      }))
    }))

  // 总消费用已舍入的总支出和总投资相减，与手机概览原先的取值一致
  const roundedTotalCost = fixMoney(totalCost)
  const roundedInvestCost = fixMoney(investCost)
  const result: BalanceRangeResult = {
    totalCost: roundedTotalCost,
    totalIncomes: fixMoney(totalIncomes),
    investCost: roundedInvestCost,
    consumptionCost: fixMoney(roundedTotalCost - roundedInvestCost),
    belongUserCosts: belongCosts,
    costTypeRank,
    costTypeByBelong
  }

  if (res) return [null, result]
  else return ['查询失败', null]
}

/** 一年的收支分组。datas 只放该年计入支出的流水 */
interface YearGroupInput {
  name: string
  datas?: TransactionRecord[]
  totalIncome: number
  memberIncomes: Record<string, number>
  memberExpenses: Record<string, number>
}

/** 送进分账的一条规则。名称留在这里，计算不读它 */
interface SettlementRuleInput {
  id: string
  name: string
  ruleType: string
  unitPrice?: number | null
  costTypeId?: string | null
}

/**
 * 读取某账本某一自然年内未删除的全部流水。
 * 年界用进程东八区的 dayjs，近五年趋势与年度回顾共用这一份读数。
 * @param billId 账本编号
 * @param year 四位公历年
 * @returns 该年未删除的流水
 */
export const loadYearRows = async (billId: string, year: number): Promise<TransactionRecord[]> => {
  const beginDate = dayjs().year(year).startOf('year').valueOf()
  const endDate = dayjs().year(year).endOf('year').valueOf()
  return (await db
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
      reimbursement: transactions.reimbursement
    })
    .from(transactions)
    .where(and(
      eq(transactions.billId, billId),
      gte(transactions.date, beginDate),
      lte(transactions.date, endDate),
      eq(transactions.isDel, false)
    ))) as TransactionRecord[]
}

// 查询近五年的收支概况与支出类型
export const getCosts = async (
  data: FiveYearCostInput,
  userId?: string | null
): Promise<[string, null] | [null, FiveYearCostResult]> => {
  const billId = data.billId
  if (!billId) return ['账本id不能为空', null]
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') return ['不是该账本成员', null]

  const billUserRows = (await db
    .select()
    .from(billUsers)
    .where(eq(billUsers.billId, billId))
    .orderBy(asc(billUsers.id))) as BillUserRecord[]
  const enabledRules = (await db
    .select()
    .from(billOverviewRules)
    .where(and(eq(billOverviewRules.billId, billId), eq(billOverviewRules.enabled, true)))) as OverviewRuleRecord[]
  const memberList = billUserRows.map((u) => ({
    userId: String(u.userId || ''),
    name: String(u.userName || '')
  }))

  const now = dayjs()
  const years: string[] = []
  for (let i = 0; i < 5; i++) {
    years.push(now.subtract(i, 'year').format('YYYY'))
  }

  const groups: YearGroupInput[] = []

  for (const yearStr of years) {
    const yearNum = Number(yearStr)
    const txRows = await loadYearRows(billId, yearNum)

    const expenseRows = txRows.filter((r) => countsAsExpense(r.type, r.reimbursement))
    const totalIncome = fixMoney(
      txRows
        .filter((r) => Number(r.type) !== 1)
        .reduce((sum, r) => sum + Number(r.money || 0), 0)
    )

    // 查询该年保存的数量型规则
    const savedYears = (await db
      .select()
      .from(billOverviewRuleYears)
      .where(and(eq(billOverviewRuleYears.billId, billId), eq(billOverviewRuleYears.year, yearNum)))) as OverviewRuleYearRecord[]
    const savedMap = new Map<string, { quantity: number; belongUserId: string }>()
    savedYears.forEach((item) => {
      savedMap.set(String(item.ruleId), {
        quantity: Number(item.quantity) || 0,
        belongUserId: item.belongUserId ? String(item.belongUserId) : ''
      })
    })

    const quantityInputs = enabledRules
      .filter((r) => r.ruleType === 'quantity')
      .map((r) => {
        const saved = savedMap.get(String(r.id))
        return {
          ruleId: String(r.id),
          quantity: saved ? saved.quantity : 0,
          belongUserId: saved ? saved.belongUserId : ''
        }
      })

    const settlement = buildSettlement({
      members: memberList,
      rules: enabledRules.map(
        (r): SettlementRuleInput => ({
          id: String(r.id),
          name: r.name,
          ruleType: r.ruleType,
          unitPrice: r.unitPrice,
          costTypeId: r.costTypeId
        })
      ),
      quantityInputs,
      transactions: txRows.map((r) => ({
        type: r.type,
        money: r.money,
        userId: r.userId,
        belongUserId: r.belongUserId,
        belongUserName: r.belongUserName,
        costTypeId: r.costTypeId,
        costTypeName: r.costTypeName,
        reimbursement: r.reimbursement
      }))
    })

    const memberIncomes: Record<string, number> = {}
    const memberExpenses: Record<string, number> = {}
    settlement.members.forEach((m) => {
      memberIncomes[m.name] = Number(m.income) || 0
      memberExpenses[m.name] = Number(m.borne) || 0
    })

    groups.push({
      name: yearStr,
      datas: expenseRows,
      totalIncome,
      memberIncomes,
      memberExpenses
    })
  }

  const nameEnMap = await loadCatalogNameEnMap(data.billId)
  const result = batchDeal(groups, memberList, nameEnMap.cost)
  return [null, result]
}

