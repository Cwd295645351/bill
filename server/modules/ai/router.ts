import { currentUserId } from '../../http/current-user'
import { getRequestLocale } from '../../http/locale'
import { readBody, type HttpContext } from '../../types/domain'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { billIdSchema, parseOrFail, pickUploadFiles, VALIDATION_MSG } from '../../http/validate'
import {
  annualNarrativeBodySchema,
  chatAbortBodySchema,
  chatBillIdSchema,
  chatSessionParamsSchema,
  parseBatchInputSchema,
  parseOneInputSchema,
  putPreferencesFieldsSchema
} from './schema'
import { parseBatch, parseOne } from './parse-service'
import { runParseImage } from './parse-image-service'
import { generateAnnualNarrative } from './narrative-service'
import { getAnnualReport } from '../overview'
import type {
  ParseBatchInput,
  ParseBatchResult,
  ParseImageResult,
  ParseOneInput,
  ParseOneResult
} from './types'
import { loadTypeLists } from '../catalog/service'
import VERSION from '../../config/version'
import { readBillRole } from '../access'
import * as AI_CONFIG from '../../config/ai'
import {
  acquireDailyQuota,
  peekDailyQuota,
  messageFor,
  RateLimitUnavailableError,
  writeAiAudit,
  type AiErrorCategory
} from '../../utils/ai'
import { handleChat } from './chat-service'
import { abortActiveStream } from './active-streams'
import * as chatStore from './chat-store'
import * as preferenceStore from './preference-store'
import type { UIMessage } from 'ai'

const router = new KoaRouter({ prefix: `/api/${VERSION}/ai` })

/** 把账本类型名单收成未隐藏白名单 */
const normalizeVisibleTypes = (list: unknown) => {
  const rows = (Array.isArray(list) ? list : []) as {
    id?: string
    name?: string
    hidden?: boolean | null
  }[]
  return rows
    .filter((item) => item && !item.hidden && item.id != null && typeof item.name === 'string')
    .map((item) => ({ id: String(item.id), name: String(item.name || '').trim() }))
    .filter((item) => item.id && item.name)
}

/**
 * 批量解析支出记录。
 * 编排顺序（不得颠倒）：① 输入校验（含时区） → ② billId 必填与成员校验
 * → 按账本加载可见支出类型 → ③ 未配置检测 → ④ Redis 日额度占用 → ⑤ 上游调用 → ⑥ 审计
 */
