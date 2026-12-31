import { randomUUID } from 'crypto'
import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm'
import {
  billBudgetDetails,
  billBudgets,
  billCostTypes,
  billIncomeTypes,
  billOverviewRules,
  billOverviewRuleYears,
  billPayMethods,
  db,
  transactions,
  type DbTransaction
} from '../../database/index'
import { listMembers } from '../bill'
import { lockBill, readBillRole } from '../access'
import { resolveCatalogNameEn, type CatalogNameEntry } from './name-en'
export { resolveCatalogNameEn, type CatalogNameEntry }
import type {
  CreateCostTypeInput,
  CreatedCostType,
  EditCostTypeInput,
  DeleteCostTypeInput,
  ToggleCostTypeInput,
  CostTypeVisibilityResult,
  CreateIncomeTypeInput,
  CreatedIncomeType,
  EditIncomeTypeInput,
  DeleteIncomeTypeInput,
  ToggleIncomeTypeInput,
  IncomeTypeVisibilityResult,
  CreateOverviewRuleInput,
  OverviewRuleResult,
  EditOverviewRuleInput,
  ToggleOverviewRuleInput,
  OverviewRuleEnabledResult,
  DeleteOverviewRuleInput,
  ListOverviewRuleYearInput,
  OverviewRuleYearResult,
  SaveOverviewRuleYearInput,
  DeleteOverviewRuleYearInput,
  TypeListsResult
} from './types'

/** 数量 × 单价扣减 */
const RULE_TYPE_QUANTITY = 'quantity'
/** 指定支出类型扣减 */
const RULE_TYPE_COST_TYPE = 'cost_type'

/** 沿错误和 cause 查找 PostgreSQL 唯一约束冲突 23505 */
const isDuplicateKey = (err: unknown): boolean => {
  const seen = new Set<unknown>()
  let current: unknown = err
  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current)
    const row = current as { code?: unknown; cause?: unknown }
    if (row.code === '23505') return true
    current = row.cause
  }
  return false
}

/**
 * 重复键仍返回原来的唯一约束说明。
 * 其余错误只回固定中文，原文只打服务端日志。
 */
const failureMessage = (err: unknown, fallback: string) => {
  if (isDuplicateKey(err)) return 'Validation error'
  console.error(err)
  return fallback
}

/** 事务内外共用查询入口。可选事务没有传入时用连接池 */
const clientOf = (tx?: DbTransaction | null) => (tx ?? db) as typeof db

/** 概览规则对外字段 */
interface OverviewRuleRow {
  id: string
  name: string
  ruleType: string
  enabled: boolean
  unitName: string | null
  unitPrice: number | null
  costTypeId: string | null
  sort: number
}

/** 将规则行格式化为前端可用结构 */
const formatOverviewRule = (row: OverviewRuleRow): OverviewRuleResult => ({
  id: row.id,
  name: row.name,
  ruleType: row.ruleType,
  enabled: !!row.enabled,
  unitName: row.unitName || '',
  unitPrice: Number(row.unitPrice || 0),
  costTypeId: row.costTypeId || '',
  sort: Number(row.sort || 0)
})

const overviewRuleColumns = {
  id: billOverviewRules.id,
  name: billOverviewRules.name,
  ruleType: billOverviewRules.ruleType,
  enabled: billOverviewRules.enabled,
  unitName: billOverviewRules.unitName,
  unitPrice: billOverviewRules.unitPrice,
  costTypeId: billOverviewRules.costTypeId,
  sort: billOverviewRules.sort
}

/** 分类编号自然升序：纯数字按数值排（避免 '10' 排在 '2' 前），其余按字典序排在后面 */
const catalogIdOrder = (col: typeof billCostTypes.id | typeof billIncomeTypes.id | typeof billPayMethods.id) => [
  sql`CASE WHEN ${col} ~ '^[0-9]+$' THEN 0 ELSE 1 END`,
  sql`CASE WHEN ${col} ~ '^[0-9]+$' THEN ${col}::bigint ELSE 0 END`,
  asc(col)
]

/** 读取本账本未删除的支出、收入、支付方式。供记账和账本详情使用 */
export interface CatalogNameEnMaps {
  cost: Map<string, CatalogNameEntry>
  income: Map<string, CatalogNameEntry>
  payMethod: Map<string, CatalogNameEntry>
}

