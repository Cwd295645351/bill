export type Locale = 'zh-CN' | 'en-US'

export interface LocaleContext {
  method?: string
  path?: string
  state?: { locale?: unknown }
  request?: { body?: unknown }
  headers?: Record<string, unknown>
  get?: (field: string) => string
}

const BCP47_TAG_RE = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i

/** 解析请求体中的可选 locale 字段（仅接受 zh / zh-CN / en / en-US） */
export const parseBodyLocale = (raw: unknown): Locale | null => {
  if (typeof raw !== 'string') return null
  const normalized = raw.trim().toLowerCase()
  if (normalized === 'en' || normalized === 'en-us') return 'en-US'
  if (normalized === 'zh' || normalized === 'zh-cn') return 'zh-CN'
  return null
}

/** 解析 Accept-Language 请求头：按出现顺序取首个可识别标签，zh* -> zh-CN，其余可识别标签 -> en-US，缺省或非法 -> zh-CN */
export const parseAcceptLanguage = (header: unknown): Locale => {
  if (typeof header !== 'string') return 'zh-CN'
  const raw = header.trim()
  if (!raw) return 'zh-CN'
  const firstSegment = raw.split(',')[0]?.split(';')[0]?.trim() || ''
  if (!firstSegment || !BCP47_TAG_RE.test(firstSegment)) return 'zh-CN'
  if (firstSegment.toLowerCase().startsWith('zh')) return 'zh-CN'
  return 'en-US'
}

const isAiChatPost = (ctx: LocaleContext): boolean => {
  const method = String(ctx.method || '').toUpperCase()
  const path = String(ctx.path || '')
  return method === 'POST' && /\/ai\/chat\/?$/.test(path)
}

/** 解析本次请求语言：POST /api/v1/ai/chat 请求体 locale 优先于 Accept-Language，缺失回落 zh-CN */
export const resolveLocale = (ctx: LocaleContext): Locale => {
  if (isAiChatPost(ctx)) {
    const body = ctx.request?.body
    if (body && typeof body === 'object' && 'locale' in body) {
      const fromBody = parseBodyLocale((body as { locale?: unknown }).locale)
      if (fromBody) return fromBody
    }
  }
  const header =
    typeof ctx.get === 'function'
      ? ctx.get('Accept-Language')
      : (ctx.headers?.['accept-language'] as string | undefined)
  return parseAcceptLanguage(header)
}

/** 从 ctx.state 读取已解析的语言，未设置时实时解析 */
export const getRequestLocale = (ctx: LocaleContext): Locale => {
  const existing = ctx.state?.locale
  if (existing === 'zh-CN' || existing === 'en-US') return existing
  return resolveLocale(ctx)
}