router.post('/parse-batch', async (ctx: HttpContext) => {
  const started = Date.now()
  const userId = currentUserId(ctx) || ''
  const body = readBody<ParseBatchInput>(ctx)
  const { text, billId: rawBillId, timezone } = body
  const billId =
    rawBillId === undefined || rawBillId === null || rawBillId === '' ? '' : String(rawBillId)

  const durationMs = () => Date.now() - started
  const audit = (fields: {
    upstreamRequested: boolean
    outcome: 'success' | 'error'
    errorCategory: AiErrorCategory
    usage?: unknown
    dailyCount?: number
  }) => {
    writeAiAudit({
      userId,
      billId: billId || null,
      capability: 'parse-batch',
      durationMs: durationMs(),
      ...fields
    })
  }

  // ① 输入校验（不计次、可不打审计）
  const parsedBatch = parseOrFail(ctx, parseBatchInputSchema, body)
  if (!parsedBatch) return
  const { lines } = parsedBatch
  const timeZone = { ok: true as const, timeZone: parsedBatch.timeZone }

  // ② billId 必填与成员校验（缺账本不计次、不打上游；保持缺账本审计写入）
  const parsedBillId = billIdSchema.safeParse(rawBillId)
  if (!parsedBillId.success) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, VALIDATION_MSG.BILL_ID_REQUIRED, 'error')
    return
  }
  if (!userId) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, messageFor('forbidden_bill'), 'error')
    return
  }
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, messageFor('forbidden_bill'), 'error')
    return
  }

  const { costTypes, incomesTypes } = await loadTypeLists(billId)
  const normalizedCostTypes = normalizeVisibleTypes(costTypes)
  const normalizedIncomeTypes = normalizeVisibleTypes(incomesTypes)
  if (normalizedCostTypes.length === 0 && normalizedIncomeTypes.length === 0) {
    ctx.body = new ResModel(null, '当前账本没有可解析的类型', 'error')
    return
  }

  // ③ 未配置检测（不计次、不打上游）
  if (!AI_CONFIG.apiKey) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'not_configured' })
    ctx.body = new ResModel(null, messageFor('not_configured'), 'error')
    return
  }

  // ④ Redis 日额度占用（每次请求计 1 次；不可用则失败关闭）
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  let dailyCount: number | undefined
  try {
    const acquired = await acquireDailyQuota(userId)
    if (!acquired.ok) {
      audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'rate_limited' })
      ctx.body = new ResModel(null, messageFor('rate_limited'), 'error')
      return
    }
    dailyCount = acquired.count
  } catch (err) {
    if (err instanceof RateLimitUnavailableError) {
      console.error('AI 日额度存储不可用：', err.message)
      audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'rate_limit_unavailable' })
      ctx.body = new ResModel(null, messageFor('rate_limit_unavailable'), 'error')
      return
    }
    throw err
  }

  // ⑤ 上游调用（经 AiClient）
  const outcome = await parseBatch(lines, normalizedCostTypes, normalizedIncomeTypes, timeZone.timeZone)

  // ⑥ 审计
  if (outcome.ok) {
    audit({
      upstreamRequested: true,
      outcome: 'success',
      errorCategory: 'none',
      usage: outcome.usage,
      dailyCount
    })
    const data: ParseBatchResult = outcome.data
    ctx.body = new ResModel(data, '批量解析成功')
    return
  }

  audit({
    upstreamRequested: outcome.upstreamRequested,
    outcome: 'error',
    errorCategory: outcome.errorCategory,
    usage: outcome.usage,
    dailyCount
  })
  ctx.body = new ResModel(null, outcome.message, 'error')
})

/**
 * 一句话解析记账草稿。
 * 编排顺序（不得颠倒）：① 原文、长度、时区 → ② billId 必填与成员校验
 * → 按账本加载未隐藏类型 → ③ 未配置检测 → ④ Redis 日额度占用 → ⑤ 上游调用 → ⑥ 审计
 */
