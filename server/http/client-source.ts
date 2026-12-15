/**
 * 未登录请求的网络来源标识。
 * 只在对端为本机反代时采信 Nginx 覆盖的 X-Real-IP，否则用套接字对端。
 * 不读请求体、查询串，也不走 X-Forwarded-For。
 */

import { isLoopbackAddress, normalizeIp } from './loopback'

const UNKNOWN_SOURCE = 'unknown'

/** 取出请求头里的第一个非空字符串 */
function firstHeader(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string' && item.trim()) return item.trim()
    }
  }
  return ''
}

type SourceContext = {
  get?: (field: string) => string
  request?: { header?: Record<string, unknown>; headers?: Record<string, unknown> }
  req?: { socket?: { remoteAddress?: string | null } }
  socket?: { remoteAddress?: string | null }
}

function headerRealIp(ctx: SourceContext): string {
  if (typeof ctx.get === 'function') {
    const viaGet = firstHeader(ctx.get('X-Real-IP'))
    if (viaGet) return viaGet
  }
  const header = (ctx.request && (ctx.request.header || ctx.request.headers)) || {}
  return firstHeader(header['x-real-ip'] ?? header['X-Real-IP'])
}

export function socketRemote(ctx: SourceContext): string {
  const fromReq = ctx.req && ctx.req.socket && ctx.req.socket.remoteAddress
  if (fromReq) return fromReq
  const fromCtx = ctx.socket && ctx.socket.remoteAddress
  return fromCtx || ''
}

/**
 * 读取本次请求的来源字符串，供登录限流使用。
 * 都没有时用字面量 unknown，共用一个极少见的桶。
 */
export function readClientSource(ctx: SourceContext): string {
  const peer = normalizeIp(socketRemote(ctx))
  if (isLoopbackAddress(peer)) {
    const forwarded = normalizeIp(headerRealIp(ctx))
    if (forwarded) return forwarded
  }
  return peer || UNKNOWN_SOURCE
}

export { isLoopbackAddress, normalizeIp }