/** 批量读取账本分类名称映射（含已软删除行），供流水、预算、概览与年度报告附加英文默认名 */
export async function loadCatalogNameEnMap(
  billId: string | null | undefined,
  tx?: DbTransaction | null
): Promise<CatalogNameEnMaps> {
  const client = clientOf(tx)
  const id = billId || ''
  const [costs, incomes, pays] = await Promise.all([
    client
      .select({ id: billCostTypes.id, name: billCostTypes.name, nameEn: billCostTypes.nameEn })
      .from(billCostTypes)
      .where(eq(billCostTypes.billId, id)),
    client
      .select({ id: billIncomeTypes.id, name: billIncomeTypes.name, nameEn: billIncomeTypes.nameEn })
      .from(billIncomeTypes)
      .where(eq(billIncomeTypes.billId, id)),
    client
      .select({ id: billPayMethods.id, name: billPayMethods.name, nameEn: billPayMethods.nameEn })
      .from(billPayMethods)
      .where(eq(billPayMethods.billId, id))
  ])
  const toMap = (rows: { id: string; name: string; nameEn: string | null }[]) => {
    const map = new Map<string, CatalogNameEntry>()
    for (const row of rows) {
      map.set(String(row.id), { name: String(row.name || ''), nameEn: row.nameEn ?? null })
    }
    return map
  }
  return {
    cost: toMap(costs),
    income: toMap(incomes),
    payMethod: toMap(pays)
  }
}


/** 读取本账本未删除的支出、收入、支付方式。供记账和账本详情使用 */
export async function loadTypeLists(billId: string | null | undefined, tx?: DbTransaction | null): Promise<TypeListsResult> {
  const client = clientOf(tx)
  const id = billId || ''
  const [costTypes, incomesTypes, payMethods] = await Promise.all([
    client
      .select({
        id: billCostTypes.id,
        name: billCostTypes.name,
        nameEn: billCostTypes.nameEn,
        isDel: billCostTypes.isDel,
        hidden: billCostTypes.hidden
      })
      .from(billCostTypes)
      .where(and(eq(billCostTypes.billId, id), eq(billCostTypes.isDel, false)))
      .orderBy(...catalogIdOrder(billCostTypes.id)),
    client
      .select({
        id: billIncomeTypes.id,
        name: billIncomeTypes.name,
        nameEn: billIncomeTypes.nameEn,
        isDel: billIncomeTypes.isDel,
        hidden: billIncomeTypes.hidden
      })
      .from(billIncomeTypes)
      .where(and(eq(billIncomeTypes.billId, id), eq(billIncomeTypes.isDel, false)))
      .orderBy(...catalogIdOrder(billIncomeTypes.id)),
    client
      .select({
        id: billPayMethods.id,
        name: billPayMethods.name,
        nameEn: billPayMethods.nameEn,
        isDel: billPayMethods.isDel
      })
      .from(billPayMethods)
      .where(and(eq(billPayMethods.billId, id), eq(billPayMethods.isDel, false)))
      .orderBy(...catalogIdOrder(billPayMethods.id))
  ])
  return {
    costTypes: costTypes.map((plain) => ({
      id: plain.id,
      name: plain.name,
      nameEn: plain.nameEn ?? null,
      isDel: plain.isDel,
      hidden: plain.hidden
    })),
    incomesTypes: incomesTypes.map((plain) => ({
      id: plain.id,
      name: plain.name,
      nameEn: plain.nameEn ?? null,
      isDel: plain.isDel,
      hidden: plain.hidden
    })),
    payMethods: payMethods.map((plain) => ({
      id: plain.id,
      name: plain.name,
      nameEn: plain.nameEn ?? null,
      isDel: plain.isDel
    }))
  }
}

/** 读取本账本的概览规则，排序与原来的详情一致 */
export async function loadOverviewRules(billId: string | null | undefined, tx?: DbTransaction | null): Promise<OverviewRuleResult[]> {
  const overviewRules = await clientOf(tx)
    .select(overviewRuleColumns)
    .from(billOverviewRules)
    .where(eq(billOverviewRules.billId, billId || ''))
    .orderBy(asc(billOverviewRules.sort), asc(billOverviewRules.name))
  return overviewRules.map((row) => formatOverviewRule(row))
}

