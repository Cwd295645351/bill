import { currentUserId } from '../../http/current-user'
import { type HttpContext } from '../../types/domain'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { validate, validated } from '../../http/validate'
import * as Budget from './service'
import { addBudgetBodySchema, budgetListQuerySchema, deleteBudgetQuerySchema, editBudgetBodySchema } from './schema'
import VERSION from '../../config/version'

const router = new KoaRouter({ prefix: `/api/${VERSION}/budget` })

// 查询预算列表
router.get('/list', validate({ query: budgetListQuerySchema }), async (ctx: HttpContext) => {
  const { billId, date } = validated(ctx, { query: budgetListQuerySchema }).query
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const [err, res] = await Budget.getList({ billId, date, userId })
  if (res) ctx.body = new ResModel(res, '查询成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 新增预算
router.post('/', validate({ body: addBudgetBodySchema, xss: true }), async (ctx: HttpContext) => {
  const { date, billId, costTypeId, money } = validated(ctx, { body: addBudgetBodySchema }).body
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const [err, res] = await Budget.addBudget({ date, billId, costTypeId, money, userId })
  if (res) ctx.body = new ResModel(null, '新增成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 编辑预算
router.put('/', validate({ body: editBudgetBodySchema, xss: true }), async (ctx: HttpContext) => {
  const { date, billId, money, id } = validated(ctx, { body: editBudgetBodySchema }).body
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const [err, res] = await Budget.editBudget({ id, billId, date, money, userId })
  if (res) ctx.body = new ResModel(null, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 删除预算
router.delete('/', validate({ query: deleteBudgetQuerySchema, xss: true }), async (ctx: HttpContext) => {
  const { id, billId, date } = validated(ctx, { query: deleteBudgetQuerySchema }).query
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const [err, res] = await Budget.deleteBudget({ id, billId, date, userId })
  if (res) ctx.body = new ResModel(null, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

export default router
