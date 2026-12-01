import { currentUserId } from '../../http/current-user'
import { queryString, readBody, type HttpContext } from '../../types/domain'
import type { Next } from 'koa'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { xssData } from '../../utils/xss'
import * as Budget from './service'
import type { AddBudgetInput, EditBudgetInput } from './types'
import VERSION from '../../config/version'

const router = new KoaRouter({ prefix: `/api/${VERSION}/budget` })

// 查询预算列表
router.get('/list', async (ctx: HttpContext, next: Next) => {
  const userId = currentUserId(ctx)
  const date = queryString(ctx.query.date)
  const billId = queryString(ctx.query.billId)
  const dateReg = /^\d{4}$/gi
  if (!billId) ctx.body = new ResModel(null, '账本id不能为空', 'error')
  else if (!userId) ctx.body = new ResModel(null, 'userId不能为空', 'error')
  else if (date) {
    if (!date.match(dateReg)) {
      ctx.body = new ResModel(null, '时间不规范', 'error')
      return
    }
    const [err, res] = await Budget.getList({ billId, date: Number(date), userId })
    if (res) ctx.body = new ResModel(res, '查询成功')
    else ctx.body = new ResModel(null, err, 'error')
  } else {
    ctx.body = new ResModel(null, '时间不能为空', 'error')
  }
})

// 新增预算
router.post('/', async (ctx: HttpContext, next: Next) => {
  const data = readBody<AddBudgetInput>(ctx)
  const userId = currentUserId(ctx)
  xssData(data)
  const { date, billId, costTypeId, money } = data
  if (!billId) ctx.body = new ResModel(null, '账本id不能为空', 'error')
  else if (!userId) ctx.body = new ResModel(null, 'userId不能为空', 'error')
  else if (!date) ctx.body = new ResModel(null, '记账时间不能为空', 'error')
  else if (!costTypeId) ctx.body = new ResModel(null, '支出类型不能为空', 'error')
  else if (!money) ctx.body = new ResModel(null, '金额不能为空', 'error')
  else {
    data.userId = userId
    const [err, res] = await Budget.addBudget({ date, billId, costTypeId, money, userId })
    if (res) ctx.body = new ResModel(null, '新增成功')
    else ctx.body = new ResModel(null, err, 'error')
  }
})

// 编辑预算
router.put('/', async (ctx: HttpContext, next: Next) => {
  const data = readBody<EditBudgetInput>(ctx)
  const userId = currentUserId(ctx)
  xssData(data)
  const { date, billId, money, id } = data
  if (!id) ctx.body = new ResModel(null, 'id不能为空', 'error')
  else if (!userId) ctx.body = new ResModel(null, 'userId不能为空', 'error')
  else if (!billId) ctx.body = new ResModel(null, '账本id不能为空', 'error')
  else if (!date) ctx.body = new ResModel(null, '记账时间不能为空', 'error')
  else if (!money) ctx.body = new ResModel(null, '金额不能为空', 'error')
  else {
    data.userId = userId
    const [err, res] = await Budget.editBudget({ id, billId, date, money, userId })
    if (res) ctx.body = new ResModel(null, '编辑成功')
    else ctx.body = new ResModel(null, err, 'error')
  }
})

// 删除预算
router.delete('/', async (ctx: HttpContext, next: Next) => {
  const data = ctx.request.query
  const userId = currentUserId(ctx)
  xssData(data)
  const date = queryString(data.date)
  const billId = queryString(data.billId)
  const id = queryString(data.id)
  if (!id) ctx.body = new ResModel(null, 'id不能为空', 'error')
  else if (!userId) ctx.body = new ResModel(null, 'userId不能为空', 'error')
  else if (!billId) ctx.body = new ResModel(null, '账本id不能为空', 'error')
  else if (!date) ctx.body = new ResModel(null, '记账时间不能为空', 'error')
  else {
    const [err, res] = await Budget.deleteBudget({ id, billId, date: Number(date), userId })
    if (res) ctx.body = new ResModel(null, '删除成功')
    else ctx.body = new ResModel(null, err, 'error')
  }
})

export default router
