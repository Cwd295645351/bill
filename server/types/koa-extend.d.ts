import 'koa'

declare module 'koa' {
  interface Request {
    /** JSON 请求体。具体字段由 readBody 写出 */
    body?: unknown
    /** multipart 上传。路由只读 file */
    files?: {
      /** 本次上传的文件 */
      file?: {
        /** 临时文件路径 */
        filepath?: string
        /** 文件大小，单位字节 */
        size?: number
        /** 文件类型 */
        mimetype?: string
        /** 原始文件名 */
        originalFilename?: string
      }
    }
  }

  interface Context {
    /** 登录会话。未登录时为空 */
    session?: {
      /** 当前登录用户 */
      bill_userId?: string
      /** 刷新凭证 */
      bill_refreshToken?: string
    } | null
  }
}
