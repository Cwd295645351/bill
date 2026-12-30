import './config/loadEnv'
import path from 'path'
import fs from 'fs'
import Koa from 'koa'
import json from 'koa-json'
import onerror from 'koa-onerror'
import logger from 'koa-logger'
import koaBody from 'koa-body'
import morgan from 'koa-morgan'
import session from 'koa-generic-session'
import cors from 'koa2-cors'
import koajwt from 'koa-jwt'
import { createRequire } from 'module'
import type { Context, Next } from 'koa'
import type Router from 'koa-router'
import { loadSecrets } from './config/secrets'
import { resolveServerRoot } from './config/serverRoot'
import VERSION from './config/version'
import { redactSensitiveUrl } from './http/redact-url'
import { securityHeaders } from './http/security-headers'
import { isTrustedHttps } from './http/trusted-https'
import { resolveLocale } from './http/locale'
import { translateMessage } from './http/messages'

/**
 * 本地模块放到环境变量就绪之后再加载。
 * 静态 import 会在读 .env 之前执行，数据库配置会误报缺少口令。
 */
const nodeRequire = createRequire(__filename)

const loadDefault = <T>(id: string): T => {
  const loaded = nodeRequire(id) as T & { default?: T }
  return loaded.default ?? loaded
}

try {
  loadSecrets()
  nodeRequire('./config/db')
} catch (err: unknown) {
  console.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
}

const { store: redisSessionStore } = nodeRequire('./utils/redis') as typeof import('./utils/redis')
const { connectDB } = nodeRequire('./database/index') as typeof import('./database/index')
const common = loadDefault<Router>('./modules/auth/index')
const bill = loadDefault<Router>('./modules/bill/index')
const transaction = loadDefault<Router>('./modules/transaction/index')
const budget = loadDefault<Router>('./modules/budget/index')
const overview = loadDefault<Router>('./modules/overview/index')
const plan = loadDefault<Router>('./modules/plan/index')
const asset = loadDefault<Router>('./modules/asset/index')
const billtype = loadDefault<Router>('./modules/catalog/index')
const ai = loadDefault<Router>('./modules/ai/index')
const admin = loadDefault<Router>('./modules/admin/index')
const { startSecurityEventRetention } = nodeRequire('./modules/admin/security-retention') as typeof import('./modules/admin/security-retention')
const { startEncryptionRotate } = nodeRequire('./modules/auth/encryption-rotate') as typeof import('./modules/auth/encryption-rotate')
const { jwtGuard } = nodeRequire('./modules/auth/jwt-guard') as typeof import('./modules/auth/jwt-guard')

const app = new Koa()
const serverRoot = resolveServerRoot(__dirname)
const secrets = loadSecrets()
const isProduction = process.env.NODE_ENV === 'production'

// error handler
onerror(app)

// 初始化数据库连接（失败则退出，避免服务在无数据库情况下运行）
connectDB()
  .then(() => {
    startSecurityEventRetention()
    startEncryptionRotate()
  })
  .catch((err: unknown) => {
    console.error(err)
    process.exit(1)
  })

app.use(securityHeaders())
app.use(json())
app.use(logger())

app.use(async (ctx: Context, next: Next) => {
  const start = new Date()
  await next()
  const ms = Number(new Date()) - Number(start)
  console.log(`${ctx.method} ${redactSensitiveUrl(ctx.url)} - ${ms}ms`)
})

const redactStream = (stream: NodeJS.WritableStream): NodeJS.WritableStream =>
  ({
    write(chunk: string | Buffer, encoding?: BufferEncoding | ((error?: Error | null) => void), cb?: (error?: Error | null) => void) {
      const text = redactSensitiveUrl(String(chunk))
      if (typeof encoding === 'function') return stream.write(text, encoding)
      return stream.write(text, encoding as BufferEncoding, cb)
    }
  }) as NodeJS.WritableStream

if (!isProduction) {
  app.use(
    morgan('dev', {
      stream: redactStream(process.stdout)
    })
  )
} else {
  const logDir = path.join(serverRoot, 'logs')
  fs.mkdirSync(logDir, { recursive: true })
  const logFileName = path.join(logDir, 'access.log')
  const writeStream = fs.createWriteStream(logFileName, {
    flags: 'a',
    mode: 0o600
  })
  writeStream.on('error', (err) => {
    console.error('访问日志写入失败：', err.message)
  })
  app.use(
    morgan('combined', {
      stream: redactStream(writeStream)
    })
  )
}

app.keys = [secrets.sessionSecret]
// 不写死 cookie.secure。生产进程仍监听明文端口：
// 只有直连 TLS，或本机反代带 X-Forwarded-Proto=https 时，才把本次连接视为加密，由 cookies 库补上 Secure。
// 小程序开发者工具直连 http://localhost:3000 时若强制 Secure，写 Session 会抛错并变成 500。
app.use(async (ctx: Context, next: Next) => {
  if (isTrustedHttps(ctx)) ctx.cookies.secure = true
  await next()
})
app.use(
  session({
    cookie: {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000
    },
    store: redisSessionStore
  })
)

