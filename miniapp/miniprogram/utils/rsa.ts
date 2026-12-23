import { importPublicKey, sha256 } from './rsa-oaep-encryption'

/** 单次拉取微信随机数的上限，多段拼成种子池 */
const WX_RANDOM_CHUNK = 1024
/** OAEP 内部 Fortuna 再播种大约需要上千字节，多留余量 */
const RANDOM_POOL_SIZE = 4096

type CryptoHolder = {
  crypto?: {
    getRandomValues?: (array: ArrayBufferView) => ArrayBufferView
  }
}

/** 用 wx.getRandomValues 取一段密码学安全随机字节 */
async function wxRandomBytes(length: number): Promise<Uint8Array> {
  const res = await new Promise<WechatMiniprogram.GetRandomValuesSuccessCallbackResult>((resolve, reject) => {
    wx.getRandomValues({
      length,
      success: resolve,
      fail: reject
    })
  })
  return new Uint8Array(res.randomValues)
}

async function collectWxRandom(size: number): Promise<Uint8Array> {
  const pool = new Uint8Array(size)
  let offset = 0
  while (offset < size) {
    const chunk = Math.min(WX_RANDOM_CHUNK, size - offset)
    pool.set(await wxRandomBytes(chunk), offset)
    offset += chunk
  }
  return pool
}

/**
 * 加密前注入 CSPRNG：同步 crypto.getRandomValues，并临时替换 Math.random。
 * rsa-oaep-encryption 的 OAEP 种子走 Fortuna，默认会退回 Math.random。
 */
async function withWxEntropy<T>(fn: () => T): Promise<T> {
  const pool = await collectWxRandom(RANDOM_POOL_SIZE)
  let offset = 0
  const take = (n: number) => {
    if (offset + n > pool.length) {
      throw new Error('random pool exhausted')
    }
    const slice = pool.subarray(offset, offset + n)
    offset += n
    return slice
  }
  const holder = globalThis as typeof globalThis & CryptoHolder
  const previousCrypto = holder.crypto
  const previousMathRandom = Math.random
  if (!holder.crypto) holder.crypto = {}
  holder.crypto.getRandomValues = (array: ArrayBufferView) => {
    const view = new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
    view.set(take(view.length))
    return array
  }
  Math.random = () => {
    const bytes = take(4)
    const value = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0
    return value / 4294967296
  }
  try {
    return fn()
  } finally {
    Math.random = previousMathRandom
    if (previousCrypto) holder.crypto = previousCrypto
    else delete holder.crypto
  }
}

/** 把口令编成库所需的 UTF-8 二进制字符串，避免中文按 JS 字符长度参与 OAEP */
function utf8ToBinaryString(text: string): string {
  return unescape(encodeURIComponent(text))
}

/** ArrayBuffer 转标准 Base64 */
function bufferToBase64(buffer: ArrayBuffer): string {
  if (typeof wx.arrayBufferToBase64 === 'function') {
    return wx.arrayBufferToBase64(buffer)
  }
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

/**
 * 用当前登录公钥做 RSA-OAEP SHA-256 加密。
 * OAEP 种子必须来自 wx.getRandomValues，不得用未加种子的 Math.random。
 */
export async function encryptPassword(publicKeyPem: string, password: string): Promise<string> {
  return withWxEntropy(() => {
    const encrypted = importPublicKey(publicKeyPem).encrypt(utf8ToBinaryString(password), sha256.create())
    return bufferToBase64(encrypted)
  })
}
