/**
 * 与 H5 一致：用登录配置里的公钥做 RSA 加密，再转成 base64 密文。
 * jsrsasign 放在 packageCrypto，登录时再异步加载，避免撑进主包。
 */
let jsr: {
  KEYUTIL: { getKey: (pem: string) => unknown }
  KJUR: { crypto: { Cipher: { encrypt: (text: string, key: unknown, alg: string) => string } } }
  hextob64: (hex: string) => string
} | null = null

function loadJsrsasign() {
  if (jsr) return Promise.resolve(jsr)
  const req = require as typeof require & { async?: (path: string) => Promise<NonNullable<typeof jsr>> }
  const ready = typeof req.async === 'function'
    ? req.async('../packageCrypto/jsrsasign/index')
    : Promise.resolve(req('../packageCrypto/jsrsasign/index') as NonNullable<typeof jsr>)
  return ready.then((mod) => {
    jsr = mod
    return mod
  })
}

export async function encryptPassword(publicKey: string, password: string): Promise<string> {
  const lib = await loadJsrsasign()
  const pub = lib.KEYUTIL.getKey(publicKey)
  const hex = lib.KJUR.crypto.Cipher.encrypt(password, pub, 'RSAOAEP256')
  return lib.hextob64(hex)
}
