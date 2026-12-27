import { currentUserId } from '../../http/current-user'
import { viewOriginOf } from '../../http/view-origin'
import { queryString, type HttpContext } from '../../types/domain'
import KoaRouter from 'koa-router'
import dayjs from 'dayjs'
import { ResModel } from '../../http/res-model'
import { pickSingleUploadFile, validate, validated } from '../../http/validate'
import { xssData } from '../../utils/xss'
import { getList, getCurrentMonthCost, exportData } from './query-service'
import { addTransaction, batchAddTransaction, editTransaction, deleteTransaction } from './command-service'
import { getExcelObjs } from './import-service'
import { getImageFile, uploadImage } from './image-service'
import type {
  AddTransactionBody,
  BatchAddTransactionBody,
  CurrentMonthCostInput,
  EditTransactionBody,
  TransactionFilterInput
} from './types'
import {
  addTransactionBodySchema,
  batchAddTransactionBodySchema,
  currentMonthCostQuerySchema,
  deleteTransactionQuerySchema,
  editTransactionBodySchema,
  exportTransactionBodySchema,
  importTransactionBodySchema,
  transactionListBodySchema,
  uploadTransactionImageBodySchema
} from './schema'
import VERSION from '../../config/version'

const router = new KoaRouter({ prefix: `/api/${VERSION}/transaction` })

// 交易明细(可根据周/月/年进行查询)
router.post('/list', validate({ body: transactionListBodySchema, xss: true }), async (ctx: HttpContext) => {
  const parsed = validated(ctx, { body: transactionListBodySchema }).body
  const data: TransactionFilterInput = {
    ...(parsed as unknown as TransactionFilterInput),
    billId: parsed.billId,
    pageIndex: parsed.pageIndex,
    pageSize: parsed.pageSize,
    type: parsed.type,
    rangeMoney: parsed.rangeMoney as TransactionFilterInput['rangeMoney'],
    // 校验账本成员，勿与筛选条件里的 userId 混淆
    viewerUserId: currentUserId(ctx)
  }

  const [err, res] = await getList(data, viewOriginOf(ctx))
  if (res) ctx.body = new ResModel(res, '查找成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 上传一张记账照片（未挂接）
router.post('/image', validate({ body: uploadTransactionImageBodySchema }), async (ctx: HttpContext) => {
  const userId = currentUserId(ctx)
  const { billId } = validated(ctx, { body: uploadTransactionImageBodySchema }).body
  const file = pickSingleUploadFile(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  if (!file) {
    ctx.body = new ResModel(null, '照片没有保存成功', 'error')
    return
  }
  const [err, res] = await uploadImage({ file, billId, userId })
  if (res) ctx.body = new ResModel(res, '上传成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 按签名打开照片（不走登录头，供小程序/电脑端图片组件直接访问）
router.get('/image/file', async (ctx: HttpContext) => {
  const id = queryString(ctx.query.id)
  const exp = queryString(ctx.query.exp)
  const sig = queryString(ctx.query.sig)
  const [err, res] = await getImageFile({ id, exp, sig })
  if (!res) {
    ctx.status = 403
    ctx.body = new ResModel(null, err || '无权查看', 'error')
    return
  }
  ctx.set('Content-Type', res.contentType || 'application/octet-stream')
  ctx.set('Cache-Control', 'private, max-age=600')
  ctx.body = res.buffer
})

// 新增交易
router.post('/', validate({ body: addTransactionBodySchema, xss: true }), async (ctx: HttpContext) => {
  const parsed = validated(ctx, { body: addTransactionBodySchema }).body
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const data = parsed as unknown as AddTransactionBody
  const [err, res] = await addTransaction({
    ...data,
    billId: parsed.billId,
    userId,
    date: parsed.date as number,
    money: parsed.money as number,
    type: parsed.type as number
  })
  if (res) ctx.body = new ResModel(null, '新增成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 批量新增交易
router.post('/batch', validate({ body: batchAddTransactionBodySchema }), async (ctx: HttpContext) => {
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const list = validated(ctx, { body: batchAddTransactionBodySchema }).body.list as unknown as NonNullable<
    BatchAddTransactionBody['list']
  >
  list.forEach((item) => {
    item.userId = userId
    xssData(item)
  })
  const [err, res] = await batchAddTransaction(list.map((item) => ({ ...item, userId: item.userId ?? userId })))
  if (res) ctx.body = new ResModel(res, '批量新增成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 编辑交易
router.put('/', validate({ body: editTransactionBodySchema, xss: true }), async (ctx: HttpContext) => {
  const parsed = validated(ctx, { body: editTransactionBodySchema }).body
  const userId = currentUserId(ctx)
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const data = parsed as unknown as EditTransactionBody
  const [err, res] = await editTransaction({
    ...data,
    id: parsed.id,
    billId: parsed.billId,
    userId,
    date: parsed.date as number,
    money: parsed.money as number,
    type: parsed.type as number
  })
  if (res) ctx.body = new ResModel(null, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 删除交易
router.delete('/', validate({ query: deleteTransactionQuerySchema, xss: true }), async (ctx: HttpContext) => {
  const { id } = validated(ctx, { query: deleteTransactionQuerySchema }).query
  const [err, res] = await deleteTransaction({ id, operatorId: currentUserId(ctx) })
  if (res) ctx.body = new ResModel(null, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 查询本月收支概况
router.get('/currentMonthCost', validate({ query: currentMonthCostQuerySchema }), async (ctx: HttpContext) => {
  const userId = currentUserId(ctx)
  const { billId } = validated(ctx, { query: currentMonthCostQuerySchema }).query
  if (!userId) {
    ctx.body = new ResModel(null, 'userId不能为空', 'error')
    return
  }
  const currentDate = new Date()
  const beginDate = dayjs(currentDate).startOf('month').valueOf()
  const params: CurrentMonthCostInput = {
    beginDate,
    endDate: currentDate.getTime(),
    billId
  }
  const [err, res] = await getCurrentMonthCost(params, userId)
  if (res) ctx.body = new ResModel(res, '查找成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 导出交易明细
router.post('/export', validate({ body: exportTransactionBodySchema, xss: true }), async (ctx: HttpContext) => {
  const parsed = validated(ctx, { body: exportTransactionBodySchema }).body
  const data: TransactionFilterInput = {
    ...(parsed as unknown as TransactionFilterInput),
    billId: parsed.billId,
    type: parsed.type as TransactionFilterInput['type'],
    rangeMoney: parsed.rangeMoney as TransactionFilterInput['rangeMoney'],
    // 校验账本成员，勿与筛选条件里的 userId 混淆
    viewerUserId: currentUserId(ctx)
  }
  const buffer = await exportData(data)
  if (Array.isArray(buffer)) {
    ctx.body = new ResModel(null, buffer[0], 'error')
    return
  }
  // 设置content-type请求头
  ctx.set('Content-Type', 'application/vnd.openxmlformats')
  // 将buffer返回给前端
  ctx.body = buffer
})

// 导入交易明细
router.post('/const', validate({ body: importTransactionBodySchema }), async (ctx: HttpContext) => {
  const file = pickSingleUploadFile(ctx)
  const { billId } = validated(ctx, { body: importTransactionBodySchema }).body
  const userId = currentUserId(ctx) || ''

  const filePath = file && file.filepath
  if (!filePath) {
    ctx.body = new ResModel(null, '导入失败', 'error')
    return
  }
  const [err, res] = await getExcelObjs(filePath, billId, userId)
  if (res) ctx.body = new ResModel(res, '导入成功')
  else ctx.body = new ResModel(null, err, 'error')
})

export default router
