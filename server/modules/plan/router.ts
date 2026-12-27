import { currentUserId } from '../../http/current-user'
import { type HttpContext } from '../../types/domain'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { validate, validated } from '../../http/validate'

import * as Plan from './service'
import { addPlanBodySchema, deletePlanQuerySchema, editPlanBodySchema, planListQuerySchema } from './schema'
import VERSION from '../../config/version'

const router = new KoaRouter({ prefix: `/api/${VERSION}/plan` })

/** 查询计划列表 */
router.get('/list', validate({ query: planListQuerySchema }), async (ctx: HttpContext) => {
  const { billId } = validated(ctx, { query: planListQuerySchema }).query
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const [err, res] = await Plan.getList({ userId, billId })
  if (res) ctx.body = new ResModel(res, '查询成功')
  else ctx.body = new ResModel(null, err, 'error')
})

/** 新增计划 */
router.post('/', validate({ body: addPlanBodySchema, xss: true }), async (ctx: HttpContext) => {
  const { billId, context, priority, title } = validated(ctx, { body: addPlanBodySchema }).body
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const [err, res] = await Plan.add({ billId, userId, context, priority, title })
  if (res) ctx.body = new ResModel(res, '新增成功')
  else ctx.body = new ResModel(null, err, 'error')
})

/** 更新计划 */
router.put('/', validate({ body: editPlanBodySchema, xss: true }), async (ctx: HttpContext) => {
  const { id, billId, context, priority, title } = validated(ctx, { body: editPlanBodySchema }).body
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const [err, res] = await Plan.edit({ billId, id, userId, context, priority, title })
  if (res) ctx.body = new ResModel(res, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

/** 删除计划 */
router.delete('/', validate({ query: deletePlanQuerySchema }), async (ctx: HttpContext) => {
  const { id, billId } = validated(ctx, { query: deletePlanQuerySchema }).query
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const [err, res] = await Plan.delete({ billId, id, userId })
  if (res) ctx.body = new ResModel(res, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

export default router
