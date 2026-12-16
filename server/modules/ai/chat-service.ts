/**
 * 助手问数编排：成员校验 → 会话绑定 → 规则快拒 → 占次 → 意图 → 流式/短答 → 落库。
 */
import type { ServerResponse } from 'http'
import {
  createUIMessageStream,
  pipeUIMessageStreamToResponse,
  type UIMessage,
  type UIMessageChunk
} from 'ai'
import type { HttpContext } from '../../types/domain'
import * as AI_CONFIG from '../../config/ai'
import {
  acquireDailyQuota,
  isAiConfigured,
  messageFor,
  RateLimitUnavailableError,
  writeAiAudit,
  type AiErrorCategory
} from '../../utils/ai'
import { readBillRole } from '../access'
import { resolveTimeZone } from '../../utils/timezone'
import * as chatStore from './chat-store'
import * as preferenceStore from './preference-store'
import {
  classifyIntent,
  isToolIntent,
  replyForIntent,
  ruleFastReject,
  type ChatIntent
} from './intent-gate'
import { runAskStream } from './agent-runtime'
import { acquireSessionExclusive, registerActiveStream } from './active-streams'

const MAX_TEXT = 2000

const todayLabel = (timeZone: string) => {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short'
  }).format(new Date())
  return parts
}

const extractLastUserText = (messages: UIMessage[]): string => {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]
    if (m.role !== 'user') continue
    const parts = Array.isArray(m.parts) ? m.parts : []
    const texts = parts
      .filter((p): p is { type: 'text'; text: string } => p.type === 'text' && typeof (p as { text?: string }).text === 'string')
      .map((p) => p.text)
    if (texts.length) return texts.join('\n').trim()
    // 兼容旧 content 字段
    const content = (m as { content?: unknown }).content
    if (typeof content === 'string') return content.trim()
  }
  return ''
}

export type ChatJsonResult = {
  ok: false
  message: string
  sessionId?: string
}

type ChatStreamContext = Pick<HttpContext, 'respond' | 'res' | 'req'> & { res: ServerResponse }

/** 短答也走 UI Message Stream，便于 @ai-sdk/vue useChat 统一消费 */
const streamPlainReply = (ctx: ChatStreamContext, text: string, sessionId: string, intent?: string) => {
  ctx.respond = false
  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      const messageId = cryptoRandomId()
      const textId = cryptoRandomId()
      writer.write({ type: 'start', messageId })
      writer.write({ type: 'text-start', id: textId })
      writer.write({ type: 'text-delta', id: textId, delta: text })
      writer.write({ type: 'text-end', id: textId })
      writer.write({ type: 'finish', finishReason: 'stop' })
    }
  })
  pipeUIMessageStreamToResponse({
    response: ctx.res,
    headers: {
      'X-Session-Id': sessionId,
      ...(intent ? { 'X-Chat-Intent': intent } : {})
    },
    stream
  })
}