router.post('/parse-one', async (ctx: HttpContext) => {
  const started = Date.now()
  const userId = currentUserId(ctx) || ''
  const body = readBody<ParseOneInput>(ctx)
  const { text, billId: rawBillId, timezone } = body
  const billId =
    rawBillId === undefined || rawBillId === null || rawBillId === '' ? '' : String(rawBillId)
  const trimmed = typeof text === 'string' ? text.trim() : ''

  const durationMs = () => Date.now() - started
  const audit = (fields: {
    upstreamRequested: boolean
    outcome: 'success' | 'error'
    errorCategory: AiErrorCategory
    usage?: unknown
    dailyCount?: number
  }) => {
    writeAiAudit({
      userId,
      billId: billId || null,
      capability: 'parse-one',
      durationMs: durationMs(),
      ...fields
    })
  }

  // ① 输入校验（不计次、可不打审计）
  const parsedOne = parseOrFail(ctx, parseOneInputSchema, body)
  if (!parsedOne) return
  const timeZone = { ok: true as const, timeZone: parsedOne.timeZone }

  // ② billId 必填与成员校验（缺账本不计次；保持缺账本审计写入）
  const parsedOneBillId = billIdSchema.safeParse(rawBillId)
  if (!parsedOneBillId.success) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, VALIDATION_MSG.BILL_ID_REQUIRED, 'error')
    return
  }
  if (!userId) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, messageFor('forbidden_bill'), 'error')
    return
  }
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, messageFor('forbidden_bill'), 'error')
    return
  }

  const { costTypes, incomesTypes } = await loadTypeLists(billId)
  const normalizedCostTypes = normalizeVisibleTypes(costTypes)
  const normalizedIncomeTypes = normalizeVisibleTypes(incomesTypes)
  if (normalizedCostTypes.length === 0 && normalizedIncomeTypes.length === 0) {
    ctx.body = new ResModel(null, '当前账本没有可解析的类型', 'error')
    return
  }

  // ③ 未配置检测（不计次、不打上游）
  if (!AI_CONFIG.apiKey) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'not_configured' })
    ctx.body = new ResModel(null, messageFor('not_configured'), 'error')
    return
  }

  // ④ Redis 日额度占用（每次请求计 1 次；不可用则失败关闭）
  let dailyCount: number | undefined
  try {
    const acquired = await acquireDailyQuota(userId)
    if (!acquired.ok) {
      audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'rate_limited' })
      ctx.body = new ResModel(null, messageFor('rate_limited'), 'error')
      return
    }
    dailyCount = acquired.count
  } catch (err) {
    if (err instanceof RateLimitUnavailableError) {
      console.error('AI 日额度存储不可用：', err.message)
      audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'rate_limit_unavailable' })
      ctx.body = new ResModel(null, messageFor('rate_limit_unavailable'), 'error')
      return
    }
    throw err
  }

  // ⑤ 上游调用（经 AiClient）
  const outcome = await parseOne(trimmed, normalizedCostTypes, normalizedIncomeTypes, timeZone.timeZone)

  // ⑥ 审计（不含密钥、提示词和正文）
  if (outcome.ok) {
    audit({
      upstreamRequested: true,
      outcome: 'success',
      errorCategory: 'none',
      usage: outcome.usage,
      dailyCount
    })
    const data: ParseOneResult = { items: outcome.data }
    ctx.body = new ResModel(data, '解析成功')
    return
  }

  audit({
    upstreamRequested: outcome.upstreamRequested,
    outcome: 'error',
    errorCategory: outcome.errorCategory,
    usage: outcome.usage,
    dailyCount
  })
  ctx.body = new ResModel(null, outcome.message, 'error')
})

/**
 * 账单列表截图解析。
 * 编排：文件/账本/类型校验 → 日额度占用 → OCR → 文本结构化 → 审计。
 * 即将调用 OCR 前计 1 次（与张数无关），防止刷云端识别。
 */