const RULE_TYPES = [RULE_TYPE_QUANTITY, RULE_TYPE_COST_TYPE]

/** 检查用户是否为账本成员 */
const checkBillMember = async (billId: string | null | undefined, userId: string | null | undefined) => {
  const role = await readBillRole(userId, billId)
  return role.kind === 'member'
}

/** 创建者才能改。不是成员与不是创建者使用各自的固定说明 */
const creatorDenial = async (
  billId: string | null | undefined,
  userId: string | null | undefined,
  creatorMessage: string
) => {
  const role = await readBillRole(userId, billId)
  if (role.kind !== 'member') return '无权管理该账本数据'
  if (!role.isCreator) return creatorMessage
  return null
}

/** 更新影响行数。没有改到行时为 0 */
const affectedRows = (result: unknown) => {
  const header = Array.isArray(result) ? result[0] : result
  if (!header || typeof header !== 'object') return 0
  if ('rowCount' in header && header.rowCount != null) return Number(header.rowCount)
  if ('affectedRows' in header) return Number(header.affectedRows || 0)
  return 0
}

// ==================== 支出类型 ====================

/** 新增支出类型 */
const createCostType = async ({ billId, name, userId }: CreateCostTypeInput): Promise<[string, null] | [null, CreatedCostType]> => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理类型')
    if (denied) return [denied, null]
    // 生成短 ID，避免与系统默认的数字 ID 冲突
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    await db.insert(billCostTypes).values({ id, billId, name, nameEn: null, isDel: false })
    return [null, { id, name, nameEn: null }]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '新增支出类型失败'), null]
  }
}

/** 编辑支出类型 */
const editCostType = async ({ id, billId, name, userId }: EditCostTypeInput) => {
  const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理类型')
  if (denied) return [denied, null]
  try {
    return await db.transaction(async (tx) => {
      const locked = await lockBill(billId, tx)
      if (!locked) return ['未找到账本', null] as [string, null]
      const [current] = await tx
        .select({ name: billCostTypes.name })
        .from(billCostTypes)
        .where(and(eq(billCostTypes.id, id), eq(billCostTypes.billId, billId), eq(billCostTypes.isDel, false)))
        .limit(1)
      if (!current) return ['找不到该类型', null] as [string, null]
      if (String(current.name || '') !== name) {
        await tx
          .update(billCostTypes)
          .set({ name, nameEn: null })
          .where(and(eq(billCostTypes.id, id), eq(billCostTypes.billId, billId), eq(billCostTypes.isDel, false)))
      }
      // 类型名称变更后，流水和预算明细上的名称一并改掉
      await tx
        .update(transactions)
        .set({ costTypeName: name })
        .where(and(eq(transactions.billId, billId), eq(transactions.costTypeId, id), eq(transactions.isDel, false)))
      const budgets = await tx.select({ id: billBudgets.id }).from(billBudgets).where(eq(billBudgets.billId, billId))
      const budgetIds = budgets.map((item) => item.id)
      if (budgetIds.length) {
        await tx
          .update(billBudgetDetails)
          .set({ costTypeName: name })
          .where(and(inArray(billBudgetDetails.budgetId, budgetIds), eq(billBudgetDetails.costTypeId, id)))
      }
      return [null, true] as [null, true]
    })
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '编辑支出类型失败'), null]
  }
}

/** 删除支出类型（软删除） */
const deleteCostType = async ({ id, billId, userId }: DeleteCostTypeInput) => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理类型')
    if (denied) return [denied, null]
    // 保护系统内置类型（ID < 1020 的为系统默认类型）
    if (!isNaN(Number(id)) && Number(id) < 1020) {
      return ['系统内置类型不可删除', null]
    }
    const updated = await db
      .update(billCostTypes)
      .set({ isDel: true })
      .where(and(eq(billCostTypes.id, id), eq(billCostTypes.billId, billId), eq(billCostTypes.isDel, false)))
    if (!affectedRows(updated)) return ['找不到该类型', null]
    return [null, true]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '删除支出类型失败'), null]
  }
}

// ==================== 收入类型 ====================

/** 新增收入类型 */
const createIncomeType = async ({ billId, name, userId }: CreateIncomeTypeInput): Promise<[string, null] | [null, CreatedIncomeType]> => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理类型')
    if (denied) return [denied, null]
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    await db.insert(billIncomeTypes).values({ id, billId, name, nameEn: null, isDel: false })
    return [null, { id, name, nameEn: null }]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '新增收入类型失败'), null]
  }
}

