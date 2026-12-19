import { currentUserId } from '../../http/current-user'
import { queryString, readBody, type HttpContext } from '../../types/domain'
import type { Next } from 'koa'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'

import { getAnnualReport, isValidReportYear } from './annual-report'
import { getBlance, getCosts } from './query-service'
import { resolveTimeZone } from '../../utils/timezone'
import { getSettlement } from './settlement-route'
import { getCategoryRecords, getMobileOverview } from './mobile-view'
import { toTimestamp } from '../../utils/dateUtil'
import type {
  AnnualReportInput,
  BalanceRangeInput,
  CategoryRecordsInput,
  FiveYearCostInput,
  MobileOverviewInput,
  SettlementBody,
  SettlementInput
} from './types'
import VERSION from '../../config/version'

const router = new KoaRouter({ prefix: `/api/${VERSION}/overview` })

// 收支记录
router.get('/balance', async (ctx: HttpContext, next: Next) => {
  const query = ctx.query
  const billId = queryString(query.billId)
  const beginDate = queryString(query.beginDate)
  const endDate = queryString(query.endDate)
  const beginTs = toTimestamp(beginDate)
  const endTs = toTimestamp(endDate)
  if (!billId) ctx.body = new ResModel(null, '账本id不能未空', 'error')
  else if (!beginDate) ctx.body = new ResModel(null, '开始时间不能为空', 'error')
  else if (!endDate) ctx.body = new ResModel(null, '结束时间不能为空', 'error')
  else if (beginTs == null) ctx.body = new ResModel(null, '开始时间不正确', 'error')
  else if (endTs == null) ctx.body = new ResModel(null, '结束时间不正确', 'error')
  else {
    const params: BalanceRangeInput = { billId, beginDate: beginTs, endDate: endTs }
    const [err, res] = await getBlance(params, currentUserId(ctx))
    if (res) ctx.body = new ResModel(res, '查询成功')
    else ctx.body = new ResModel(null, err, 'error')
  }
})

// 多人分账。不影响上面的汇总接口
router.post('/settlement', async (ctx: HttpContext, next: Next) => {
  const data = readBody<SettlementBody>(ctx) || {}
  const billId = data.billId
  const beginDate = data.beginDate
  const endDate = data.endDate
  const beginTs = toTimestamp(beginDate)
  const endTs = toTimestamp(endDate)
  if (!billId) ctx.body = new ResModel(null, '账本id不能未空', 'error')
  else if (!beginDate) ctx.body = new ResModel(null, '开始时间不能为空', 'error')
  else if (!endDate) ctx.body = new ResModel(null, '结束时间不能为空', 'error')
  else if (beginTs == null) ctx.body = new ResModel(null, '开始时间不正确', 'error')
  else if (endTs == null) ctx.body = new ResModel(null, '结束时间不正确', 'error')
  else if (Object.prototype.hasOwnProperty.call(data, 'cumulativeIncome') && typeof data.cumulativeIncome !== 'boolean') {
    ctx.body = new ResModel(null, '按累计收入分参数不正确', 'error')
  } else {
    const params: SettlementInput = {
      billId,
      beginDate: beginTs,
      endDate: endTs,
      cumulativeIncome: data.cumulativeIncome === true
    }
    const [err, res] = await getSettlement(params, currentUserId(ctx))
    if (res) ctx.body = new ResModel(res, '查询成功')
    else ctx.body = new ResModel(null, err, 'error')
  }
})

/** 精确归属查询串。空表示公共「全部」；含空段或重复则无效 */
const parseExactBelongIds = (raw: string | undefined): string[] | null => {
  if (raw == null || raw === '') return []
  const ids = raw.split(',').map((item) => item.trim())
  if (ids.some((id) => !id)) return null
  if (new Set(ids).size !== ids.length) return null
  return ids
}