router.post('/parse-image', async (ctx: HttpContext) => {
  const started = Date.now()
  const userId = currentUserId(ctx) || ''
  const body = readBody<{ billId?: string | null; timezone?: string | null }>(ctx)
  const billId =
    body.billId === undefined || body.billId === null || body.billId === '' ? '' : String(body.billId)
  const fileField = ctx.request.files && ctx.request.files.file

  const durationMs = () => Date.now() - started
  const audit = (fields: {
    upstreamRequested: boolean
    outcome: 'success' | 'error'
    errorCategory: AiErrorCategory
    usage?: unknown
    dailyCount?: number
  }) => {
    writeAiAudit({
      userId,
      billId: billId || null,
      capability: 'parse-image',
      durationMs: durationMs(),
      ...fields
    })
  }

  // ① 至少有文件字段（细校验在 service；缺文件不计次、可不打审计）
  const uploadFiles = pickUploadFiles(ctx)
  if (!fileField || uploadFiles.length === 0) {
    ctx.body = new ResModel(null, '请选择 1～9 张图片', 'error')
    return
  }

  // ② billId 与成员（缺账本不计次；保持缺账本审计写入）
  const parsedImgBillId = billIdSchema.safeParse(body.billId)
  if (!parsedImgBillId.success) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, VALIDATION_MSG.BILL_ID_REQUIRED, 'error')
    return
  }
  if (!userId) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, messageFor('forbidden_bill'), 'error')
    return
  }
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, messageFor('forbidden_bill'), 'error')
    return
  }

  // ③ 类型
  const { costTypes, incomesTypes } = await loadTypeLists(billId)
  const normalizedCostTypes = normalizeVisibleTypes(costTypes)
  const normalizedIncomeTypes = normalizeVisibleTypes(incomesTypes)
  if (normalizedCostTypes.length === 0 && normalizedIncomeTypes.length === 0) {
    ctx.body = new ResModel(null, '当前账本没有可解析的类型', 'error')
    return
  }

  const outcome = await runParseImage({
    files: fileField,
    billId,
    timezone: body.timezone,
    costTypes: normalizedCostTypes,
    incomeTypes: normalizedIncomeTypes,
    acquireQuota: async () => {
      try {
        const acquired = await acquireDailyQuota(userId)
        if (!acquired.ok) {
          return { ok: false as const, message: messageFor('rate_limited'), category: 'rate_limited' as const }
        }
        return { ok: true as const, count: acquired.count }
      } catch (err) {
        if (err instanceof RateLimitUnavailableError) {
          console.error('AI 日额度存储不可用：', err.message)
          return {
            ok: false as const,
            message: messageFor('rate_limit_unavailable'),
            category: 'rate_limit_unavailable' as const
          }
        }
        throw err
      }
    }
  })

  if (outcome.ok) {
    audit({
      upstreamRequested: true,
      outcome: 'success',
      errorCategory: 'none',
      usage: outcome.usage,
      dailyCount: outcome.dailyCount
    })
    const data: ParseImageResult = { items: outcome.items }
    ctx.body = new ResModel(data, '解析成功')
    return
  }

  if (!outcome.skipAudit) {
    const category: AiErrorCategory =
      outcome.errorCategory === 'validation' ? 'upstream_invalid' : outcome.errorCategory
    audit({
      upstreamRequested: outcome.upstreamRequested,
      outcome: 'error',
      errorCategory: category,
      usage: outcome.usage,
      dailyCount: outcome.dailyCount
    })
  }
  ctx.body = new ResModel(null, outcome.message, 'error')
})

/** 年度文字请求体。金额、分类、洞察一律忽略，只读这三项 */
interface AnnualNarrativeBody {
  billId?: string | null
  year?: number | string | null
  timezone?: string | null
}

/**
 * 生成年度文字。
 * 编排顺序（不得颠倒）：① 输入校验 → ② 成员校验 → ③ 未配置检测
 * → 服务端重算年报 → ④ Redis 日额度占用 → ⑤ 上游调用与正文检查 → ⑥ 审计
 * 调用前被拒绝的请求不占次数；一旦已向上游发起调用，无论正文是否合格都占用 1 次。
 */
