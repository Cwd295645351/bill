import { currentUserId } from '../../http/current-user'
import { type HttpContext } from '../../types/domain'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { validate, validated } from '../../http/validate'
import * as MEMBER from './member-service'
import * as ASSET from './asset-service'
import * as RECORD from './record-flow'
import * as STATISTICS from './statistics-service'
import * as EXCHANGE from './exchange-service'
import { buildLedger } from './ledger-core'
import { getRetirePlan, saveRetirePlan } from './retire-core'
import type {
  AddAssetInput,
  AddAssetRecordInput,
  AddMemberInput,
  EditAssetInput,
  EditAssetRecordInput,
  EditMemberInput,
  LedgerInput,
  SaveExchangeRateInput,
  SaveRetirePlanInput
} from './types'
import {
  addAssetBodySchema,
  addAssetRecordBodySchema,
  addMemberBodySchema,
  assetBillIdQuerySchema,
  assetIdQuerySchema,
  assetLedgerBodySchema,
  assetListQuerySchema,
  assetListStatsQuerySchema,
  assetMonthlyReportQuerySchema,
  assetOverviewQuerySchema,
  assetRecordsQuerySchema,
  assetTrendQuerySchema,
  editAssetBodySchema,
  editAssetRecordBodySchema,
  editMemberBodySchema,
  retirePlanQuerySchema,
  saveExchangeRateBodySchema,
  saveRetirePlanBodySchema
} from './schema'
import VERSION from '../../config/version'
import { readBillRole, billIdOfAsset, billIdOfMember, billIdOfRecord } from '../access'

const router = new KoaRouter({ prefix: `/api/${VERSION}/asset` })

/** 成员校验失败时直接返回，不带出数据 */
const deny = (ctx: HttpContext, message: string) => {
  ctx.body = new ResModel(null, message, 'error')
}

const guard = async (ctx: HttpContext, billId: string | null | undefined) => {
  const userId = currentUserId(ctx)
  if (!userId) {
    deny(ctx, 'userId不能为空')
    return false
  }
  if (!billId) {
    deny(ctx, '账本id不能为空')
    return false
  }
  const access = await readBillRole(userId, billId)
  if (access.kind !== 'member') {
    deny(ctx, '无权查看该账本')
    return false
  }
  return true
}

