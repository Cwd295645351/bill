/** 判断对端是否为本机，供是否采信反代头使用 */

const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost'])

/** IPv4 映射的 IPv6 收成点分十进制；去掉接口后缀与端口 */
export function normalizeIp(raw: string): string {
  let value = raw.trim()
  if (!value) return ''
  const comma = value.indexOf(',')
  if (comma >= 0) value = value.slice(0, comma).trim()
  const zone = value.indexOf('%')
  if (zone >= 0) value = value.slice(0, zone)
  if (value.startsWith('[') && value.endsWith(']')) value = value.slice(1, -1)
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(value)
  if (mapped) return mapped[1]
  return value
}

export function isLoopbackAddress(raw: string): boolean {
  const ip = normalizeIp(raw)
  return LOOPBACK.has(ip)
}
