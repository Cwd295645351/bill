/** 与 rsa-oaep-encryption 运行时子集对齐，实现由 prune-npm 从 dist/main.cjs 生成 */
export function importPublicKey(pem: string): {
  encrypt(data: string, hash: unknown): ArrayBuffer
}

export const sha256: {
  create(): unknown
}
