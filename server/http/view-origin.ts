import { loadSecrets } from '../config/secrets'
import { isLoopbackAddress, socketRemote } from './client-source'

/** 拼照片、头像查看地址用的协议和主机 */
export type ViewOrigin = { proto: string; host: string }

const parsePublicOrigin = (raw: string): ViewOrigin | null => {
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.host) return null
    return { proto: url.protocol.replace(':', ''), host: url.host }
  } catch {
    return null
  }
}

/** 优先用 PUBLIC_ORIGIN；否则仅在本机反代时采信转发头 */
export function viewOriginOf(ctx: {
  request: { protocol?: string; host?: string; header: { [key: string]: unknown } }
  req?: { socket?: { remoteAddress?: string | null } }
  socket?: { remoteAddress?: string | null }
}): ViewOrigin {
  const fixed = parsePublicOrigin(loadSecrets().publicOrigin)
  if (fixed) return fixed

  const header = ctx.request.header
  const peerTrusted = isLoopbackAddress(socketRemote(ctx))
  const protoHeader = peerTrusted ? header['x-forwarded-proto'] : ''
  const hostHeader = peerTrusted ? header['x-forwarded-host'] : ''
  const proto = protoHeader || ctx.request.protocol || 'https'
  const host = hostHeader || ctx.request.host
  return { proto: String(proto), host: host == null ? '' : String(host) }
}