// --- 成员管理 ---
router.get('/members', validate({ query: assetBillIdQuerySchema }), async (ctx: HttpContext) => {
  const { billId } = validated(ctx, { query: assetBillIdQuerySchema }).query
  if (!(await guard(ctx, billId))) return
  const [err, res] = await MEMBER.getMemberList({ billId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/member', validate({ body: addMemberBodySchema, xss: true }), async (ctx: HttpContext) => {
  const data = validated(ctx, { body: addMemberBodySchema }).body
  if (!(await guard(ctx, data.billId))) return
  const [err, res] = await MEMBER.addMember(data as unknown as AddMemberInput)
  if (res) ctx.body = new ResModel(res, '创建成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/member', validate({ body: editMemberBodySchema, xss: true }), async (ctx: HttpContext) => {
  const data = validated(ctx, { body: editMemberBodySchema }).body
  const billId = await billIdOfMember(data.id)
  if (!billId) {
    ctx.body = new ResModel(null, '成员不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await MEMBER.editMember(data as unknown as EditMemberInput)
  if (res) ctx.body = new ResModel(res, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.delete('/member', validate({ query: assetIdQuerySchema }), async (ctx: HttpContext) => {
  const { id } = validated(ctx, { query: assetIdQuerySchema }).query
  const billId = await billIdOfMember(id)
  if (!billId) {
    ctx.body = new ResModel(null, '成员不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await MEMBER.delMember({ id })
  if (res) ctx.body = new ResModel(res, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// --- 资产管理 ---
router.get('/list', validate({ query: assetListQuerySchema }), async (ctx: HttpContext) => {
  const { billId, memberId, type, fourMoneyType } = validated(ctx, { query: assetListQuerySchema }).query
  if (!(await guard(ctx, billId))) return
  const [err, res] = await ASSET.getAssetList({ billId, memberId, type, fourMoneyType })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/list-stats', validate({ query: assetListStatsQuerySchema }), async (ctx: HttpContext) => {
  const { billId, memberId } = validated(ctx, { query: assetListStatsQuerySchema }).query
  if (!(await guard(ctx, billId))) return
  const [err, res] = await ASSET.getAssetListWithStats({ billId, memberId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/', validate({ body: addAssetBodySchema, xss: true }), async (ctx: HttpContext) => {
  const data = validated(ctx, { body: addAssetBodySchema }).body
  if (!(await guard(ctx, data.billId))) return
  const [err, res] = await ASSET.addAsset(data as unknown as AddAssetInput)
  if (res) ctx.body = new ResModel(res, '创建成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/', validate({ body: editAssetBodySchema, xss: true }), async (ctx: HttpContext) => {
  const data = validated(ctx, { body: editAssetBodySchema }).body
  const billId = await billIdOfAsset(data.id)
  if (!billId) {
    ctx.body = new ResModel(null, '资产不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await ASSET.editAsset(data as unknown as EditAssetInput)
  if (res) ctx.body = new ResModel(res, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.delete('/', validate({ query: assetIdQuerySchema }), async (ctx: HttpContext) => {
  const { id } = validated(ctx, { query: assetIdQuerySchema }).query
  const billId = await billIdOfAsset(id)
  if (!billId) {
    ctx.body = new ResModel(null, '资产不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await ASSET.delAsset({ id })
  if (res) ctx.body = new ResModel(res, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// --- 资产流水/盘点 ---
router.post('/record', validate({ body: addAssetRecordBodySchema, xss: true }), async (ctx: HttpContext) => {
  const data = validated(ctx, { body: addAssetRecordBodySchema }).body
  const billId = await billIdOfAsset(data.assetId)
  if (!billId) {
    ctx.body = new ResModel(null, '资产不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await RECORD.addAssetRecord(data as unknown as AddAssetRecordInput)
  if (res) ctx.body = new ResModel(res, '盘点成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/records', validate({ query: assetRecordsQuerySchema }), async (ctx: HttpContext) => {
  const { assetId, startDate, endDate, page, pageSize } = validated(ctx, { query: assetRecordsQuerySchema }).query
  const billId = await billIdOfAsset(assetId)
  if (!billId) {
    ctx.body = new ResModel(null, '资产不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await RECORD.getAssetRecords({ assetId, startDate, endDate, page, pageSize })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/record', validate({ body: editAssetRecordBodySchema, xss: true }), async (ctx: HttpContext) => {
  const data = validated(ctx, { body: editAssetRecordBodySchema }).body
  const billId = await billIdOfRecord(data.id)
  if (!billId) {
    ctx.body = new ResModel(null, '盘点不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await RECORD.editAssetRecord(data as unknown as EditAssetRecordInput)
  if (res) ctx.body = new ResModel(res, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.delete('/record', validate({ query: assetIdQuerySchema }), async (ctx: HttpContext) => {
  const { id } = validated(ctx, { query: assetIdQuerySchema }).query
  const billId = await billIdOfRecord(id)
  if (!billId) {
    ctx.body = new ResModel(null, '盘点不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await RECORD.delAssetRecord({ id })
  if (res) ctx.body = new ResModel(res, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// --- 统计分析 ---
router.get('/overview', validate({ query: assetOverviewQuerySchema }), async (ctx: HttpContext) => {
  const { billId, memberId, asOf } = validated(ctx, { query: assetOverviewQuerySchema }).query
  if (!(await guard(ctx, billId))) return
  const [err, res] = await STATISTICS.getAssetOverview({ billId, memberId, asOf })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/sankey', validate({ query: assetListStatsQuerySchema }), async (ctx: HttpContext) => {
  const { billId, memberId } = validated(ctx, { query: assetListStatsQuerySchema }).query
  if (!(await guard(ctx, billId))) return
  const [err, res] = await STATISTICS.getSankeyData({ billId, memberId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/four-money', validate({ query: assetListStatsQuerySchema }), async (ctx: HttpContext) => {
  const { billId, memberId } = validated(ctx, { query: assetListStatsQuerySchema }).query
  if (!(await guard(ctx, billId))) return
  const [err, res] = await STATISTICS.getFourMoneySummary({ billId, memberId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/monthly-report', validate({ query: assetMonthlyReportQuerySchema }), async (ctx: HttpContext) => {
  const { billId, year, memberId } = validated(ctx, { query: assetMonthlyReportQuerySchema }).query
  if (!(await guard(ctx, billId))) return
  const [err, res] = await STATISTICS.getMonthlyReport({ billId, year: year || new Date().getFullYear(), memberId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/trend', validate({ query: assetTrendQuerySchema }), async (ctx: HttpContext) => {
  const { billId, startMonth, endMonth, grain, metric, memberId } = validated(ctx, { query: assetTrendQuerySchema }).query
  if (!(await guard(ctx, billId))) return
  const [err, res] = await STATISTICS.getAssetTrend({ billId, startMonth, endMonth, grain, metric, memberId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/exchange-rate', validate({ query: assetBillIdQuerySchema }), async (ctx: HttpContext) => {
  const { billId } = validated(ctx, { query: assetBillIdQuerySchema }).query
  if (!(await guard(ctx, billId))) return
  const [err, res] = await EXCHANGE.getExchangeRate({ billId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/exchange-rate', validate({ body: saveExchangeRateBodySchema, xss: true }), async (ctx: HttpContext) => {
  const data = validated(ctx, { body: saveExchangeRateBodySchema }).body
  if (!(await guard(ctx, data.billId))) return
  const [err, res] = await EXCHANGE.saveExchangeRate(data as unknown as SaveExchangeRateInput)
  if (res) ctx.body = new ResModel(res, '保存成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/ledger', validate({ body: assetLedgerBodySchema, xss: true }), async (ctx: HttpContext) => {
  const data = validated(ctx, { body: assetLedgerBodySchema }).body
  if (!(await guard(ctx, data.billId))) return
  const [err, res] = await buildLedger(data as unknown as LedgerInput)
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/retire-plan', validate({ query: retirePlanQuerySchema }), async (ctx: HttpContext) => {
  const { billId, memberId, incomeYears, expenseYears, skipIdle } = validated(ctx, { query: retirePlanQuerySchema }).query
  if (!(await guard(ctx, billId))) return
  const [err, res] = await getRetirePlan({ billId, memberId, incomeYears, expenseYears, skipIdle })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/retire-plan', validate({ body: saveRetirePlanBodySchema, xss: true }), async (ctx: HttpContext) => {
  const data = validated(ctx, { body: saveRetirePlanBodySchema }).body
  if (!(await guard(ctx, data.billId))) return
  const [err, res] = await saveRetirePlan(data as unknown as SaveRetirePlanInput)
  if (res) ctx.body = new ResModel(res, '保存成功')
  else ctx.body = new ResModel(null, err, 'error')
})

export default router
