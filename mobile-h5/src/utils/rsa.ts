import { KEYUTIL, KJUR, hextob64 } from 'jsrsasign'

/** 须与电脑端、现网 H5 一样用 jsrsasign 10.x 的 RSAOAEP256；11.x 会报 unsupported key or algorithm */
export function encryptPassword(password: string, publicKeyPem: string): string {
  const pub: any = KEYUTIL.getKey(publicKeyPem)
  const encryptData = KJUR.crypto.Cipher.encrypt(password, pub, 'RSAOAEP256')
  return hextob64(encryptData)
}
