/** 从环境变量读取签名与加密材料。缺失或长度不对时直接失败，避免回退到写死的密钥。 */
interface Secrets {
  jwtSecret: string
  sessionSecret: string
  aesKey: string
  corsOrigins: string[]
  publicOrigin: string
  adminUserId: string
}

let cached: Secrets | null = null

const required = (name: string): string => {
  const value = process.env[name]
  if (!value) {
    throw new Error(`缺少环境变量 ${name}，请在 server/.env 中配置（参考 .env.example）`)
  }
  return value
}

const minBytes = (name: string, value: string, min: number) => {
  if (Buffer.byteLength(value) < min) {
    throw new Error(`${name} 至少需要 ${min} 字节`)
  }
}

const parseOriginList = (raw: string | undefined) =>
  (raw || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

const loadSecrets = () => {
  if (cached) return cached
  const aesKey = required('AES_KEY')
  if (Buffer.byteLength(aesKey) !== 16) {
    throw new Error('AES_KEY 必须为 16 字节（aes-128-gcm）')
  }
  const jwtSecret = required('JWT_SECRET')
  const sessionSecret = required('SESSION_SECRET')
  minBytes('JWT_SECRET', jwtSecret, 32)
  minBytes('SESSION_SECRET', sessionSecret, 32)
  const ossUrlSecret = process.env.OSS_URL_SECRET || ''
  if (ossUrlSecret) minBytes('OSS_URL_SECRET', ossUrlSecret, 16)
  cached = {
    jwtSecret,
    sessionSecret,
    aesKey,
    corsOrigins: parseOriginList(process.env.CORS_ORIGINS),
    publicOrigin: (process.env.PUBLIC_ORIGIN || '').trim(),
    adminUserId: (process.env.ADMIN_USER_ID || '').trim()
  }
  return cached
}

export { loadSecrets }
