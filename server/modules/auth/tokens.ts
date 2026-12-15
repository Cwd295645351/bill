import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import { client, takeString } from '../../utils/redis'
import { loadSecrets } from '../../config/secrets'

const ACCESS_TTL_SEC = 24 * 60 * 60
const REFRESH_TTL_SEC = 24 * 60 * 60
const REVOKE_PREFIX = 'bill:auth:revoke:'
const REFRESH_PREFIX = 'bill:auth:rt:'

export type AccessPayload = {
  userId: string
  jti?: string
  iat?: number
  exp?: number
}

export const hashToken = (value: string) => crypto.createHash('sha256').update(value).digest('hex')

/** 签发访问凭证与独立刷新凭证。刷新凭证只存哈希。 */
export const issueTokens = (userId: string) => {
  const accessToken = jwt.sign({ userId, jti: crypto.randomUUID() }, loadSecrets().jwtSecret, {
    expiresIn: ACCESS_TTL_SEC,
    algorithm: 'HS256'
  })
  const refreshToken = crypto.randomBytes(32).toString('hex')
  return { accessToken, refreshToken, expiresIn: ACCESS_TTL_SEC }
}

export const persistRefreshToken = async (userId: string, refreshToken: string) => {
  const hash = hashToken(refreshToken)
  await client.set(
    `${REFRESH_PREFIX}${hash}`,
    JSON.stringify({ userId, iat: Math.floor(Date.now() / 1000) }),
    'EX',
    REFRESH_TTL_SEC
  )
  return hash
}

/** 一次性取出刷新凭证对应的用户。用过后删除，防止重放。 */
export const consumeRefreshToken = async (refreshToken: string): Promise<string | null> => {
  if (!refreshToken) return null
  const key = `${REFRESH_PREFIX}${hashToken(refreshToken)}`
  const raw = await takeString(key)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { userId?: string; iat?: number }
    if (!parsed.userId) return null
    if (await isAccessRevoked(parsed.userId, parsed.iat)) return null
    return parsed.userId
  } catch {
    return null
  }
}

/** 登出或改密后，此前签发的访问凭证与刷新凭证全部失效 */
export const revokeUserTokens = async (userId: string) => {
  if (!userId) return
  await client.set(`${REVOKE_PREFIX}${userId}`, String(Math.floor(Date.now() / 1000)), 'EX', ACCESS_TTL_SEC)
}

export const isAccessRevoked = async (userId: string, iat: number | undefined) => {
  if (!userId) return true
  const revokedAt = await client.get(`${REVOKE_PREFIX}${userId}`)
  if (revokedAt == null || revokedAt === '') return false
  if (!iat) return true
  return iat <= Number(revokedAt)
}