/** 编辑收入类型 */
const editIncomeType = async ({ id, billId, name, userId }: EditIncomeTypeInput) => {
  const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理类型')
  if (denied) return [denied, null]
  try {
    return await db.transaction(async (tx) => {
      const locked = await lockBill(billId, tx)
      if (!locked) return ['未找到账本', null] as [string, null]
      const [current] = await tx
        .select({ name: billIncomeTypes.name })
        .from(billIncomeTypes)
        .where(and(eq(billIncomeTypes.id, id), eq(billIncomeTypes.billId, billId), eq(billIncomeTypes.isDel, false)))
        .limit(1)
      if (!current) return ['找不到该类型', null] as [string, null]
      if (String(current.name || '') !== name) {
        await tx
          .update(billIncomeTypes)
          .set({ name, nameEn: null })
          .where(and(eq(billIncomeTypes.id, id), eq(billIncomeTypes.billId, billId), eq(billIncomeTypes.isDel, false)))
      }
      // 收入类型名称同步到未删除流水
      await tx
        .update(transactions)
        .set({ incomesTypeName: name })
        .where(and(eq(transactions.billId, billId), eq(transactions.incomesTypeId, id), eq(transactions.isDel, false)))
      return [null, true] as [null, true]
    })
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '编辑收入类型失败'), null]
  }
}

/** 删除收入类型（软删除） */
const deleteIncomeType = async ({ id, billId, userId }: DeleteIncomeTypeInput) => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理类型')
    if (denied) return [denied, null]
    // 保护系统内置类型（ID < 2008 的为系统默认收入类型）
    if (!isNaN(Number(id)) && Number(id) < 2008) {
      return ['系统内置类型不可删除', null]
    }
    const updated = await db
      .update(billIncomeTypes)
      .set({ isDel: true })
      .where(and(eq(billIncomeTypes.id, id), eq(billIncomeTypes.billId, billId), eq(billIncomeTypes.isDel, false)))
    if (!affectedRows(updated)) return ['找不到该类型', null]
    return [null, true]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '删除收入类型失败'), null]
  }
}

// ==================== 显隐切换 ====================

/** 切换支出类型显隐 */
const toggleCostTypeShow = async ({ id, billId, userId }: ToggleCostTypeInput): Promise<[string, null] | [null, CostTypeVisibilityResult]> => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理类型')
    if (denied) return [denied, null]
    const [type] = await db
      .select({ hidden: billCostTypes.hidden })
      .from(billCostTypes)
      .where(and(eq(billCostTypes.id, id), eq(billCostTypes.billId, billId), eq(billCostTypes.isDel, false)))
      .limit(1)
    if (!type) return ['找不到该类型', null]
    await db.update(billCostTypes).set({ hidden: !type.hidden }).where(and(eq(billCostTypes.id, id), eq(billCostTypes.billId, billId)))
    return [null, { hidden: !type.hidden }]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '切换失败'), null]
  }
}

/** 切换收入类型显隐 */
const toggleIncomeTypeShow = async ({ id, billId, userId }: ToggleIncomeTypeInput): Promise<[string, null] | [null, IncomeTypeVisibilityResult]> => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理类型')
    if (denied) return [denied, null]
    const [type] = await db
      .select({ hidden: billIncomeTypes.hidden })
      .from(billIncomeTypes)
      .where(and(eq(billIncomeTypes.id, id), eq(billIncomeTypes.billId, billId), eq(billIncomeTypes.isDel, false)))
      .limit(1)
    if (!type) return ['找不到该类型', null]
    await db.update(billIncomeTypes).set({ hidden: !type.hidden }).where(and(eq(billIncomeTypes.id, id), eq(billIncomeTypes.billId, billId)))
    return [null, { hidden: !type.hidden }]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '切换失败'), null]
  }
}

// ==================== 概览调整规则 ====================

/** 校验概览规则时读到的字段。excludeId 只用来排除自身，不是规则表的列 */
interface OverviewRuleCheckInput {
  billId?: string | null
  name?: string | null
  ruleType?: string | null
  unitName?: string | null
  unitPrice?: number | string | null
  costTypeId?: string | null
  excludeId?: string | null
}