const cryptoRandomId = () => `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

/**
 * 处理问数：错误返回 JSON；成功（含拒答）一律流式写入 ctx。
 */
export const handleChat = async (
  ctx: ChatStreamContext,
  body: {
    billId?: string
    sessionId?: string
    timezone?: string
    messages?: UIMessage[]
  },
  userId: string
): Promise<'streamed' | ChatJsonResult> => {
  const started = Date.now()
  const billId = body.billId ? String(body.billId) : ''
  const messages = Array.isArray(body.messages) ? body.messages : []
  const userText = extractLastUserText(messages)

  const audit = (fields: {
    upstreamRequested: boolean
    outcome: 'success' | 'error'
    errorCategory: AiErrorCategory
    usage?: unknown
    dailyCount?: number
    intent?: string
  }) => {
    writeAiAudit({
      userId,
      billId: billId || null,
      capability: 'chat',
      durationMs: Date.now() - started,
      upstreamRequested: fields.upstreamRequested,
      outcome: fields.outcome,
      errorCategory: fields.errorCategory,
      usage: fields.usage,
      dailyCount: fields.dailyCount,
      intent: fields.intent ? String(fields.intent).slice(0, 64) : undefined
    })
    if (fields.intent) {
      console.info('[ai-audit-intent]', JSON.stringify({ intent: fields.intent, billId, userId }))
    }
  }

  if (!billId) return { ok: false, message: '账本不能为空' }
  if (!userText) return { ok: false, message: '请输入问题' }
  if ([...userText].length > MAX_TEXT) return { ok: false, message: `问题不能超过 ${MAX_TEXT} 字` }

  const tz = resolveTimeZone(body.timezone)
  if (!tz.ok) return { ok: false, message: '时区不正确' }

  const member = await readBillRole(userId, billId)
  if (member.kind !== 'member') {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'forbidden_bill' })
    return { ok: false, message: '不是该账本成员' }
  }

  // 绑定/创建会话
  let sessionId = body.sessionId ? String(body.sessionId) : ''
  if (sessionId) {
    const owned = await chatStore.getOwnedSession(sessionId, userId, billId)
    if (!owned) return { ok: false, message: '会话不存在' }
  } else {
    const created = await chatStore.createSession(userId, billId)
    sessionId = created.sessionId
  }

  // 同一会话落库互斥：停止后马上再问时，等上一轮收尾写完
  const releaseSession = await acquireSessionExclusive(userId, billId, sessionId)
  let holdUntilPersist = false
  try {

  // 规则快拒（不计次，落库）
  const fast = ruleFastReject(userText)
  if (fast) {
    await chatStore.appendTurn({
      sessionId,
      userId,
      billId,
      userContent: userText,
      assistantContent: fast.reply
    })
    audit({
      upstreamRequested: false,
      outcome: 'success',
      errorCategory: 'none',
      intent: fast.intent
    })
    streamPlainReply(ctx, fast.reply, sessionId, fast.intent)
    return 'streamed'
  }

  if (!isAiConfigured() || !AI_CONFIG.apiKey) {
    audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'not_configured' })
    return { ok: false, message: messageFor('not_configured'), sessionId }
  }

  let dailyCount: number | undefined
  try {
    const acquired = await acquireDailyQuota(userId)
    if (!acquired.ok) {
      audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'rate_limited' })
      return { ok: false, message: messageFor('rate_limited'), sessionId }
    }
    dailyCount = acquired.count
  } catch (err) {
    if (err instanceof RateLimitUnavailableError) {
      audit({ upstreamRequested: false, outcome: 'error', errorCategory: 'rate_limit_unavailable' })
      return { ok: false, message: messageFor('rate_limit_unavailable'), sessionId }
    }
    throw err
  }

  const recent = await chatStore.loadRecentMessages(sessionId)
  const recentUsers = recent.filter((m) => m.role === 'user').map((m) => m.content)
  const classified = await classifyIntent(userText, recentUsers)
  const intent: ChatIntent = classified.intent

  // 偏好分支
  if (intent === 'set_preference') {
    const style = /详细/.test(userText) ? 'detailed' : /简洁|简短/.test(userText) ? 'concise' : undefined
    const focus = /总支出/.test(userText) ? 'expense' : /总消费/.test(userText) ? 'consumption' : undefined
    const patch: Parameters<typeof preferenceStore.upsertPreferences>[2] = {}
    if (style) patch.answerStyle = style
    if (focus) patch.amountFocus = focus
    if (!style && !focus) patch.answerStyle = 'concise'
    const [err, prefs] = await preferenceStore.upsertPreferences(userId, billId, patch)
    const reply = err
      ? err
      : `已更新助手偏好：风格 ${prefs!.answerStyle}，侧重点 ${prefs!.amountFocus}。`
    await chatStore.appendTurn({
      sessionId,
      userId,
      billId,
      userContent: userText,
      assistantContent: reply
    })
    audit({
      upstreamRequested: true,
      outcome: 'success',
      errorCategory: 'none',
      dailyCount,
      intent
    })
    streamPlainReply(ctx, reply, sessionId, intent)
    return 'streamed'
  }

  if (intent === 'clear_preference') {
    await preferenceStore.clearPreferences(userId, billId)
    const reply = '已清空本账本的助手偏好，后续按默认简洁风格回答。'
    await chatStore.appendTurn({
      sessionId,
      userId,
      billId,
      userContent: userText,
      assistantContent: reply
    })
    audit({
      upstreamRequested: true,
      outcome: 'success',
      errorCategory: 'none',
      dailyCount,
      intent
    })
    streamPlainReply(ctx, reply, sessionId, intent)
    return 'streamed'
  }

  const rejectText = replyForIntent(intent)
  if (rejectText) {
    await chatStore.appendTurn({
      sessionId,
      userId,
      billId,
      userContent: userText,
      assistantContent: rejectText
    })
    audit({
      upstreamRequested: true,
      outcome: 'success',
      errorCategory: 'none',
      dailyCount,
      intent
    })
    streamPlainReply(ctx, rejectText, sessionId, intent)
    return 'streamed'
  }

  if (!isToolIntent(intent)) {
    const reply = replyForIntent('reject_off_topic')!
    await chatStore.appendTurn({
      sessionId,
      userId,
      billId,
      userContent: userText,
      assistantContent: reply
    })
    audit({
      upstreamRequested: true,
      outcome: 'success',
      errorCategory: 'none',
      dailyCount,
      intent: 'reject_off_topic'
    })
    streamPlainReply(ctx, reply, sessionId, 'reject_off_topic')
    return 'streamed'
  }

  // 问数流式
  const prefs = await preferenceStore.getPreferences(userId, billId)
  // 中止上游有两条路径：
  // 1) 连接断开（兜底，依赖代理把断开信号传进来，dev/移动端不可靠）
  // 2) POST /chat/abort 显式中止（可靠，任何链路都生效；「停止」按钮与删除会话走这条）
  const clientAbort = new AbortController()
  let settled = false
  let abortReason: 'client_closed' | 'user_abort' | null = null
  const onClientClose = () => {
    if (settled || abortReason) return
    abortReason = 'client_closed'
    clientAbort.abort()
  }
  const onAbort = () => {
    if (!abortReason) {
      abortReason = clientAbort.signal.reason === 'user_abort' ? 'user_abort' : 'client_closed'
    }
  }
  ctx.req.once('close', onClientClose)
  clientAbort.signal.addEventListener('abort', onAbort, { once: true })
  // 登记给中止接口：按 用户+账本+会话 精确找到这一条在跑的流
  const unregisterStream = registerActiveStream(userId, billId, sessionId, clientAbort)
  const settle = () => {
    settled = true
    ctx.req.off('close', onClientClose)
    unregisterStream()
  }

  const { result, clearTimer } = await runAskStream({
    billId,
    userId,
    timeZone: tz.timeZone,
    todayLabel: todayLabel(tz.timeZone),
    prefs,
    uiMessages: messages,
    clientSignal: clientAbort.signal
  })

  ctx.respond = false

  // 边转发边累积已生成正文：用户点「停止」时把已经看到的这部分留下，
  // 否则重开会话只看到提问、没有回答，像是白白丢了一次提问。
  let partialText = ''
  const uiStream = result
    .toUIMessageStream({
      onError: (err) => {
        clearTimer()
        console.error('问数流失败：', err)
        return messageFor('upstream_invalid')
      }
    })
    .pipeThrough(
      new TransformStream<UIMessageChunk, UIMessageChunk>({
        transform(chunk, controller) {
          if (chunk.type === 'text-delta') partialText += chunk.delta
          controller.enqueue(chunk)
        }
      })
    )

  pipeUIMessageStreamToResponse({
    response: ctx.res,
    headers: {
      'X-Session-Id': sessionId,
      'X-Chat-Intent': intent
    },
    stream: uiStream
  })

  // 多步工具循环用 totalUsage 才能覆盖全部步骤的 token；取值失败不阻断落库
  const usagePromise = Promise.resolve(result.totalUsage).catch(() => null)

  /**
   * 收尾：这一轮被中止。
   * - 用户点「停止」：把已生成的部分正文存下来并标注，避免会话只剩提问
   * - 连接断开（切走/关页面，用户已看不到）：不写任何内容，只记审计
   */
  const finishAborted = async () => {
    const usage = await usagePromise
    const partial = partialText.trim()
    if (abortReason === 'user_abort' && partial) {
      await chatStore
        .appendTurn({
          sessionId,
          userId,
          billId,
          userContent: userText,
          assistantContent: `${partial}\n\n> 已停止生成`
        })
        .catch(() => undefined)
    }
    audit({
      upstreamRequested: true,
      outcome: 'error',
      errorCategory: 'aborted',
      usage,
      dailyCount,
      intent
    })
  }

  void Promise.resolve(result.text)
    .then(async (fullText) => {
      clearTimer()
      settle()
      // 中止时 result.text 可能带着半截正文正常 resolve，不能当完整回答入库
      if (abortReason) {
        await finishAborted()
        return
      }
      const usage = await usagePromise
      const content = String(fullText || '').trim()
      if (!content) {
        await chatStore.appendTurn({
          sessionId,
          userId,
          billId,
          userContent: userText,
          assistantContent: '查询失败，请稍后重试。'
        })
        audit({
          upstreamRequested: true,
          outcome: 'error',
          errorCategory: 'upstream_invalid',
          usage,
          dailyCount,
          intent
        })
        return
      }
      await chatStore.appendTurn({
        sessionId,
        userId,
        billId,
        userContent: userText,
        assistantContent: content
      })
      audit({
        upstreamRequested: true,
        outcome: 'success',
        errorCategory: 'none',
        usage,
        dailyCount,
        intent
      })
    })
    .catch(async (err: unknown) => {
      clearTimer()
      settle()
      if (abortReason) {
        await finishAborted()
        return
      }
      console.error('问数落库失败：', err instanceof Error ? err.message : err)
      await chatStore.appendTurn({
        sessionId,
        userId,
        billId,
        userContent: userText,
        assistantContent: '查询超时或失败，请稍后重试。'
      }).catch(() => undefined)
      audit({
        upstreamRequested: true,
        outcome: 'error',
        errorCategory: 'timeout',
        dailyCount,
        intent
      })
    })
    .finally(() => {
      releaseSession()
    })

  holdUntilPersist = true
  return 'streamed'
  } finally {
    if (!holdUntilPersist) releaseSession()
  }
}
