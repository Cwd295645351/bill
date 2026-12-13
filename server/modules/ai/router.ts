import { currentUserId } from '../../http/current-user'
import { readBody, type HttpContext } from '../../types/domain'
import KoaRouter from 'koa-router'
import { ResModel } from '../../http/res-model'
import { parseBatch, parseOne, resolveParseTimeZone } from './parse-service'
import { runParseImage } from './parse-image-service'
import { generateAnnualNarrative } from './narrative-service'
import { getAnnualReport, isValidReportYear } from '../overview'
import { resolveTimeZone } from '../../utils/timezone'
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

/** 待解析原文总字符上限 */
const MAX_TEXT_LENGTH = 20000
/** 单次最多解析的非空行数 */
const MAX_LINE_COUNT = 100
/** 单行记录字符上限 */
const MAX_LINE_LENGTH = 500
/** 一句话原文去空白后的长度上限 */
const MAX_PARSE_ONE_LENGTH = 2000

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
  if (typeof text !== 'string' || !text.trim()) {
    ctx.body = new ResModel(null, '解析内容不能为空', 'error')
    return
  }
  if (text.length > MAX_TEXT_LENGTH) {
    ctx.body = new ResModel(null, `解析内容不能超过 ${MAX_TEXT_LENGTH} 个字符`, 'error')
    return
  }
  const timeZone = resolveParseTimeZone(timezone)
  if (!timeZone.ok) {
    ctx.body = new ResModel(null, '时区不正确', 'error')
    return
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (lines.length > MAX_LINE_COUNT) {
    ctx.body = new ResModel(null, `每次最多解析 ${MAX_LINE_COUNT} 条记录`, 'error')
    return
  }
  if (lines.some((line) => line.length > MAX_LINE_LENGTH)) {
    ctx.body = new ResModel(null, `每条记录不能超过 ${MAX_LINE_LENGTH} 个字符`, 'error')
    return
  }

  // ② billId 必填与成员校验（缺账本不计次、不打上游）
  if (!billId) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, '请选择账本', 'error')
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
  if (!trimmed) {
    ctx.body = new ResModel(null, '解析内容不能为空', 'error')
    return
  }
  if (trimmed.length > MAX_PARSE_ONE_LENGTH) {
    ctx.body = new ResModel(null, `解析内容不能超过 ${MAX_PARSE_ONE_LENGTH} 个字符`, 'error')
    return
  }
  const timeZone = resolveParseTimeZone(timezone)
  if (!timeZone.ok) {
    ctx.body = new ResModel(null, '时区不正确', 'error')
    return
  }

  // ② billId 必填与成员校验（缺账本不计次）
  if (!billId) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, '请选择账本', 'error')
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
 * 编排顺序（不得颠倒，且与 parse-one 占次时机不同）：
 * ① 文件/时区 → ② billId 与成员 → ③ 类型 → ④ OCR 配置 → ⑤ AI 配置
 * → ⑥ 按序 OCR 拼接 → ⑦ 日额度占用 → ⑧ 文本结构化 → ⑨ 审计
 * OCR 及此前失败不计次；仅第 ⑦ 步成功后进入文本模型才计 1 次（与张数无关）。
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
  if (!fileField || (Array.isArray(fileField) && !fileField.length)) {
    ctx.body = new ResModel(null, '请选择 1～9 张图片', 'error')
    return
  }

  // ② billId 与成员（缺账本不计次）
  if (!billId) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    ctx.body = new ResModel(null, '请选择账本', 'error')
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
  if (!billId) {
    ctx.body = new ResModel(null, '账本id不能为空', 'error')
    return
  }
  const yearText = body.year === undefined || body.year === null ? '' : String(body.year)
  const year = Number(yearText)
  if (!/^\d{4}$/.test(yearText) || !isValidReportYear(year)) {
    ctx.body = new ResModel(null, '年份不正确', 'error')
    return
  }
  const timeZone = resolveTimeZone(body.timezone)
  if (!timeZone.ok) {
    ctx.body = new ResModel(null, '时区不正确', 'error')
    return
  }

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
  const [reportErr, report] = await getAnnualReport({ billId, year, timezone: timeZone.timeZone }, userId)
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
  const outcome = await generateAnnualNarrative(report)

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
  const body = readBody<{ billId?: string; sessionId?: string }>(ctx)
  const billId = body.billId ? String(body.billId) : ''
  const sessionId = body.sessionId ? String(body.sessionId) : ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  if (!billId || !sessionId) {
    ctx.body = new ResModel(null, '账本和会话不能为空', 'error')
    return
  }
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
  const billId = String(ctx.query.billId || '')
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  if (!billId) {
    ctx.body = new ResModel(null, '账本不能为空', 'error')
    return
  }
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
  const billId = String(ctx.query.billId || '')
  const sessionId = String(ctx.params.sessionId || '')
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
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
  const body = readBody<{ billId?: string }>(ctx)
  const billId = body.billId ? String(body.billId) : ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  if (!billId) {
    ctx.body = new ResModel(null, '账本不能为空', 'error')
    return
  }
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
  const billId = String(ctx.query.billId || '')
  const sessionId = String(ctx.params.sessionId || '')
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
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
  const billId = String(ctx.query.billId || '')
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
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
  const body = readBody<{
    billId?: string
    answerStyle?: preferenceStore.AnswerStyle
    amountFocus?: preferenceStore.AmountFocus
    note?: string | null
  }>(ctx)
  const billId = body.billId ? String(body.billId) : ''
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  if (!billId) {
    ctx.body = new ResModel(null, '账本不能为空', 'error')
    return
  }
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  if (
    body.answerStyle === undefined &&
    body.amountFocus === undefined &&
    body.note === undefined
  ) {
    ctx.body = new ResModel(null, '请至少提供一项偏好', 'error')
    return
  }
  const [err, preferences] = await preferenceStore.upsertPreferences(userId, billId, {
    answerStyle: body.answerStyle,
    amountFocus: body.amountFocus,
    note: body.note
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
  const billId = String(ctx.query.billId || '')
  if (!userId) {
    ctx.body = new ResModel(null, '请先登录', 'error')
    return
  }
  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    ctx.body = new ResModel(null, '不是该账本成员', 'error')
    return
  }
  const preferences = await preferenceStore.clearPreferences(userId, billId)
  ctx.body = new ResModel({ preferences }, 'ok')
})

export default router