/** 校验通过后准备写入的规则字段。不含编号、账本、排序和内置标记 */
interface OverviewRuleWriteFields {
  name: string
  ruleType: string
  unitName: string | null
  unitPrice: number
  costTypeId: string | null
}

/** 校验规则字段，通过则返回规范化后的 payload */
const validateOverviewRulePayload = async ({ billId, name, ruleType, unitName, unitPrice, costTypeId, excludeId }: OverviewRuleCheckInput): Promise<[string, null] | [null, OverviewRuleWriteFields]> => {
  const trimmedName = (name || '').trim()
  if (!trimmedName) return ['规则名称不能为空', null]
  if (!ruleType || !RULE_TYPES.includes(ruleType)) return ['不支持的规则类型', null]

  const payload: OverviewRuleWriteFields = {
    name: trimmedName,
    ruleType,
    unitName: null,
    unitPrice: 0,
    costTypeId: null
  }

  if (ruleType === RULE_TYPE_QUANTITY) {
    const trimmedUnit = (unitName || '').trim()
    const price = Number(unitPrice)
    if (!trimmedUnit) return ['单位名称不能为空', null]
    if (!Number.isFinite(price) || price <= 0) return ['单价必须为正数', null]
    payload.unitName = trimmedUnit
    payload.unitPrice = price
    return [null, payload]
  }

  const typeId = (costTypeId || '').trim()
  if (!typeId) return ['请选择支出类型', null]
  const [costType] = await db
    .select({ name: billCostTypes.name })
    .from(billCostTypes)
    .where(and(eq(billCostTypes.id, typeId), eq(billCostTypes.billId, billId || ''), eq(billCostTypes.isDel, false)))
    .limit(1)
  if (!costType) return ['支出类型不存在或不属于该账本', null]

  const duplicated = await db
    .select({ id: billOverviewRules.id })
    .from(billOverviewRules)
    .where(
      and(
        eq(billOverviewRules.billId, billId || ''),
        eq(billOverviewRules.ruleType, RULE_TYPE_COST_TYPE),
        eq(billOverviewRules.costTypeId, typeId),
        excludeId ? ne(billOverviewRules.id, excludeId) : undefined
      )
    )
    .limit(1)
  if (duplicated.length) {
    return ['该支出类型已关联调整规则', null]
  }

  payload.costTypeId = typeId
  payload.name = trimmedName || costType.name
  return [null, payload]
}

/** 新增概览规则 */
const createOverviewRule = async ({ billId, name, ruleType, unitName, unitPrice, costTypeId, userId }: CreateOverviewRuleInput): Promise<[string | null, null] | [null, OverviewRuleResult]> => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理概览规则')
    if (denied) return [denied, null]
    const [err, payload] = await validateOverviewRulePayload({ billId, name, ruleType, unitName, unitPrice, costTypeId })
    if (err || !payload || typeof payload !== 'object') return [err, null]

    const [maxRow] = await db
      .select({ maxSort: sql<number | null>`MAX(${billOverviewRules.sort})` })
      .from(billOverviewRules)
      .where(eq(billOverviewRules.billId, billId))
    const numericMax = maxRow?.maxSort == null ? null : Number(maxRow.maxSort)
    const sort = numericMax != null && Number.isFinite(numericMax) ? numericMax + 1 : 0
    const id = randomUUID()
    await db.insert(billOverviewRules).values({
      id,
      billId,
      name: payload.name,
      ruleType: payload.ruleType,
      enabled: true,
      unitName: payload.unitName,
      unitPrice: payload.unitPrice,
      costTypeId: payload.costTypeId,
      sort,
      isBuiltin: false
    })
    const [created] = await db.select(overviewRuleColumns).from(billOverviewRules).where(eq(billOverviewRules.id, id)).limit(1)
    if (!created) return ['新增概览规则失败', null]
    return [null, formatOverviewRule(created)]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '新增概览规则失败'), null]
  }
}

