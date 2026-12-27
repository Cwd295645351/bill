import { z } from 'zod'
import { ResModel } from '../res-model'
import type { HttpContext } from '../../types/domain'
import { VALIDATION_MSG } from './common'

const HAS_CJK = /[\u4e00-\u9fff]/

/** 取对象 Schema 的字段声明顺序，便于多字段同时缺失时按原顺序返回首条提示 */
function fieldOrderOf(schema: z.ZodType): Map<string, number> | null {
  const maybeObj = schema as { shape?: Record<string, unknown> }
  if (!maybeObj || typeof maybeObj.shape !== 'object' || maybeObj.shape === null) return null
  const order = new Map<string, number>()
  Object.keys(maybeObj.shape).forEach((key, idx) => order.set(key, idx))
  return order
}

/** 从 Zod 校验问题中挑选第一条可读中文提示；兜底防止 Zod 英文默认报错透给客户端 */
export function extractErrorMessage(
  issues: readonly z.core.$ZodIssue[],
  schema?: z.ZodType,
  fallbackMessage: string = VALIDATION_MSG.PARAM_INVALID
): string {
  if (!issues || issues.length === 0) return fallbackMessage
  let picked = issues[0]
  const order = schema ? fieldOrderOf(schema) : null
  if (order && issues.length > 1) {
    let bestRank = Number.MAX_SAFE_INTEGER
    for (const issue of issues) {
      const firstKey = issue.path && issue.path.length > 0 ? String(issue.path[0]) : ''
      const rank = firstKey && order.has(firstKey) ? (order.get(firstKey) as number) : Number.MAX_SAFE_INTEGER - 1
      if (rank < bestRank) {
        bestRank = rank
        picked = issue
      }
    }
  }
  const msg = picked && typeof picked.message === 'string' ? picked.message.trim() : ''
  if (msg && HAS_CJK.test(msg)) return msg
  return fallbackMessage
}

/**
 * 顺序敏感接口原位校验（如 auth 频控之后、admin 鉴权之后、ai 编排原检查点）。
 * 校验失败时按既有契约写回 HTTP 200 + ResModel(null, 首条中文提示, 'error') 并返回 null。
 */
export function parseOrFail<S extends z.ZodType>(
  ctx: HttpContext,
  schema: S,
  input: unknown,
  fallbackMessage: string = VALIDATION_MSG.PARAM_INVALID
): z.output<S> | null {
  const result = schema.safeParse(input)
  if (!result.success) {
    const message = extractErrorMessage(result.error.issues, schema, fallbackMessage)
    ctx.body = new ResModel(null, message, 'error')
    return null
  }
  return result.data
}