const corsOrigin = (ctx: Context) => {
  const requestOrigin = ctx.get('Origin')
  if (!requestOrigin) return false
  if (secrets.corsOrigins.includes(requestOrigin)) return requestOrigin
  return false
}

app.use(
  cors({
    origin: corsOrigin,
    maxAge: 5,
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'Accept', 'Accept-Language'],
    exposeHeaders: ['WWW-Authenticate', 'Server-Authorization', 'X-Export-Truncated', 'X-Export-Total']
  })
)

app.use(async (ctx: Context, next: Next) => {
  ctx.state.locale = resolveLocale(ctx)
  await next()
  if (
    ctx.state.locale === 'en-US' &&
    ctx.body &&
    typeof ctx.body === 'object' &&
    !Buffer.isBuffer(ctx.body) &&
    typeof (ctx.body as { message?: unknown }).message === 'string'
  ) {
    const body = ctx.body as { message: string; data?: unknown }
    if (body.message) {
      body.message = translateMessage(body.message, 'en-US')
    }
    // 资产等接口把提示放在 data.message（如成员对账说明），同样按映射翻译
    const data = body.data
    if (data && typeof data === 'object' && !Array.isArray(data) && !Buffer.isBuffer(data)) {
      const nested = data as { message?: unknown }
      if (typeof nested.message === 'string' && nested.message) {
        nested.message = translateMessage(nested.message, 'en-US')
      }
    }
  }
})

app.use((ctx: Context, next: Next) => {
  return next().catch((err: { status?: number; message?: string }) => {
    if (err.status === 401) {
      ctx.headers['Content-Type'] = 'application/json'
      ctx.status = 401
      ctx.body = {
        retCode: 401,
        message: '接口鉴权失败，请重新登录'
      }
    } else {
      console.error('未捕获异常：', err instanceof Error ? err.stack || err.message : err)
      ctx.status = 500
      ctx.body = {
        data: null,
        message: '系统异常,请稍后再试'
      }
    }
  })
})

app.use(
  koajwt({
    secret: secrets.jwtSecret,
    algorithms: ['HS256']
  }).unless({
    path: [
      /^\/api\/v1\/common\/login$/,
      /^\/api\/v1\/common\/login_config$/,
      /^\/api\/v1\/common\/captcha$/,
      /^\/api\/v1\/common\/register$/,
      /^\/api\/v1\/common\/wxLogin$/,
      /^\/api\/v1\/common\/wxBind$/,
      /^\/api\/v1\/common\/wxRegister$/,
      /^\/api\/v1\/common\/refreshToken$/,
      /^\/api\/v1\/transaction\/image\/file$/,
      /^\/api\/v1\/common\/avatar\/file$/
    ]
  })
)

app.use(jwtGuard)

const MAX_MULTIPART_TOTAL_BYTES = 9 * 10485760
const JSON_BODY_LIMIT = '1mb'
/** 仅这些已登录上传接口才解析 multipart，公开路径不能吃掉几十兆临时文件 */
const UPLOAD_PATHS = new Set([
  `/api/${VERSION}/transaction/image`,
  `/api/${VERSION}/transaction/const`,
  `/api/${VERSION}/common/avatar`,
  `/api/${VERSION}/ai/parse-image`
])

const isUploadPath = (path: string) => UPLOAD_PATHS.has(path)

const bodyOnError = (err: { message?: string }, ctx: Context) => {
  const msg = (err && err.message) || ''
  if (/maxFileSize|max file size|limit/i.test(msg)) {
    ctx.status = 200
    ctx.body = {
      retCode: 1,
      message: '上传总大小超限，请缩小图片或减少张数',
      data: null
    }
    return
  }
  throw err
}

app.use((ctx: Context, next: Next) => {
  const upload = isUploadPath(ctx.path)
  return koaBody({
    jsonLimit: JSON_BODY_LIMIT,
    formLimit: JSON_BODY_LIMIT,
    textLimit: JSON_BODY_LIMIT,
    multipart: upload,
    formidable: upload ? { maxFileSize: MAX_MULTIPART_TOTAL_BYTES } : undefined,
    onError: bodyOnError
  })(ctx, next)
})

app.use(async (ctx: Context, next: Next) => {
  ctx.state.locale = resolveLocale(ctx)
  await next()
})

const mount = (router: Router) => {
  app.use(router.routes())
  app.use(router.allowedMethods())
}

mount(common)
mount(bill)
mount(transaction)
mount(budget)
mount(overview)
mount(plan)
mount(asset)
mount(billtype)
mount(ai)
mount(admin)

app.on('error', (err: Error, ctx: Context) => {
  console.error('server error', err, ctx && redactSensitiveUrl(ctx.url || ''))
})

export default app