/** 编辑概览规则 */
const editOverviewRule = async ({ id, billId, name, ruleType, unitName, unitPrice, costTypeId, userId }: EditOverviewRuleInput): Promise<[string, null] | [null, OverviewRuleResult]> => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理概览规则')
    if (denied) return [denied, null]
    const [rule] = await db
      .select({ id: billOverviewRules.id })
      .from(billOverviewRules)
      .where(and(eq(billOverviewRules.id, id), eq(billOverviewRules.billId, billId)))
      .limit(1)
    if (!rule) return ['找不到该规则', null]

    const [err, payload] = await validateOverviewRulePayload({
      billId,
      name,
      ruleType,
      unitName,
      unitPrice,
      costTypeId,
      excludeId: id
    })
    if (err || !payload) return [err || '编辑概览规则失败', null]

    await db
      .update(billOverviewRules)
      .set({
        name: payload.name,
        ruleType: payload.ruleType,
        unitName: payload.unitName,
        unitPrice: payload.unitPrice,
        costTypeId: payload.costTypeId
      })
      .where(and(eq(billOverviewRules.id, id), eq(billOverviewRules.billId, billId)))
    const [updated] = await db
      .select(overviewRuleColumns)
      .from(billOverviewRules)
      .where(and(eq(billOverviewRules.id, id), eq(billOverviewRules.billId, billId)))
      .limit(1)
    if (!updated) return ['编辑概览规则失败', null]
    return [null, formatOverviewRule(updated)]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '编辑概览规则失败'), null]
  }
}

/** 切换概览规则启停 */
const toggleOverviewRule = async ({ id, billId, userId }: ToggleOverviewRuleInput): Promise<[string, null] | [null, OverviewRuleEnabledResult]> => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理概览规则')
    if (denied) return [denied, null]
    const [rule] = await db
      .select({ enabled: billOverviewRules.enabled })
      .from(billOverviewRules)
      .where(and(eq(billOverviewRules.id, id), eq(billOverviewRules.billId, billId)))
      .limit(1)
    if (!rule) return ['找不到该规则', null]
    await db
      .update(billOverviewRules)
      .set({ enabled: !rule.enabled })
      .where(and(eq(billOverviewRules.id, id), eq(billOverviewRules.billId, billId)))
    return [null, { enabled: !rule.enabled }]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '切换失败'), null]
  }
}

/** 删除概览规则 */
const deleteOverviewRule = async ({ id, billId, userId }: DeleteOverviewRuleInput) => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理概览规则')
    if (denied) return [denied, null]
    const [rule] = await db
      .select({ id: billOverviewRules.id })
      .from(billOverviewRules)
      .where(and(eq(billOverviewRules.id, id), eq(billOverviewRules.billId, billId)))
      .limit(1)
    if (!rule) return ['找不到该规则', null]
    await db.delete(billOverviewRuleYears).where(eq(billOverviewRuleYears.ruleId, id))
    await db.delete(billOverviewRules).where(and(eq(billOverviewRules.id, id), eq(billOverviewRules.billId, billId)))
    return [null, true]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '删除概览规则失败'), null]
  }
}

/** 查询数量型规则的年度配置列表 */
const getOverviewRuleYearlyList = async ({ billId, ruleId, year, userId }: ListOverviewRuleYearInput): Promise<[string, null] | [null, OverviewRuleYearResult[]]> => {
  try {
    if (!(await checkBillMember(billId, userId))) {
      return ['无权访问该账本数据', null]
    }
    const filters = [eq(billOverviewRuleYears.billId, billId)]
    if (ruleId) filters.push(eq(billOverviewRuleYears.ruleId, ruleId))
    if (year) {
      const yearNum = Number(year)
      if (!Number.isFinite(yearNum)) return [null, []]
      filters.push(eq(billOverviewRuleYears.year, yearNum))
    }

    const list = await db
      .select()
      .from(billOverviewRuleYears)
      .where(and(...filters))
      .orderBy(desc(billOverviewRuleYears.year))
    const billUsers = await listMembers(billId)
    const userMap = new Map<string, string>()
    billUsers.forEach((u: { id?: string; name?: string }) => {
      if (u.id) userMap.set(String(u.id), u.name || '')
    })

    const formatted = list.map((item) => ({
      id: item.id,
      billId: item.billId,
      ruleId: item.ruleId,
      year: item.year,
      quantity: Number(item.quantity) || 0,
      belongUserId: item.belongUserId || '',
      belongUserName: item.belongUserId ? userMap.get(String(item.belongUserId)) || '' : ''
    }))
    return [null, formatted]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '获取年度配置失败'), null]
  }
}

