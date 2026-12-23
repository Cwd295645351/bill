import { KEYUTIL, KJUR, hextob64 } from 'jsrsasign'

/** RSA-OAEP-256 加密密码，对照现网 use-login（须 jsrsasign 10.x） */
export function encryptPassword(password: string, publicKeyPem: string): string {
  const pub: any = KEYUTIL.getKey(publicKeyPem)
  const encryptData = KJUR.crypto.Cipher.encrypt(password, pub, 'RSAOAEP256')
  return hextob64(encryptData)
}