// 分类明细。手机和电脑点开某一支出分类时共用，只读
router.get('/records', async (ctx: HttpContext, next: Next) => {
  const query = ctx.query
  const billId = queryString(query.billId)
  const beginDate = queryString(query.beginDate)
  const endDate = queryString(query.endDate)
  const costTypeId = queryString(query.costTypeId)
  const belongExact = queryString(query.belongExact) === 'true'
  const exactIds = belongExact ? parseExactBelongIds(queryString(query.belongUserIds)) : []
  if (!billId) ctx.body = new ResModel(null, '账本id不能未空', 'error')
  else if (!beginDate) ctx.body = new ResModel(null, '开始时间不能为空', 'error')
  else if (!endDate) ctx.body = new ResModel(null, '结束时间不能为空', 'error')
  else if (!costTypeId) ctx.body = new ResModel(null, '分类不能为空', 'error')
  else if (belongExact && exactIds == null) ctx.body = new ResModel(null, '归属人列表无效', 'error')
  else {
    const params: CategoryRecordsInput = {
      billId,
      beginDate,
      endDate,
      costTypeId,
      memberId: queryString(query.memberId),
      belongExact,
      belongUserIds: belongExact ? exactIds || [] : undefined
    }
    const [err, res] = await getCategoryRecords(params, currentUserId(ctx))
    if (res) ctx.body = new ResModel(res, '查询成功')
    else ctx.body = new ResModel(null, err, 'error')
  }
})

router.get('/mobile', async (ctx: HttpContext, next: Next) => {
  const query = ctx.query
  const billId = queryString(query.billId)
  const beginDate = queryString(query.beginDate)
  const endDate = queryString(query.endDate)
  const cumulativeText = queryString(query.cumulativeIncome)
  const cumulativeInvalid = query.cumulativeIncome !== undefined && cumulativeText !== 'true' && cumulativeText !== 'false'
  if (!billId) ctx.body = new ResModel(null, '账本id不能未空', 'error')
  else if (!beginDate) ctx.body = new ResModel(null, '开始时间不能为空', 'error')
  else if (!endDate) ctx.body = new ResModel(null, '结束时间不能为空', 'error')
  else if (cumulativeInvalid) {
    ctx.body = new ResModel(null, '按累计收入分参数不正确', 'error')
  } else {
    const params: MobileOverviewInput = {
      billId,
      beginDate,
      endDate,
      cumulativeIncome: cumulativeText === 'true'
    }
    const [err, res] = await getMobileOverview(params, currentUserId(ctx))
    if (res) ctx.body = new ResModel(res, '查询成功')
    else ctx.body = new ResModel(null, err, 'error')
  }
})

// 近五年支出
router.get('/fiveYearCost', async (ctx: HttpContext, next: Next) => {
  const billId = queryString(ctx.query.billId)
  if (!billId) ctx.body = new ResModel(null, '账本id不能未空', 'error')
  else {
    const params: FiveYearCostInput = { billId }
    const [err, res] = await getCosts(params, currentUserId(ctx))
    if (res) ctx.body = new ResModel(res, '查询成功')
    else ctx.body = new ResModel(null, err, 'error')
  }
})

// 年度回顾。只含所选自然年，不含近五年序列
router.get('/annual-report', async (ctx: HttpContext, next: Next) => {
  const query = ctx.query
  const billId = queryString(query.billId)
  const yearText = queryString(query.year)
  if (!billId) {
    ctx.body = new ResModel(null, '账本id不能为空', 'error')
    return
  }
  const year = yearText ? Number(yearText) : undefined
  if (yearText && (!/^\d{4}$/.test(yearText) || !isValidReportYear(year))) {
    ctx.body = new ResModel(null, '年份不正确', 'error')
    return
  }
  const timeZone = resolveTimeZone(queryString(query.timezone))
  if (!timeZone.ok) {
    ctx.body = new ResModel(null, '时区不正确', 'error')
    return
  }
  const params: AnnualReportInput = { billId, year, timezone: timeZone.timeZone }
  const [err, res] = await getAnnualReport(params, currentUserId(ctx))
  if (res) ctx.body = new ResModel(res, '查询成功')
  else ctx.body = new ResModel(null, err, 'error')
})

export default router
