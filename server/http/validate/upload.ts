import type { HttpContext, UploadFile } from '../../types/domain'

/**
 * 从 multipart 请求读取单个上传文件（同名多份取首项）。
 * 只做存在性读取，文件大小、MIME 与业务规则校验保留在 service。
 */
export function pickSingleUploadFile(ctx: HttpContext): UploadFile | undefined {
  const raw = ctx.request.files?.file
  if (!raw) return undefined
  return Array.isArray(raw) ? raw[0] : raw
}

/**
 * 从 multipart 请求读取文件列表（兼容单文件与多文件数组）。
 */
export function pickUploadFiles(ctx: HttpContext): UploadFile[] {
  const raw = ctx.request.files?.file
  if (!raw) return []
  return Array.isArray(raw) ? raw.filter(Boolean) : [raw]
}
