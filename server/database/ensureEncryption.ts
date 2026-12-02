import crypto from 'crypto'
import { eq } from 'drizzle-orm'
import { db, encryptions } from './index'

/** 生成登录用 RSA 密钥对（与历史接口保持一致） */
const generateRsaKeyPair = () => {
  return crypto.generateKeyPairSync('rsa', {
    modulusLength: 512,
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
 * 已有公私钥则不更换。表空或密钥缺失才生成。
 */
const ensureEncryptionKey = async () => {
  const rows = await db.select().from(encryptions).limit(1)
  const exist = rows[0]
  if (exist?.publicKey && exist?.privateKey) return exist

  const { publicKey, privateKey } = generateRsaKeyPair()
  if (exist) {
    await db.update(encryptions).set({ publicKey, privateKey }).where(eq(encryptions.id, exist.id))
    return { ...exist, publicKey, privateKey }
  }

  const id = crypto.randomUUID()
  await db.insert(encryptions).values({ id, publicKey, privateKey })
  console.log('Encryption key pair initialized')
  return { id, publicKey, privateKey }
}

export { generateRsaKeyPair, ensureEncryptionKey }