router.post('/annual-narrative', async (ctx: HttpContext) => {
  const started = Date.now()
  const userId = currentUserId(ctx) || ''
  const body = readBody<AnnualNarrativeBody>(ctx)
  const billId = body.billId === undefined || body.billId === null ? '' : String(body.billId)

  const audit = (fields: {
    upstreamRequested: boolean
    outcome: 'success' | 'error'
    errorCategory: AiErrorCategory
    usage?: unknown
    dailyCount?: number
  }) => {
    writeAiAudit({
      userId,
      billId: billId || null,
      capability: 'annual-narrative',
      durationMs: Date.now() - started,
      ...fields
    })
  }

  // ① 输入校验（不计次、不打审计）
  const parsedAnnual = parseOrFail(ctx, annualNarrativeBodySchema, body)
  if (!parsedAnnual) return
  const { year } = parsedAnnual
  const timeZone = { ok: true as const, timeZone: parsedAnnual.timezone }

  // ② 成员校验（非成员不计次、不返回金额）
  const member = userId ? await readBillRole(userId, billId) : null
  if (!member || member.kind !== 'member') {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }

  // ③ 未配置检测（不计次、不打上游）
  if (!AI_CONFIG.apiKey) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'not_configured' })
    ctx.body = new ResModel(null, messageFor('not_configured'), 'error')
    return
  }

  // 服务端按该年重算年报，不采用请求体里的任何数字
  const locale = getRequestLocale(ctx)
  const [reportErr, report] = await getAnnualReport({ billId, year, timezone: timeZone.timeZone }, userId, locale)
  if (!report) {
    ctx.body = new ResModel(null, reportErr || '查询失败', 'error')
    return
  }

  // ④ Redis 日额度占用（失败关闭）
  let dailyCount: number | undefined
  try {
    const acquired = await acquireDailyQuota(userId)
    if (!acquired.ok) {
      audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'rate_limited' })
      ctx.body = new ResModel(null, messageFor('rate_limited'), 'error')
      return
    }
    dailyCount = acquired.count
  } catch (err) {
    if (err instanceof RateLimitUnavailableError) {
      console.error('AI 日额度存储不可用：', err.message)
      audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'rate_limit_unavailable' })
      ctx.body = new ResModel(null, messageFor('rate_limit_unavailable'), 'error')
      return
    }
    throw err
  }

  // ⑤ 上游调用与正文检查
  const outcome = await generateAnnualNarrative(report, locale)

  // ⑥ 审计（不含密钥、提示词和正文）
  audit({
    upstreamRequested: outcome.upstreamRequested,
    outcome: outcome.ok ? 'success' : 'error',
    errorCategory: outcome.errorCategory,
    usage: outcome.usage,
    dailyCount
  })
  if (outcome.ok) {
    // 页面只用这三项与自身数字对照，判断生成期间账目是否有变化，其余年报字段不返回
    const comparedTotals = {
      totalExpense: report.totalExpense,
      totalConsumption: report.totalConsumption,
      totalIncome: report.totalIncome
    }
    ctx.body = new ResModel({ year, narrative: outcome.narrative, report: comparedTotals }, '生成成功')
    return
  }
  ctx.body = new ResModel(null, outcome.message, 'error')
})

/**
 * 助手问数（UI Message Stream 或短答 JSON）
 */
router.post('/chat', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx) || ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const body = readBody<{
    billId?: string
    sessionId?: string
    timezone?: string
    locale?: string
    messages?: UIMessage[]
  }>(ctx)
  const result = await handleChat(ctx, body, userId)
  if (result === 'streamed') return
  ctx.body = new ResModel(
    result.sessionId ? { sessionId: result.sessionId } : null,
    result.message,
    'error'
  )
})

/**
 * 显式中止该会话正在跑的问答（「停止」按钮、删除会话）。
 * 与连接断开互补：不依赖代理是否传递 close，任何链路都能立刻停掉上游生成。
 */
router.post('/chat/abort', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx) || ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const parsed = parseOrFail(ctx, chatAbortBodySchema, ctx.request.body ?? {})
  if (!parsed) return
  const { billId, sessionId } = parsed
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  // 没有在跑的流也返回成功（aborted: false），前端不必关心时序
  const aborted = abortActiveStream(userId, billId, sessionId)
  ctx.body = new ResModel({ aborted }, 'ok')
})

/** 会话列表 */
router.get('/chat/sessions', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx) || ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const parsed = parseOrFail(ctx, chatBillIdSchema, ctx.query)
  if (!parsed) return
  const { billId } = parsed
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  const sessions = await chatStore.listSessions(userId, billId)
  const groups = chatStore.groupSessions(sessions)
  ctx.body = new ResModel({ groups }, 'ok')
})

