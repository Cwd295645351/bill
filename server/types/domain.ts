import type { RouterContext } from 'koa-router'

/** 查询条件。允许按字段名写入，也允许 Sequelize 的 symbol 运算符。 */
export interface WhereBag {
  [key: string]: unknown
  [key: symbol]: unknown
}

/** 上传文件。只保留路由会读的四项。 */
export interface UploadFile {
  /** 临时文件路径 */
  filepath?: string
  /** 文件大小，单位字节 */
  size?: number
  /** 文件类型 */
  mimetype?: string
  /** 原始文件名 */
  originalFilename?: string
}

/** 与 koa-router 实际传入的上下文兼容。请求体是未知的，必须用 readBody 写出类型。 */
export type HttpContext = RouterContext & {
  /** 登录会话。未登录时为空 */
  session?: {
    /** 当前登录用户 */
    bill_userId?: string
    /** 刷新凭证 */
    bill_refreshToken?: string
  } | null
  /** 当前请求。请求体是未知的 */
  request: RouterContext['request'] & {
    /** JSON 请求体。具体字段由 readBody 写出 */
    body?: unknown
    /** multipart 上传。路由只读 file */
    files?: { file?: UploadFile }
  }
}

/** 取出 JSON 请求体。必须写出类型参数，否则结果上不能读取字段名。 */
export function readBody<T extends object>(ctx: HttpContext): T {
  return (ctx.request.body || {}) as T
}

/** 查询串和请求头在只有一个值时保持原字符串。 */
export const queryString = (value: string | string[] | undefined | null): string | undefined =>
  typeof value === 'string' ? value : undefined

/** 将 Sequelize 实例转为普通对象。已经是普通对象时原样返回。 */
export function toPlain<T extends { get?(options?: { plain?: boolean }): T }>(row: T): T {
  return row && row.get ? row.get({ plain: true }) || row : row
}
