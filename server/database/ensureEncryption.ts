import crypto from 'crypto'
import { eq } from 'drizzle-orm'
import { db, encryptions } from './index'

const RSA_MODULUS_BITS = 2048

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

  const { publicKey, privateKey } = generateRsaKeyPair()
  if (exist) {
    console.warn('登录 RSA 密钥强度不足或损坏，已轮换为 2048 位')
    await db.update(encryptions).set({ publicKey, privateKey }).where(eq(encryptions.id, exist.id))
    return { ...exist, publicKey, privateKey }
  }

  const id = crypto.randomUUID()
  await db.insert(encryptions).values({ id, publicKey, privateKey })
  console.log('Encryption key pair initialized')
  return { id, publicKey, privateKey }
}

export { generateRsaKeyPair, ensureEncryptionKey }
