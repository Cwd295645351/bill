import { randomUUID } from 'crypto'
import type { ClientChannel } from '../http/client-channel'
import { clientTraceOf } from '../http/client-channel'
import { readClientSource } from '../http/client-source'

/** 安全事件允许的种类，对齐 research 第 3 节 */
const SECURITY_ACTIONS = new Set([
  'password_mismatch',
  'login_password',
  'login_paused',
  'login_paused_reject',
  'source_rate_limited',
  'login_wechat',
  'wechat_need_bind',
  'wechat_bind',
  'wechat_bind_error',
  'logout',
  'tokens_revoked'
])

const ACTION_LOG_BY_SCOPE: Record<'admin' | 'bill', Set<string>> = {
  admin: new Set(['catalog_create', 'catalog_rename', 'catalog_delete', 'encryption_rotate']),
  bill: new Set(['member_create', 'member_join', 'member_quit', 'member_remove'])
}

const clip = (value: unknown, max: number): string | null => {
  if (value == null) return null
  const text = String(value).trim()
  if (!text) return null
  return text.length > max ? text.slice(0, max) : text
}

const errorText = (err: unknown) => {
  if (err && typeof err === 'object' && 'cause' in err) {
    const cause = (err as { cause?: unknown }).cause
    if (cause instanceof Error && cause.message) return cause.message
  }
  return err instanceof Error ? err.message : err
}

export type SecurityEventInput = {
  action: string
  outcome: 'success' | 'error'
  loginName?: string | null
  userId?: string | null
  channel?: ClientChannel | null
  source?: string | null
  detail?: string | null
}

export type ActionLogInput = {
  scope: 'admin' | 'bill'
  action: string
  actorUserId: string
  billId?: string | null
  targetUserId?: string | null
  targetKind?: string | null
  targetId?: string | null
  summary?: string | null
}

type TraceContext = Parameters<typeof clientTraceOf>[0]

/**
 * 写入安全事件：先打控制台，再异步入库。失败只打日志，不抛给调用方。
 * 禁止写入密码、openid、token、prompt、密钥。
 */
export const writeSecurityEvent = (entry: SecurityEventInput) => {
  const action = String(entry.action || '')
  if (!SECURITY_ACTIONS.has(action)) {
    console.error('[security-event] 忽略未知种类', action)
    return
  }
  const outcome = entry.outcome === 'success' ? 'success' : 'error'
  const channel: ClientChannel =
    entry.channel === 'pc' || entry.channel === 'h5' || entry.channel === 'miniapp' || entry.channel === 'unknown'
      ? entry.channel
      : 'unknown'
  const loginName = clip(entry.loginName, 64)
  const userId = clip(entry.userId, 36)
  const source = clip(entry.source, 128) || 'unknown'
  const detail = clip(entry.detail, 128)
  // 控制台只留排障所需的种类，不打印登录名和来源地址
  console.info(
    '[security-event]',
    JSON.stringify({
      ts: new Date().toISOString(),
      action,
      outcome,
      channel
    })
  )

  void import('../database/index')
    .then(({ db, securityEvents }) =>
      db.insert(securityEvents).values({
        id: randomUUID(),
        createdAt: Date.now(),
        action,
        outcome,
        loginName,
        userId,
        channel,
        source,
        detail
      })
    )
    .catch((err: unknown) => {
      console.error('安全事件入库失败：', errorText(err))
    })
}

/** 带请求上下文写入安全事件，来源与限流同一原文 */
export const writeSecurityEventFromCtx = (
  ctx: TraceContext,
  entry: Omit<SecurityEventInput, 'channel' | 'source'>
) => {
  const trace = clientTraceOf(ctx)
  writeSecurityEvent({
    ...entry,
    channel: trace.channel,
    source: readClientSource(ctx)
  })
}

/**
 * 写入操作记录：先打控制台，再异步入库。失败只打日志。
 */
export const writeActionLog = (entry: ActionLogInput) => {
  const scope = entry.scope === 'bill' ? 'bill' : 'admin'
  const action = String(entry.action || '')
  if (!ACTION_LOG_BY_SCOPE[scope].has(action)) {
    console.error('[action-log] 忽略未知种类', scope, action)
    return
  }
  const actorUserId = clip(entry.actorUserId, 36)
  if (!actorUserId) {
    console.error('[action-log] 缺少操作者')
    return
  }
  const payload = {
    ts: new Date().toISOString(),
    scope,
    action,
    actorUserId,
    billId: clip(entry.billId, 36),
    targetUserId: clip(entry.targetUserId, 36),
    targetKind: clip(entry.targetKind, 16),
    targetId: clip(entry.targetId, 32),
    summary: clip(entry.summary, 256)
  }
  console.info('[action-log]', JSON.stringify(payload))

  void import('../database/index')
    .then(({ db, actionLogs }) =>
      db.insert(actionLogs).values({
        id: randomUUID(),
        createdAt: Date.now(),
        scope,
        action,
        actorUserId,
        billId: payload.billId,
        targetUserId: payload.targetUserId,
        targetKind: payload.targetKind,
        targetId: payload.targetId,
        summary: payload.summary
      })
    )
    .catch((err: unknown) => {
      console.error('操作记录入库失败：', errorText(err))
    })
}
