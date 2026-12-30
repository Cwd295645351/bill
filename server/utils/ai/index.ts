/**
 * 统一 AI 调用底座导出。
 *
 * 约定：所有能力直接用 AI SDK（getChatModel + generateText/streamText，
 * 或一次性文本封装 generateTextOnce）；复用超时、错误归类、审计与日额度限流。
 */
export { messageFor, AI_ERROR_MESSAGES, AiClientError, DEFAULT_TIMEOUT_MS } from './errors'
export type { AiErrorCategory } from './errors'

export { writeAiAudit } from './audit'
export type { AiAuditEntry } from './audit'

export { acquireDailyQuota, peekDailyQuota, RateLimitUnavailableError, shanghaiDayKey, dailyKey } from './rateLimit'
export type { AcquireDailyQuotaResult, PeekDailyQuotaResult } from './rateLimit'

export { getChatModel, isAiConfigured, generateTextOnce } from './sdk-provider'
