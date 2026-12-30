import type { TransactionRecord } from '../../types/entities'
import type {
  AnnualCategory,
  AnnualMember,
  AnnualMonth,
  AnnualReportInput,
  AnnualReportResult,
  AnnualYoy,
  AnnualYoyItem
} from './types'
import dayjs from 'dayjs'
import { readBillRole } from '../access'
import { loadCatalogNameEnMap, resolveCatalogNameEn, type CatalogNameEntry } from '../catalog'
import type { Locale } from '../../http/locale'
import { countsAsExpense } from '../budget/spend'
import { loadYearBudget } from '../budget'
import { fixMoney } from '../../utils/money'
import { clockInTimeZone, currentYearInTimeZone, DEFAULT_TIMEZONE } from '../../utils/timezone'
import { buildInsights } from './insights'
import { isInvestCost } from './invest'
import { loadYearRows } from './query-service'
import { getSettlement } from './settlement-route'

/** 年度回顾可选年份的下限 */
export const MIN_REPORT_YEAR = 1900
/** 年度回顾可选年份的上限 */
export const MAX_REPORT_YEAR = 2100
/** 响应里固定附带的时区说明 */
const TIMEZONE_NOTE = '该时区只用于判断今年，不改变已记账的归属年'

/** 一笔计入总支出的流水，供异常月取样 */
export interface ExpenseSample {
  /** 记账时间戳，毫秒 */
  date: number
  /** 支出类型编号，用来排除投资 */
  costTypeId: string
  /** 支出类型名称 */
  typeName: string
  /** 支出类型英文默认名 */
  typeNameEn?: string | null
  /** 金额，单位元 */
  money: number
}

/** 某一自然年汇总后的读数。金额均已保留两位 */
interface YearFacts {
  /** 该年是否有任何未删除的记账 */
  hasRecords: boolean
  totalExpense: number
  investCost: number
  totalConsumption: number
  totalIncome: number
  /** 分类金额，键是支出类型编号 */
  categories: Map<string, { name: string; money: number }>
  months: AnnualMonth[]
  expenseRows: ExpenseSample[]
}

/**
 * 判断年份是否为 1900 至 2100 之间的四位整数。
 * @param year 待检查的年份
 * @returns 合法返回 true
 */
export const isValidReportYear = (year: unknown): year is number =>
  typeof year === 'number' && Number.isInteger(year) && year >= MIN_REPORT_YEAR && year <= MAX_REPORT_YEAR

/**
 * 把一年的流水汇总成总量、分类和十二个月。
 * 总投资只认类型编号 1015，总消费为总支出减总投资，总收入为类型不是支出的流水合计。
 * @param rows 该年未删除的流水
 * @returns 该年汇总读数
 */
const buildYearFacts = (rows: TransactionRecord[]): YearFacts => {
  const categoryRaw = new Map<string, { name: string; money: number }>()
  const monthRaw = Array.from({ length: 12 }, () => ({ expense: 0, invest: 0, income: 0 }))
  const expenseRows: ExpenseSample[] = []
  let incomeRaw = 0

  rows.forEach((row) => {
    const money = Number(row.money) || 0
    const month = dayjs(Number(row.date)).month()
    if (countsAsExpense(row.type, row.reimbursement)) {
      const id = String(row.costTypeId || '')
      const name = String(row.costTypeName || '未分类')
      const bucket = categoryRaw.get(id)
      if (bucket) bucket.money += money
      else categoryRaw.set(id, { name, money })
      monthRaw[month].expense += money
      if (isInvestCost(id)) monthRaw[month].invest += money
      expenseRows.push({ date: Number(row.date), costTypeId: id, typeName: name, money })
    }
    if (Number(row.type) !== 1) {
      incomeRaw += money
      monthRaw[month].income += money
    }
  })

  const categories = new Map<string, { name: string; money: number }>()
  categoryRaw.forEach((item, id) => categories.set(id, { name: item.name, money: fixMoney(item.money) }))
  const totalExpense = fixMoney(Array.from(categories.values()).reduce((sum, item) => sum + item.money, 0))
  const investCost = fixMoney(categories.get('1015')?.money ?? 0)
  const months: AnnualMonth[] = monthRaw.map((item, index) => {
    const monthExpense = fixMoney(item.expense)
    const monthInvest = fixMoney(item.invest)
    return {
      month: index + 1,
      totalExpense: monthExpense,
      investCost: monthInvest,
      totalConsumption: fixMoney(monthExpense - monthInvest),
      totalIncome: fixMoney(item.income)
    }
  })

  return {
    hasRecords: rows.length > 0,
    totalExpense,
    investCost,
    totalConsumption: fixMoney(totalExpense - investCost),
    totalIncome: fixMoney(incomeRaw),
    categories,
    months,
    expenseRows
  }
}

/**
 * 计算一个总量相对上一年的同比。
 * 上一年没有任何记账时差额和比率都为空；上一年该项不大于 0 时只给差额。
 * @param current 所选年的金额
 * @param previous 上一年的金额
 * @param comparable 上一年是否有任何未删除记账
 * @returns 差额和比率
 */
const buildYoyItem = (current: number, previous: number, comparable: boolean): AnnualYoyItem => {
  if (!comparable) return { delta: null, ratio: null }
  const delta = fixMoney(current - previous)
  if (!(previous > 0)) return { delta, ratio: null }
  return { delta, ratio: Number(((current - previous) / previous).toFixed(4)) }
}

/**
 * 合并所选年与上一年的分类，计算占比和占比差。
 * 只在上一年出现的分类保留，当年金额为 0。上一年没有记账或总支出为 0 时占比差为空。
 * @param current 所选年汇总
 * @param previous 上一年汇总
 * @returns 按金额从高到低的分类
 */
