import 'koa'

declare module 'koa' {
  interface DefaultState {
    /** 本次请求解析后的语言 */
    locale?: 'zh-CN' | 'en-US'
  }

  interface Request {
    /** JSON 请求体。具体字段由 readBody 写出 */
    body?: unknown
    /** multipart 上传。同名字段多份时为数组 */
    files?: {
      /** 本次上传的文件；同名多 part 时为数组 */
      file?:
        | {
            filepath?: string
            size?: number
            mimetype?: string
            originalFilename?: string
          }
        | Array<{
            filepath?: string
            size?: number
            mimetype?: string
            originalFilename?: string
          }>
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

