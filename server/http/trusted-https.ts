/**
 * 判断浏览器侧是否为 HTTPS。
 * 不打开 Koa 全局 app.proxy：只在直连 TLS，或对端为本机 Nginx 且 X-Forwarded-Proto=https 时采信。
 * 与 viewOriginOf 不同，不看 PUBLIC_ORIGIN（那是对外站点 URL，不是本次连接是否加密）。
 */

import { isLoopbackAddress, socketRemote } from './client-source'

type HttpsContext = {
  secure?: boolean
  get?: (field: string) => string
  request?: { protocol?: string; header?: Record<string, unknown> }
  req?: { socket?: { remoteAddress?: string | null } }
  socket?: { remoteAddress?: string | null }
}

const firstProto = (raw: unknown): string => {
  const text = Array.isArray(raw) ? String(raw[0] || '') : String(raw || '')
  return text.split(',')[0].trim().toLowerCase()
}

export function isTrustedHttps(ctx: HttpsContext): boolean {
  if (ctx.secure) return true
  if (ctx.request?.protocol === 'https') return true
  if (!isLoopbackAddress(socketRemote(ctx))) return false
  const viaGet = typeof ctx.get === 'function' ? ctx.get('X-Forwarded-Proto') : ''
  const viaHeader = ctx.request?.header?.['x-forwarded-proto']
  return firstProto(viaGet || viaHeader) === 'https'
}