const buildCategories = (
  current: YearFacts,
  previous: YearFacts,
  costNameEnMap?: Map<string, CatalogNameEntry>
): AnnualCategory[] => {
  const shareComparable = previous.hasRecords && previous.totalExpense > 0 && current.totalExpense > 0
  const ids = new Set<string>([...current.categories.keys(), ...previous.categories.keys()])
  const list: AnnualCategory[] = []
  ids.forEach((id) => {
    const now = current.categories.get(id)
    const before = previous.categories.get(id)
    const name = now?.name ?? before?.name ?? '未分类'
    const money = now?.money ?? 0
    const shareRaw = current.totalExpense > 0 ? (money / current.totalExpense) * 100 : 0
    const prevShareRaw = previous.totalExpense > 0 ? ((before?.money ?? 0) / previous.totalExpense) * 100 : 0
    list.push({
      costTypeId: id,
      name,
      nameEn: costNameEnMap ? resolveCatalogNameEn(costNameEnMap, id, name) : null,
      money,
      share: fixMoney(shareRaw),
      shareDelta: shareComparable ? fixMoney(shareRaw - prevShareRaw) : null,
      invest: isInvestCost(id),
      // 与顶部总量同比用同一个计算函数，上一年没有记账时都为空
      yoy: buildYoyItem(money, before?.money ?? 0, previous.hasRecords),
      previousMoney: previous.hasRecords ? (before?.money ?? 0) : null
    })
  })
  return list.sort((a, b) => b.money - a.money || Number(a.costTypeId) - Number(b.costTypeId))
}

/**
 * 读取所选自然年已保存的分账结果，一名成员一行。
 * 直接复用现有分账：整年、不开累计收入、数量只用已保存的年度配置。
 * @param billId 账本编号
 * @param year 所选年
 * @param userId 当前用户
 * @returns 失败文案或成员负担
 */
const loadMembers = async (
  billId: string,
  year: number,
  userId: string | null | undefined
): Promise<[string, null] | [null, AnnualMember[]]> => {
  const begin = dayjs().year(year).startOf('year').valueOf()
  const end = dayjs().year(year).endOf('year').valueOf()
  const [err, settlement] = await getSettlement({ billId, beginDate: begin, endDate: end, cumulativeIncome: false }, userId)
  if (!settlement) return [err || '查询失败', null]
  const members = (settlement.members || []).map((item) => ({
    userId: String(item.userId || ''),
    name: String(item.name || ''),
    income: fixMoney(item.income),
    paid: fixMoney(item.paid),
    borne: fixMoney(item.borne),
    net: fixMoney(item.net)
  }))
  return [null, members]
}

/**
 * 查询所选自然年的年度回顾。
 * 只含所选年，不含近五年序列。年界按进程东八区的自然年，请求时区只用来判断今年。
 * @param data 入参。year 缺省时按时区取今年，年份合法性由调用方先校验
 * @param userId 当前用户
 * @returns 失败文案或年度回顾
 */
export const getAnnualReport = async (
  data: AnnualReportInput,
  userId?: string | null,
  locale: Locale = 'zh-CN'
): Promise<[string, null] | [null, AnnualReportResult]> => {
  const billId = data.billId
  if (!billId) return ['账本id不能为空', null]
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') return ['不是该账本成员', null]

  const timezone = data.timezone || DEFAULT_TIMEZONE
  const year = data.year ?? currentYearInTimeZone(timezone)
  if (!isValidReportYear(year)) return ['年份不正确', null]

  const [currentRows, previousRows, nameEnMap] = await Promise.all([
    loadYearRows(billId, year),
    loadYearRows(billId, year - 1),
    loadCatalogNameEnMap(billId)
  ])
  const current = buildYearFacts(currentRows)
  const previous = buildYearFacts(previousRows)
  const comparable = previous.hasRecords

  const [memberErr, members] = await loadMembers(billId, year, userId)
  if (!members) return [memberErr || '查询失败', null]

  const yoy: AnnualYoy = {
    totalExpense: buildYoyItem(current.totalExpense, previous.totalExpense, comparable),
    investCost: buildYoyItem(current.investCost, previous.investCost, comparable),
    totalConsumption: buildYoyItem(current.totalConsumption, previous.totalConsumption, comparable),
    totalIncome: buildYoyItem(current.totalIncome, previous.totalIncome, comparable)
  }
  const categories = buildCategories(current, previous, nameEnMap.cost)
  const budget = await loadYearBudget(billId, year)

  const result: AnnualReportResult = {
    year,
    timezone,
    timezoneNote: TIMEZONE_NOTE,
    totalExpense: current.totalExpense,
    investCost: current.investCost,
    totalConsumption: current.totalConsumption,
    totalIncome: current.totalIncome,
    surplus: fixMoney(current.totalIncome - current.totalConsumption),
    yoy,
    categories,
    members,
    months: current.months,
    insights: []
  }
  result.insights = buildInsights({
    report: result,
    expenseRows: current.expenseRows.map((row) => ({
      ...row,
      typeNameEn: resolveCatalogNameEn(nameEnMap.cost, row.costTypeId, row.typeName)
    })),
    budgetDetails: budget?.details ?? [],
    previous: {
      hasRecords: previous.hasRecords,
      totalIncome: previous.totalIncome,
      totalConsumption: previous.totalConsumption,
      months: previous.months
    },
    clock: clockInTimeZone(timezone),
    currentHasRecords: currentRows.length > 0,
    locale
  })
  return [null, result]
}

