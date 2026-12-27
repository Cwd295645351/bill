import { currentUserId } from '../../http/current-user'
import { type HttpContext } from '../../types/domain'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { validate, validated } from '../../http/validate'
import * as BILL from './service'
import {
  billIdQuerySchema,
  createBillBodySchema,
  inviteBillBodySchema,
  joinBillBodySchema,
  quitBillBodySchema,
  renameBillBodySchema
} from './schema'
import VERSION from '../../config/version'

const router = new KoaRouter({ prefix: `/api/${VERSION}/bill` })

router.get('/list', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx)
  const [err, res] = await BILL.getBillList({ userId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 新增账本
router.post('/', validate({ body: createBillBodySchema, xss: true }), async (ctx: HttpContext) => {
  const { name } = validated(ctx, { body: createBillBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await BILL.createBill({ name, userId })
  if (res) ctx.body = new ResModel(res, '创建成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 编辑账本名称
router.put('/', validate({ body: renameBillBodySchema, xss: true }), async (ctx: HttpContext) => {
  const { id, name } = validated(ctx, { body: renameBillBodySchema }).body
  const [err, res] = await BILL.editBill({ name, id, userId: currentUserId(ctx) })
  if (res) ctx.body = new ResModel(null, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 删除账本
router.delete('/', validate({ query: billIdQuerySchema, xss: true }), async (ctx: HttpContext) => {
  const { id } = validated(ctx, { query: billIdQuerySchema }).query
  const userId = currentUserId(ctx)
  const [err, res] = await BILL.delBill({ id, userId })
  if (res) ctx.body = new ResModel(null, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 查看账本详情（FR-011：缺 id 返回 retCode: 1 +「id不能为空」）
router.get('/', validate({ query: billIdQuerySchema, xss: true }), async (ctx: HttpContext) => {
  const { id } = validated(ctx, { query: billIdQuerySchema }).query
  const userId = currentUserId(ctx)
  const [err, res] = await BILL.getBillDetail({ id, userId })
  if (res) ctx.body = new ResModel(res, '查看成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 生成邀请码，共享账本
router.post('/invite', validate({ body: inviteBillBodySchema, xss: true }), async (ctx: HttpContext) => {
  const { id } = validated(ctx, { body: inviteBillBodySchema }).body
  const [err, res] = await BILL.invite({ id, userId: currentUserId(ctx) })
  if (res) ctx.body = new ResModel(res, '生成邀请码成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 加入账本
router.post('/join', validate({ body: joinBillBodySchema, xss: true }), async (ctx: HttpContext) => {
  const { code } = validated(ctx, { body: joinBillBodySchema }).body
  const userId = currentUserId(ctx)
  const [err, res] = await BILL.joinBill({ userId, code })
  if (res) ctx.body = new ResModel(res, '加入账本成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 退出账本/将某人移出账本
router.post('/quit', validate({ body: quitBillBodySchema, xss: true }), async (ctx: HttpContext) => {
  const { id, userId } = validated(ctx, { body: quitBillBodySchema }).body
  const operatorId = currentUserId(ctx)
  if (!operatorId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  if (String(userId) === String(operatorId)) {
    // 退出账本。校验后只传操作者与账本
    const [err, res] = await BILL.quitBill({ operatorId, id })
    if (res) ctx.body = new ResModel(null, '退出成功')
    else ctx.body = new ResModel(null, err, 'error')
  } else {
    // 将某人移出账本
    const [err, res] = await BILL.removePerson({ operatorId, userId, id })
    if (res) ctx.body = new ResModel(null, '移除成功')
    else ctx.body = new ResModel(null, err, 'error')
  }
})

export default router
