import crypto from 'crypto'
import { eq } from 'drizzle-orm'
import { db, encryptions } from './index'

const RSA_MODULUS_BITS = 2048
/** 上一把私钥宽限时长 */
const PREVIOUS_KEY_GRACE_MS = 30 * 60 * 1000

const modulusBits = (privateKeyPem: string) => {
  try {
    return crypto.createPrivateKey(privateKeyPem).asymmetricKeyDetails?.modulusLength || 0
  } catch {
    return 0
  }
}

/** 生成登录用 RSA 密钥对（OAEP，2048 位） */
const generateRsaKeyPair = () => {
  return crypto.generateKeyPairSync('rsa', {
    modulusLength: RSA_MODULUS_BITS,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem'
    },
    privateKeyEncoding: {
      type: 'pkcs1',
      format: 'pem'
    }
  })
}

const emptyPrevious = () => ({
  previousPrivateKey: null as string | null,
  previousUntil: null as number | null
})

/**
 * 确保 encryptions 表中至少有一条可用密钥。
 * 表空、密钥缺失，或现有密钥不足 2048 位时生成新密钥。
 */
const ensureEncryptionKey = async () => {
  const rows = await db.select().from(encryptions).limit(1)
  const exist = rows[0]
  if (exist?.publicKey && exist?.privateKey && modulusBits(exist.privateKey) >= RSA_MODULUS_BITS) {
    return exist
  }

  const now = Date.now()
  const { publicKey, privateKey } = generateRsaKeyPair()
  if (exist) {
    console.warn('登录 RSA 密钥强度不足或损坏，已轮换为 2048 位')
    await db
      .update(encryptions)
      .set({ publicKey, privateKey, rotatedAt: now, ...emptyPrevious() })
      .where(eq(encryptions.id, exist.id))
    return { ...exist, publicKey, privateKey, rotatedAt: now, ...emptyPrevious() }
  }

  const id = crypto.randomUUID()
  await db.insert(encryptions).values({
    id,
    publicKey,
    privateKey,
    rotatedAt: now,
    ...emptyPrevious()
  })
  console.log('Encryption key pair initialized')
  return { id, publicKey, privateKey, rotatedAt: now, ...emptyPrevious() }
}

/**
 * 事务内锁定 encryptions 一行后轮换：新钥成为当前钥，原私钥进入 30 分钟宽限。
 * 再次轮换只保留刚换下来的上一把。管理员与自动调度共用。
 */
const rotateEncryptionKey = async () => {
  return db.transaction(async (tx) => {
    const rows = await tx.select().from(encryptions).for('update').limit(1)
    const exist = rows[0]
    const now = Date.now()
    const { publicKey, privateKey } = generateRsaKeyPair()
    if (!exist) {
      const id = crypto.randomUUID()
      const inserted = {
        id,
        publicKey,
        privateKey,
        rotatedAt: now,
        ...emptyPrevious()
      }
      await tx.insert(encryptions).values(inserted)
      return inserted
    }
    const previousPrivateKey = exist.privateKey
    const previousUntil = now + PREVIOUS_KEY_GRACE_MS
    await tx
      .update(encryptions)
      .set({
        publicKey,
        privateKey,
        rotatedAt: now,
        previousPrivateKey,
        previousUntil
      })
      .where(eq(encryptions.id, exist.id))
    return {
      ...exist,
      publicKey,
      privateKey,
      rotatedAt: now,
      previousPrivateKey,
      previousUntil
    }
  })
}

export { generateRsaKeyPair, ensureEncryptionKey, rotateEncryptionKey, PREVIOUS_KEY_GRACE_MS }
