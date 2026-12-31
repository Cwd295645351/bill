import { importPublicKey, sha256 } from './rsa-oaep-encryption'

/** 单次拉取微信随机数的上限，多段拼成种子池 */
const WX_RANDOM_CHUNK = 1024
/** OAEP 内部 Fortuna 再播种（1024 字节需调用 1025 次 Math.random × 4 字节 = 4100 字节），留足 8192 字节余量 */
const RANDOM_POOL_SIZE = 8192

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

async function collectEntropy(size: number): Promise<Uint8Array> {
  const pool = new Uint8Array(size)
  if (typeof wx !== 'undefined' && typeof wx.getRandomValues === 'function') {
    let offset = 0
    while (offset < size) {
      const chunk = Math.min(WX_RANDOM_CHUNK, size - offset)
      pool.set(await wxRandomBytes(chunk), offset)
      offset += chunk
    }
    return pool
  }
  const nativeCrypto = (globalThis as typeof globalThis & CryptoHolder).crypto
  if (nativeCrypto && typeof nativeCrypto.getRandomValues === 'function') {
    nativeCrypto.getRandomValues(pool)
    return pool
  }
  throw new Error('CSPRNG unavailable')
}

/**
 * 加密前注入 CSPRNG：
 * - 若运行环境没有 crypto.getRandomValues，则临时挂载到 globalThis.crypto；
 * - 若环境已提供只读的 globalThis.crypto，不覆盖（避免只读属性抛出 TypeError）；
 * - 同时临时替换 Math.random，确保 Fortuna 回落 defaultSeedFile 时也全部使用安全随机字节。
 */
async function withWxEntropy<T>(fn: () => T): Promise<T> {
  const pool = await collectEntropy(RANDOM_POOL_SIZE)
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
  const hasNativeGetRandomValues = typeof holder.crypto?.getRandomValues === 'function'
  let createdCrypto = false
  let replacedGetRandomValues = false
  const previousGetRandomValues = holder.crypto?.getRandomValues
  const previousMathRandom = Math.random

  if (!hasNativeGetRandomValues) {
    const polyfillGetRandomValues = (array: ArrayBufferView) => {
      const view = new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
      view.set(take(view.length))
      return array
    }
    try {
      if (!holder.crypto) {
        holder.crypto = { getRandomValues: polyfillGetRandomValues }
        createdCrypto = true
      } else {
        holder.crypto.getRandomValues = polyfillGetRandomValues
        replacedGetRandomValues = true
      }
    } catch {
      // globalThis.crypto 为只读属性时跳过挂载，交由下方 Math.random 注入熵源
    }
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
    try {
      if (createdCrypto) {
        delete holder.crypto
      } else if (replacedGetRandomValues && holder.crypto) {
        if (previousGetRandomValues) holder.crypto.getRandomValues = previousGetRandomValues
        else delete holder.crypto.getRandomValues
      }
    } catch {
      // 忽略只读属性清理异常
    }
  }
}

/** 把口令编成库所需的 UTF-8 二进制字符串，避免中文按 JS 字符长度参与 OAEP */
function utf8ToBinaryString(text: string): string {
  return unescape(encodeURIComponent(text))
}

/** ArrayBuffer 转标准 Base64 */
function bufferToBase64(buffer: ArrayBuffer): string {
  if (typeof wx !== 'undefined' && typeof wx.arrayBufferToBase64 === 'function') {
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
 * OAEP 种子必须来自 wx.getRandomValues（或原生 crypto.getRandomValues），不得用未加种子的 Math.random。
 */
export async function encryptPassword(publicKeyPem: string, password: string): Promise<string> {
  return withWxEntropy(() => {
    const encrypted = importPublicKey(publicKeyPem).encrypt(utf8ToBinaryString(password), sha256.create())
    return bufferToBase64(encrypted)
  })
}