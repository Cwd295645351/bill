import type { Next } from 'koa'
import type { z } from 'zod'
import type { HttpContext } from '../../types/domain'
import { xssData } from '../../utils/xss'
import { VALIDATION_MSG } from './common'
import { parseOrFail } from './parse'

export interface ValidateSchemas<
  B extends z.ZodType | undefined = z.ZodType | undefined,
  Q extends z.ZodType | undefined = z.ZodType | undefined,
  P extends z.ZodType | undefined = z.ZodType | undefined
> {
  body?: B
  query?: Q
  params?: P
}

export interface ValidateXssOptions {
  body?: boolean
  query?: boolean
  params?: boolean
}

export interface ValidateOptions<
  B extends z.ZodType | undefined = z.ZodType | undefined,
  Q extends z.ZodType | undefined = z.ZodType | undefined,
  P extends z.ZodType | undefined = z.ZodType | undefined
> extends ValidateSchemas<B, Q, P> {
  /** 是否在校验前执行 xssData（仅对原本调用 xssData 的入参开启） */
  xss?: boolean | ValidateXssOptions
  /** 非中文错误的兜底提示 */
  fallbackMessage?: string
}

interface ValidatedBag {
  body?: unknown
  query?: unknown
  params?: unknown
}

const validatedStore = new WeakMap<object, ValidatedBag>()

function shouldXss(xss: ValidateOptions['xss'], part: keyof ValidateXssOptions): boolean {
  if (xss === true) return true
  if (xss && typeof xss === 'object') return xss[part] === true
  return false
}

/**
 * 常规路由参数校验中间件。
 * 按选项先清洗、再校验 params / query / body；失败时写 HTTP 200 + ResModel(..., 'error') 并阻断 next()。
 */
export function validate<
  B extends z.ZodType | undefined = undefined,
  Q extends z.ZodType | undefined = undefined,
  P extends z.ZodType | undefined = undefined
>(options: ValidateOptions<B, Q, P>) {
  const fallback = options.fallbackMessage ?? VALIDATION_MSG.PARAM_INVALID
  return async (ctx: HttpContext, next: Next): Promise<void> => {
    const bag: ValidatedBag = validatedStore.get(ctx) ?? {}

    if (options.params) {
      const rawParams = ctx.params && typeof ctx.params === 'object' ? ctx.params : {}
      if (shouldXss(options.xss, 'params')) xssData(rawParams)
      const parsed = parseOrFail(ctx, options.params, rawParams, fallback)
      if (parsed === null) return
      bag.params = parsed
    }

    if (options.query) {
      const rawQuery = ctx.request.query && typeof ctx.request.query === 'object' ? ctx.request.query : ctx.query || {}
      if (shouldXss(options.xss, 'query')) xssData(rawQuery)
      const parsed = parseOrFail(ctx, options.query, rawQuery, fallback)
      if (parsed === null) return
      bag.query = parsed
    }

    if (options.body) {
      const rawBody = ctx.request.body === undefined || ctx.request.body === null ? {} : ctx.request.body
      if (shouldXss(options.xss, 'body') && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
        xssData(rawBody)
      }
      const parsed = parseOrFail(ctx, options.body, rawBody, fallback)
      if (parsed === null) return
      bag.body = parsed
    }

    validatedStore.set(ctx, bag)
    await next()
  }
}

export interface ValidatedResult<
  B extends z.ZodType | undefined,
  Q extends z.ZodType | undefined,
  P extends z.ZodType | undefined
> {
  body: B extends z.ZodType ? z.output<B> : undefined
  query: Q extends z.ZodType ? z.output<Q> : undefined
  params: P extends z.ZodType ? z.output<P> : undefined
}

/** 从本次请求上下文读取已校验并通过的类型化入参（不污染全局 ctx.state 类型） */
export function validated<
  B extends z.ZodType | undefined = undefined,
  Q extends z.ZodType | undefined = undefined,
  P extends z.ZodType | undefined = undefined
>(ctx: HttpContext, _schemas: ValidateSchemas<B, Q, P>): ValidatedResult<B, Q, P> {
  const bag = validatedStore.get(ctx) ?? {}
  return {
    body: bag.body,
    query: bag.query,
    params: bag.params
  } as ValidatedResult<B, Q, P>
}
