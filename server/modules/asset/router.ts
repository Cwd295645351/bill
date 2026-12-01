import { currentUserId } from '../../http/current-user'
import { queryString, readBody, type HttpContext } from '../../types/domain'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { xssData } from '../../utils/xss'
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
router.get('/members', async (ctx: HttpContext) => {
  const billId = queryString(ctx.query.billId)
  if (!(await guard(ctx, billId))) return
  const [err, res] = await MEMBER.getMemberList({ billId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/member', async (ctx: HttpContext) => {
  const data = readBody<AddMemberInput>(ctx)
  xssData(data)
  if (!(await guard(ctx, queryString(data.billId)))) return
  const [err, res] = await MEMBER.addMember(data)
  if (res) ctx.body = new ResModel(res, '创建成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/member', async (ctx: HttpContext) => {
  const data = readBody<EditMemberInput>(ctx)
  xssData(data)
  const billId = await billIdOfMember(queryString(data.id))
  if (!billId) {
    ctx.body = new ResModel(null, '成员不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await MEMBER.editMember(data)
  if (res) ctx.body = new ResModel(res, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.delete('/member', async (ctx: HttpContext) => {
  const id = queryString(ctx.query.id)
  const billId = await billIdOfMember(id)
  if (!billId) {
    ctx.body = new ResModel(null, '成员不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await MEMBER.delMember({ id })
  if (res) ctx.body = new ResModel(null, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// --- 资产管理 ---
router.get('/list', async (ctx: HttpContext) => {
  const billId = queryString(ctx.query.billId)
  const memberId = queryString(ctx.query.memberId)
  const type = queryString(ctx.query.type)
  const fourMoneyType = queryString(ctx.query.fourMoneyType)
  if (!(await guard(ctx, billId))) return
  const [err, res] = await ASSET.getAssetList({ billId, memberId, type, fourMoneyType })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/list-stats', async (ctx: HttpContext) => {
  const billId = queryString(ctx.query.billId)
  const memberId = queryString(ctx.query.memberId)
  if (!(await guard(ctx, billId))) return
  const [err, res] = await ASSET.getAssetListWithStats({ billId, memberId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/', async (ctx: HttpContext) => {
  const data = readBody<AddAssetInput>(ctx)
  xssData(data)
  if (!(await guard(ctx, queryString(data.billId)))) return
  const [err, res] = await ASSET.addAsset(data)
  if (res) ctx.body = new ResModel(res, '创建成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/', async (ctx: HttpContext) => {
  const data = readBody<EditAssetInput>(ctx)
  xssData(data)
  const billId = await billIdOfAsset(queryString(data.id))
  if (!billId) {
    ctx.body = new ResModel(null, '资产不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await ASSET.editAsset(data)
  if (res) ctx.body = new ResModel(res, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.delete('/', async (ctx: HttpContext) => {
  const id = queryString(ctx.query.id)
  const billId = await billIdOfAsset(id)
  if (!billId) {
    ctx.body = new ResModel(null, '资产不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await ASSET.delAsset({ id })
  if (res) ctx.body = new ResModel(null, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// --- 资产流水/盘点 ---
router.post('/record', async (ctx: HttpContext) => {
  const data = readBody<AddAssetRecordInput>(ctx)
  xssData(data)
  const billId = await billIdOfAsset(queryString(data.assetId))
  if (!billId) {
    ctx.body = new ResModel(null, '资产不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await RECORD.addAssetRecord(data)
  if (res) ctx.body = new ResModel(res, '盘点成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/records', async (ctx: HttpContext) => {
  const assetId = queryString(ctx.query.assetId)
  const startDate = queryString(ctx.query.startDate)
  const endDate = queryString(ctx.query.endDate)
  const page = queryString(ctx.query.page)
  const pageSize = queryString(ctx.query.pageSize)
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

router.put('/record', async (ctx: HttpContext) => {
  const data = readBody<EditAssetRecordInput>(ctx)
  xssData(data)
  const billId = await billIdOfRecord(queryString(data.id))
  if (!billId) {
    ctx.body = new ResModel(null, '盘点不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await RECORD.editAssetRecord(data)
  if (res) ctx.body = new ResModel(res, '编辑成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.delete('/record', async (ctx: HttpContext) => {
  const id = queryString(ctx.query.id)
  const billId = await billIdOfRecord(id)
  if (!billId) {
    ctx.body = new ResModel(null, '盘点不存在', 'error')
    return
  }
  if (!(await guard(ctx, billId))) return
  const [err, res] = await RECORD.delAssetRecord({ id })
  if (res) ctx.body = new ResModel(null, '删除成功')
  else ctx.body = new ResModel(null, err, 'error')
})

// --- 统计分析 ---
router.get('/overview', async (ctx: HttpContext) => {
  const billId = queryString(ctx.query.billId)
  const memberId = queryString(ctx.query.memberId)
  const asOf = queryString(ctx.query.asOf)
  if (!(await guard(ctx, billId))) return
  const [err, res] = await STATISTICS.getAssetOverview({ billId, memberId, asOf })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/sankey', async (ctx: HttpContext) => {
  const billId = queryString(ctx.query.billId)
  const memberId = queryString(ctx.query.memberId)
  if (!(await guard(ctx, billId))) return
  const [err, res] = await STATISTICS.getSankeyData({ billId, memberId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/four-money', async (ctx: HttpContext) => {
  const billId = queryString(ctx.query.billId)
  const memberId = queryString(ctx.query.memberId)
  if (!(await guard(ctx, billId))) return
  const [err, res] = await STATISTICS.getFourMoneySummary({ billId, memberId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/monthly-report', async (ctx: HttpContext) => {
  const billId = queryString(ctx.query.billId)
  const year = queryString(ctx.query.year)
  const memberId = queryString(ctx.query.memberId)
  if (!(await guard(ctx, billId))) return
  const [err, res] = await STATISTICS.getMonthlyReport({ billId, year: year || new Date().getFullYear(), memberId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/trend', async (ctx: HttpContext) => {
  const billId = queryString(ctx.query.billId)
  const startMonth = queryString(ctx.query.startMonth)
  const endMonth = queryString(ctx.query.endMonth)
  const grain = queryString(ctx.query.grain)
  const metric = queryString(ctx.query.metric)
  const memberId = queryString(ctx.query.memberId)
  if (!(await guard(ctx, billId))) return
  const [err, res] = await STATISTICS.getAssetTrend({ billId, startMonth, endMonth, grain, metric, memberId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/exchange-rate', async (ctx: HttpContext) => {
  const billId = queryString(ctx.query.billId)
  if (!(await guard(ctx, billId))) return
  const [err, res] = await EXCHANGE.getExchangeRate({ billId })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/exchange-rate', async (ctx: HttpContext) => {
  const data = readBody<SaveExchangeRateInput>(ctx)
  xssData(data)
  if (!(await guard(ctx, queryString(data.billId)))) return
  const [err, res] = await EXCHANGE.saveExchangeRate(data)
  if (res) ctx.body = new ResModel(res, '保存成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.post('/ledger', async (ctx: HttpContext) => {
  const data = readBody<LedgerInput>(ctx)
  xssData(data)
  if (!(await guard(ctx, queryString(data.billId)))) return
  const [err, res] = await buildLedger(data)
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.get('/retire-plan', async (ctx: HttpContext) => {
  const billId = queryString(ctx.query.billId)
  const memberId = queryString(ctx.query.memberId)
  const incomeYears = queryString(ctx.query.incomeYears)
  const expenseYears = queryString(ctx.query.expenseYears)
  const skipIdle = queryString(ctx.query.skipIdle)
  if (!(await guard(ctx, billId))) return
  const [err, res] = await getRetirePlan({ billId, memberId, incomeYears, expenseYears, skipIdle })
  if (res) ctx.body = new ResModel(res, '获取成功')
  else ctx.body = new ResModel(null, err, 'error')
})

router.put('/retire-plan', async (ctx: HttpContext) => {
  const data = readBody<SaveRetirePlanInput>(ctx)
  xssData(data)
  if (!(await guard(ctx, queryString(data.billId)))) return
  const [err, res] = await saveRetirePlan(data)
  if (res) ctx.body = new ResModel(res, '保存成功')
  else ctx.body = new ResModel(null, err, 'error')
})

export default router
