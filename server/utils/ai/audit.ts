import { randomUUID } from 'crypto'
import type { AiErrorCategory } from './errors'

/** 单次 AI 调用审计字段（禁止含密钥 / 完整 prompt / 响应正文） */
interface AiAuditEntry {
  userId: string
  billId?: string | null
  capability: string
  upstreamRequested: boolean
  outcome: 'success' | 'error'
  errorCategory: AiErrorCategory
  durationMs: number
  usage?: unknown
  dailyCount?: number
  /** 助手意图，最长 64；仅 chat 已分类时写入 */
  intent?: string | null
}

/** 从上游 usage 提取 token 整数，缺省为空 */
const extractTokenCounts = (usage: unknown) => {
  if (!usage || typeof usage !== 'object') {
    return { promptTokens: null as number | null, completionTokens: null as number | null, totalTokens: null as number | null }
  }
  const row = usage as Record<string, unknown>
  const toInt = (v: unknown) => {
    const n = Number(v)
    return Number.isFinite(n) ? Math.trunc(n) : null
  }
  // AI SDK 原生 usage 字段：inputTokens / outputTokens / totalTokens
  return {
    promptTokens: toInt(row.inputTokens),
    completionTokens: toInt(row.outputTokens),
    totalTokens: toInt(row.totalTokens)
  }
}

/** 日志里打出数据库原文，不把带 SQL 的外层说明再包一层 */
const errorText = (err: unknown) => {
  if (err && typeof err === 'object' && 'cause' in err) {
    const cause = (err as { cause?: unknown }).cause
    if (cause instanceof Error && cause.message) return cause.message
  }
  return err instanceof Error ? err.message : err
}

/**
 * 写入可检索的结构化审计日志，并在有账本时入库。
 * 只写解析审计，未确认的解析结果不会在这里记成一笔账。
 * 运维检索前缀：`[ai-audit]`
 */
const writeAiAudit = (entry: AiAuditEntry) => {
  const payload = {
    ts: new Date().toISOString(),
    userId: entry.userId || '',
    billId: entry.billId ?? null,
    capability: entry.capability,
    upstreamRequested: entry.upstreamRequested,
    outcome: entry.outcome,
    errorCategory: entry.errorCategory,
    durationMs: entry.durationMs,
    usage: entry.usage ?? null,
    ...(entry.dailyCount !== undefined ? { dailyCount: entry.dailyCount } : {}),
    ...(entry.intent ? { intent: String(entry.intent).slice(0, 64) } : {})
  }
  console.info('[ai-audit]', JSON.stringify(payload))

  const userId = entry.userId || ''
  const billId = entry.billId ? String(entry.billId) : ''
  if (!userId || !billId) return

  const tokens = extractTokenCounts(entry.usage)
  // 延迟加载避免与 database 循环依赖；入库失败不影响业务响应
  void import('../../database/index')
    .then(({ db, aiCallAudits }) =>
      db.insert(aiCallAudits).values({
        id: randomUUID(),
        userId,
        billId,
        capability: entry.capability,
        upstreamRequested: entry.upstreamRequested,
        outcome: entry.outcome,
        errorCategory: entry.errorCategory,
        durationMs: entry.durationMs,
        promptTokens: tokens.promptTokens,
        completionTokens: tokens.completionTokens,
        totalTokens: tokens.totalTokens,
        dailyCount: entry.dailyCount ?? null,
        intent: entry.intent ? String(entry.intent).slice(0, 64) : null,
        createdAt: Date.now()
      })
    )
    .catch((err: unknown) => {
      console.error('AI 审计入库失败：', errorText(err))
    })
}

export type { AiAuditEntry }
export { writeAiAudit }