/** 保存/更新某一年份的规则配置 */
const saveOverviewRuleYearly = async ({ billId, ruleId, year, quantity, belongUserId, userId }: SaveOverviewRuleYearInput): Promise<[string, null] | [null, OverviewRuleYearResult]> => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理概览规则')
    if (denied) return [denied, null]
    if (!ruleId) return ['规则ID不能为空', null]
    const yearNum = Number(year)
    if (!Number.isFinite(yearNum) || yearNum < 1970 || yearNum > 2100) {
      return ['年份不正确', null]
    }
    const qtyNum = Number(quantity)
    if (!Number.isFinite(qtyNum) || qtyNum < 0) {
      return ['数量不能为负', null]
    }

    const [rule] = await db
      .select({ ruleType: billOverviewRules.ruleType })
      .from(billOverviewRules)
      .where(and(eq(billOverviewRules.id, ruleId), eq(billOverviewRules.billId, billId)))
      .limit(1)
    if (!rule) return ['找不到该规则', null]
    if (rule.ruleType !== RULE_TYPE_QUANTITY) {
      return ['只有数量型规则可以配置年度数据', null]
    }

    if (belongUserId) {
      const belongMember = await readBillRole(belongUserId, billId)
      if (belongMember.kind !== 'member') return ['归属人不是该账本成员', null]
    }

    const ownerId = belongUserId || null
    const [existing] = await db
      .select()
      .from(billOverviewRuleYears)
      .where(and(eq(billOverviewRuleYears.ruleId, ruleId), eq(billOverviewRuleYears.year, yearNum)))
      .limit(1)
    let record = existing
    if (record) {
      await db
        .update(billOverviewRuleYears)
        .set({ quantity: qtyNum, belongUserId: ownerId })
        .where(eq(billOverviewRuleYears.id, record.id))
      const [saved] = await db.select().from(billOverviewRuleYears).where(eq(billOverviewRuleYears.id, record.id)).limit(1)
      record = saved
    } else {
      const id = randomUUID()
      await db.insert(billOverviewRuleYears).values({
        id,
        billId,
        ruleId,
        year: yearNum,
        quantity: qtyNum,
        belongUserId: ownerId
      })
      const [saved] = await db.select().from(billOverviewRuleYears).where(eq(billOverviewRuleYears.id, id)).limit(1)
      record = saved
    }

    if (!record) return ['保存年度配置失败', null]

    let belongUserName = ''
    if (record.belongUserId) {
      const members = await listMembers(billId)
      belongUserName = members.find((u: { id?: string; name?: string }) => String(u.id) === String(record.belongUserId))?.name || ''
    }

    return [null, {
      id: record.id,
      billId: record.billId,
      ruleId: record.ruleId,
      year: record.year,
      quantity: Number(record.quantity) || 0,
      belongUserId: record.belongUserId || '',
      belongUserName
    }]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '保存年度配置失败'), null]
  }
}

/** 删除某年份的配置 */
const deleteOverviewRuleYearly = async ({ id, billId, userId }: DeleteOverviewRuleYearInput) => {
  try {
    const denied = await creatorDenial(billId, userId, '只有账本创建者才能管理概览规则')
    if (denied) return [denied, null]
    const [record] = await db
      .select({ id: billOverviewRuleYears.id })
      .from(billOverviewRuleYears)
      .where(and(eq(billOverviewRuleYears.id, id), eq(billOverviewRuleYears.billId, billId)))
      .limit(1)
    if (!record) return ['找不到该记录', null]
    await db.delete(billOverviewRuleYears).where(and(eq(billOverviewRuleYears.id, id), eq(billOverviewRuleYears.billId, billId)))
    return [null, true]
  } catch (err: unknown) {
    console.error(err)
    return [failureMessage(err, '删除年度配置失败'), null]
  }
}

export {
  createCostType,
  editCostType,
  deleteCostType,
  toggleCostTypeShow,
  createIncomeType,
  editIncomeType,
  deleteIncomeType,
  toggleIncomeTypeShow,
  createOverviewRule,
  editOverviewRule,
  toggleOverviewRule,
  deleteOverviewRule,
  getOverviewRuleYearlyList,
  saveOverviewRuleYearly,
  deleteOverviewRuleYearly
}


