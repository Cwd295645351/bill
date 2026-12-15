import crypto from 'crypto'
import { loadSecrets } from '../config/secrets'

const SCRYPT_KEYLEN = 32
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } as const
const SCRYPT_PREFIX = 'scrypt$'
const GCM_IV_LEN = 12
const GCM_TAG_LEN = 16

/** 口令哈希：每条记录独立盐 + scrypt */
const hashPassword = (password: string) => {
  const salt = crypto.randomBytes(16)
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS)
  return `${SCRYPT_PREFIX}${salt.toString('base64url')}$${derived.toString('base64url')}`
}

/** 只认 scrypt 哈希，旧 MD5 一律视为不匹配 */
const verifyPasswordHash = (password: string, stored: string) => {
  if (!stored || !stored.startsWith(SCRYPT_PREFIX)) return false
  const parts = stored.split('$')
  if (parts.length !== 3) return false
  const salt = Buffer.from(parts[1], 'base64url')
  const expected = Buffer.from(parts[2], 'base64url')
  if (!salt.length || expected.length !== SCRYPT_KEYLEN) return false
  const derived = crypto.scryptSync(password, salt, expected.length, SCRYPT_OPTIONS)
  if (derived.length !== expected.length) return false
  return crypto.timingSafeEqual(derived, expected)
}

/** 邀请码：AES-128-GCM，密文为 ivHex + tagHex + ciphertextHex */
const encode = (src: string) => {
  const { aesKey } = loadSecrets()
  const iv = crypto.randomBytes(GCM_IV_LEN)
  const cipher = crypto.createCipheriv('aes-128-gcm', aesKey, iv)
  const encrypted = Buffer.concat([cipher.update(src, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return iv.toString('hex') + tag.toString('hex') + encrypted.toString('hex')
}

const decode = (src: string) => {
  const { aesKey } = loadSecrets()
  const text = String(src || '')
  const minHex = (GCM_IV_LEN + GCM_TAG_LEN) * 2
  if (text.length <= minHex) throw new Error('邀请码无效')
  const iv = Buffer.from(text.slice(0, GCM_IV_LEN * 2), 'hex')
  const tag = Buffer.from(text.slice(GCM_IV_LEN * 2, minHex), 'hex')
  if (iv.length !== GCM_IV_LEN || tag.length !== GCM_TAG_LEN) throw new Error('邀请码无效')
  const decipher = crypto.createDecipheriv('aes-128-gcm', aesKey, iv)
  decipher.setAuthTag(tag)
  return decipher.update(text.slice(minHex), 'hex', 'utf8') + decipher.final('utf8')
}

export { hashPassword, verifyPasswordHash, encode, decode }