/** 会话详情 */
router.get('/chat/sessions/:sessionId', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx) || ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const parsedParams = parseOrFail(ctx, chatSessionParamsSchema, ctx.params)
  if (!parsedParams) return
  const parsedQuery = parseOrFail(ctx, chatBillIdSchema, ctx.query)
  if (!parsedQuery) return
  const { sessionId } = parsedParams
  const { billId } = parsedQuery
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  const owned = await chatStore.getOwnedSession(sessionId, userId, billId)
  if (!owned) {
    ctx.body = new ResModel(null, '会话不存在', 'error')
    return
  }
  const messages = await chatStore.listMessages(sessionId)
  ctx.body = new ResModel(
    { sessionId, title: owned.title, messages },
    'ok'
  )
})

/** 开启新对话 */
router.post('/chat/sessions', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx) || ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const parsed = parseOrFail(ctx, chatBillIdSchema, ctx.request.body ?? {})
  if (!parsed) return
  const { billId } = parsed
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  const created = await chatStore.createSession(userId, billId)
  ctx.body = new ResModel(created, 'ok')
})

/** 软删会话 */
router.delete('/chat/sessions/:sessionId', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx) || ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const parsedParams = parseOrFail(ctx, chatSessionParamsSchema, ctx.params)
  if (!parsedParams) return
  const parsedQuery = parseOrFail(ctx, chatBillIdSchema, ctx.query)
  if (!parsedQuery) return
  const { sessionId } = parsedParams
  const { billId } = parsedQuery
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  // 先中止在跑的流再软删（FR-012d）；没有在跑的流时 abort 为 no-op
  abortActiveStream(userId, billId, sessionId)
  const ok = await chatStore.softDeleteSession(sessionId, userId, billId)
  if (!ok) {
    ctx.body = new ResModel(null, '会话不存在', 'error')
    return
  }
  ctx.body = new ResModel({ sessionId }, 'ok')
})

/** 偏好 GET */
router.get('/chat/preferences', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx) || ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const parsed = parseOrFail(ctx, chatBillIdSchema, ctx.query)
  if (!parsed) return
  const { billId } = parsed
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  const preferences = await preferenceStore.getPreferences(userId, billId)
  ctx.body = new ResModel({ preferences }, 'ok')
})

/** 偏好 PUT */
router.put('/chat/preferences', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx) || ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const rawBody = ctx.request.body ?? {}
  const parsedBill = parseOrFail(ctx, chatBillIdSchema, rawBody)
  if (!parsedBill) return
  const { billId } = parsedBill
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  const parsedPrefs = parseOrFail(ctx, putPreferencesFieldsSchema, rawBody)
  if (!parsedPrefs) return
  const [err, preferences] = await preferenceStore.upsertPreferences(userId, billId, {
    answerStyle: parsedPrefs.answerStyle,
    amountFocus: parsedPrefs.amountFocus,
    note: parsedPrefs.note
  })
  if (err) {
    ctx.body = new ResModel(null, err, 'error')
    return
  }
  ctx.body = new ResModel({ preferences }, 'ok')
})

/** 偏好清空 */
router.delete('/chat/preferences', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx) || ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const parsed = parseOrFail(ctx, chatBillIdSchema, ctx.query)
  if (!parsed) return
  const { billId } = parsed
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  const preferences = await preferenceStore.clearPreferences(userId, billId)
  ctx.body = new ResModel({ preferences }, 'ok')
})

/**
 * 当日智能额度只读查看。不计次、不 INCR。
 */
router.get('/quota', async (ctx: HttpContext) => {
  const userId = currentUserId(ctx) || ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const parsed = parseOrFail(ctx, chatBillIdSchema, ctx.query)
  if (!parsed) return
  const { billId } = parsed
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  try {
    const quota = await peekDailyQuota(userId)
    ctx.body = new ResModel(quota, 'ok')
  } catch (err) {
    if (err instanceof RateLimitUnavailableError) {
      ctx.body = new ResModel(null, messageFor('rate_limit_unavailable'), 'error')
      return
    }
    throw err
  }
})

export default router


