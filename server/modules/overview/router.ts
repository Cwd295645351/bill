import { currentUserId } from '../../http/current-user'
import { getRequestLocale } from '../../http/locale'
import { type HttpContext } from '../../types/domain'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { validate, validated } from '../../http/validate'

import { getAnnualReport } from './annual-report'
import { getBlance, getCosts } from './query-service'
import { getSettlement } from './settlement-route'
import { getCategoryRecords, getMobileOverview } from './mobile-view'
import type {
  AnnualReportInput,
  BalanceRangeInput,
  CategoryRecordsInput,
  FiveYearCostInput,
  MobileOverviewInput,
  SettlementInput
} from './types'
import {
  annualReportQuerySchema,
  balanceQuerySchema,
  categoryRecordsQuerySchema,
  fiveYearCostQuerySchema,
  mobileOverviewQuerySchema,
  settlementBodySchema
} from './schema'
import VERSION from '../../config/version'

const router = new KoaRouter({ prefix: `/api/${VERSION}/overview` })

// 收支记录
router.get('/balance', validate({ query: balanceQuerySchema }), async (ctx: HttpContext) => {
  const { billId, beginDate, endDate } = validated(ctx, { query: balanceQuerySchema }).query
  const params: BalanceRangeInput = { billId, beginDate, endDate }
  const [err, res] = await getBlance(params, currentUserId(ctx))
  if (res) ctx.body = new ResModel(res, '查询成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 多人分账。不影响上面的汇总接口
router.post('/settlement', validate({ body: settlementBodySchema }), async (ctx: HttpContext) => {
  const { billId, beginDate, endDate, cumulativeIncome } = validated(ctx, { body: settlementBodySchema }).body
  const params: SettlementInput = { billId, beginDate, endDate, cumulativeIncome }
  const [err, res] = await getSettlement(params, currentUserId(ctx), getRequestLocale(ctx))
  if (res) ctx.body = new ResModel(res, '查询成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 分类明细。手机和电脑点开某一支出分类时共用，只读
router.get('/records', validate({ query: categoryRecordsQuerySchema }), async (ctx: HttpContext) => {
  const { billId, beginDate, endDate, costTypeId, memberId, belongExact, belongUserIds } = validated(ctx, {
    query: categoryRecordsQuerySchema
  }).query
  const params: CategoryRecordsInput = {
    billId,
    beginDate,
    endDate,
    costTypeId,
    memberId,
    belongExact,
    belongUserIds
  }
  const [err, res] = await getCategoryRecords(params, currentUserId(ctx))
  if (res) ctx.body = new ResModel(res, '查询成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/mobile', validate({ query: mobileOverviewQuerySchema }), async (ctx: HttpContext) => {
  const { billId, beginDate, endDate, cumulativeIncome } = validated(ctx, { query: mobileOverviewQuerySchema }).query
  const params: MobileOverviewInput = { billId, beginDate, endDate, cumulativeIncome }
  const [err, res] = await getMobileOverview(params, currentUserId(ctx), getRequestLocale(ctx))
  if (res) ctx.body = new ResModel(res, '查询成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 近五年支出
router.get('/fiveYearCost', validate({ query: fiveYearCostQuerySchema }), async (ctx: HttpContext) => {
  const { billId } = validated(ctx, { query: fiveYearCostQuerySchema }).query
  const params: FiveYearCostInput = { billId }
  const [err, res] = await getCosts(params, currentUserId(ctx))
  if (res) ctx.body = new ResModel(res, '查询成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// 年度回顾。只含所选自然年，不含近五年序列
router.get('/annual-report', validate({ query: annualReportQuerySchema }), async (ctx: HttpContext) => {
  const { billId, year, timezone } = validated(ctx, { query: annualReportQuerySchema }).query
  const params: AnnualReportInput = { billId, year, timezone }
  const [err, res] = await getAnnualReport(params, currentUserId(ctx), getRequestLocale(ctx))
  if (res) ctx.body = new ResModel(res, '查询成功')
  else ctx.body = new ResModel(null, err, 'error')
})

export default router

