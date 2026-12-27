import { currentUserId } from '../../http/current-user'
import { type HttpContext } from '../../types/domain'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { validate, validated } from '../../http/validate'
import {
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
} from './service'
import {
  createOverviewRuleBodySchema,
  createTypeBodySchema,
  editOverviewRuleBodySchema,
  editTypeBodySchema,
  idAndBillIdBodySchema,
  overviewRuleYearlyListQuerySchema,
  saveOverviewRuleYearlyBodySchema
} from './schema'
import VERSION from '../../config/version'

const router = new KoaRouter({ prefix: `/api/${VERSION}/billtype` })

// 支出类型
router.post('/costType/create', validate({ body: createTypeBodySchema }), async (ctx: HttpContext) => {
  const { billId, name } = validated(ctx, { body: createTypeBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await createCostType({ billId, name, userId })
  if (res) ctx.body = new ResModel(res, '新增成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/costType/edit', validate({ body: editTypeBodySchema }), async (ctx: HttpContext) => {
  const { id, billId, name } = validated(ctx, { body: editTypeBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await editCostType({ id, billId, name, userId })
  if (res) ctx.body = new ResModel(res, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/costType/delete', validate({ body: idAndBillIdBodySchema }), async (ctx: HttpContext) => {
  const { id, billId } = validated(ctx, { body: idAndBillIdBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await deleteCostType({ id, billId, userId })
  if (res) ctx.body = new ResModel(res, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 收入类型
router.post('/incomeType/create', validate({ body: createTypeBodySchema }), async (ctx: HttpContext) => {
  const { billId, name } = validated(ctx, { body: createTypeBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await createIncomeType({ billId, name, userId })
  if (res) ctx.body = new ResModel(res, '新增成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/incomeType/edit', validate({ body: editTypeBodySchema }), async (ctx: HttpContext) => {
  const { id, billId, name } = validated(ctx, { body: editTypeBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await editIncomeType({ id, billId, name, userId })
  if (res) ctx.body = new ResModel(res, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/incomeType/delete', validate({ body: idAndBillIdBodySchema }), async (ctx: HttpContext) => {
  const { id, billId } = validated(ctx, { body: idAndBillIdBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await deleteIncomeType({ id, billId, userId })
  if (res) ctx.body = new ResModel(res, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 显隐切换
router.post('/costType/toggle', validate({ body: idAndBillIdBodySchema }), async (ctx: HttpContext) => {
  const { id, billId } = validated(ctx, { body: idAndBillIdBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await toggleCostTypeShow({ id, billId, userId })
  if (res) ctx.body = new ResModel(res, '切换成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/incomeType/toggle', validate({ body: idAndBillIdBodySchema }), async (ctx: HttpContext) => {
  const { id, billId } = validated(ctx, { body: idAndBillIdBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await toggleIncomeTypeShow({ id, billId, userId })
  if (res) ctx.body = new ResModel(res, '切换成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 概览调整规则
router.post('/overviewRule/create', validate({ body: createOverviewRuleBodySchema }), async (ctx: HttpContext) => {
  const { billId, name, ruleType, unitName, unitPrice, costTypeId } = validated(ctx, {
    body: createOverviewRuleBodySchema
  }).body
  const userId = currentUserId(ctx)
  const [err, res] = await createOverviewRule({ billId, name, ruleType, unitName, unitPrice, costTypeId, userId })
  if (res) ctx.body = new ResModel(res, '新增成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/overviewRule/edit', validate({ body: editOverviewRuleBodySchema }), async (ctx: HttpContext) => {
  const { id, billId, name, ruleType, unitName, unitPrice, costTypeId } = validated(ctx, {
    body: editOverviewRuleBodySchema
  }).body
  const userId = currentUserId(ctx)
  const [err, res] = await editOverviewRule({ id, billId, name, ruleType, unitName, unitPrice, costTypeId, userId })
  if (res) ctx.body = new ResModel(res, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/overviewRule/toggle', validate({ body: idAndBillIdBodySchema }), async (ctx: HttpContext) => {
  const { id, billId } = validated(ctx, { body: idAndBillIdBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await toggleOverviewRule({ id, billId, userId })
  if (res) ctx.body = new ResModel(res, '切换成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/overviewRule/delete', validate({ body: idAndBillIdBodySchema }), async (ctx: HttpContext) => {
  const { id, billId } = validated(ctx, { body: idAndBillIdBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await deleteOverviewRule({ id, billId, userId })
  if (res) ctx.body = new ResModel(res, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 数量型规则年度配置
router.get('/overviewRule/yearlyList', validate({ query: overviewRuleYearlyListQuerySchema }), async (ctx: HttpContext) => {
  const { billId, ruleId, year } = validated(ctx, { query: overviewRuleYearlyListQuerySchema }).query
  const userId = currentUserId(ctx)
  const [err, res] = await getOverviewRuleYearlyList({ billId, ruleId, year, userId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/overviewRule/saveYearly', validate({ body: saveOverviewRuleYearlyBodySchema }), async (ctx: HttpContext) => {
  const { billId, ruleId, year, quantity, belongUserId } = validated(ctx, {
    body: saveOverviewRuleYearlyBodySchema
  }).body
  const userId = currentUserId(ctx)
  const [err, res] = await saveOverviewRuleYearly({ billId, ruleId, year, quantity, belongUserId, userId })
  if (res) ctx.body = new ResModel(res, '保存成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/overviewRule/deleteYearly', validate({ body: idAndBillIdBodySchema }), async (ctx: HttpContext) => {
  const { id, billId } = validated(ctx, { body: idAndBillIdBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await deleteOverviewRuleYearly({ id, billId, userId })
  if (res) ctx.body = new ResModel(res, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

export default router
