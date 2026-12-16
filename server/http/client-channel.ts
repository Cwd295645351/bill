import { readClientSource } from './client-source'

/** 登录请求尽力推断的客户端通道 */
export type ClientChannel = 'pc' | 'h5' | 'miniapp' | 'unknown'

type ChannelContext = {
  get?: (field: string) => string
  request?: { header?: Record<string, unknown>; headers?: Record<string, unknown> }
  req?: { socket?: { remoteAddress?: string | null } }
  socket?: { remoteAddress?: string | null }
}

const firstHeader = (value: unknown): string => {
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string' && item.trim()) return item.trim()
    }
  }
  return ''
}

const headerOf = (ctx: ChannelContext, name: string): string => {
  if (typeof ctx.get === 'function') {
    const viaGet = firstHeader(ctx.get(name))
    if (viaGet) return viaGet
  }
  const header = (ctx.request && (ctx.request.header || ctx.request.headers)) || {}
  const lower = name.toLowerCase()
  return firstHeader(header[lower] ?? header[name])
}

/**
 * 从 User-Agent / Referer / Origin 尽力判断端。
 * 无法判断时为 unknown。不要求客户端传专用请求头。
 */
export const inferClientChannel = (ctx: ChannelContext): ClientChannel => {
  const ua = headerOf(ctx, 'user-agent').toLowerCase()
  const referer = `${headerOf(ctx, 'referer')} ${headerOf(ctx, 'origin')}`.toLowerCase()
  if (ua.includes('miniprogram')) return 'miniapp'
  if (referer.includes('/mobile/')) return 'h5'
  if (referer.includes('/pc/')) return 'pc'
  return 'unknown'
}

/** 安全事件写入用的端与来源 */
export const clientTraceOf = (ctx: ChannelContext) => ({
  channel: inferClientChannel(ctx),
  source: readClientSource(ctx)
})
