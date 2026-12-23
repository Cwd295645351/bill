import { and, isNotNull, lte } from 'drizzle-orm'
import { db, encryptions } from '../../database/index'
import { rotateEncryptionKey } from '../../database/ensureEncryption'
import { DEFAULT_TIMEZONE } from '../../utils/timezone'

/** 启动后立刻检查，之后每 10 分钟再看一次 */
const CHECK_MS = 10 * 60 * 1000

const pad2 = (value: number) => String(value).padStart(2, '0')

/**
 * 当天北京时间 02:00:00 对应的毫秒时间戳。
 * 用日历日拼 +08:00，避免把「此刻的小时」带进 02:00。
 */
const todayTwoAmMs = (now = Date.now()) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date(now))
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value)
  const year = get('year')
  const month = get('month')
  const day = get('day')
  return Date.parse(`${year}-${pad2(month)}-${pad2(day)}T02:00:00+08:00`)
}

/** 现在不早于当天 02:00，且当前钥生效时刻早于当天 02:00 时必须轮换 */
const shouldAutoRotate = (rotatedAt: number, now = Date.now()) => {
  const todayTwo = todayTwoAmMs(now)
  return now >= todayTwo && rotatedAt < todayTwo
}

/** 宽限到期后把上一把私钥从可检索存储清掉 */
const clearExpiredPreviousKey = async () => {
  const now = Date.now()
  await db
    .update(encryptions)
    .set({ previousPrivateKey: null, previousUntil: null })
    .where(and(isNotNull(encryptions.previousUntil), lte(encryptions.previousUntil, now)))
}

const tickEncryptionRotate = async () => {
  await clearExpiredPreviousKey()
  const rows = await db.select({ rotatedAt: encryptions.rotatedAt }).from(encryptions).limit(1)
  const rotatedAt = rows[0]?.rotatedAt
  if (rotatedAt == null) return
  if (!shouldAutoRotate(rotatedAt)) return
  await rotateEncryptionKey()
  console.info('登录密钥已按北京时间凌晨 2 点自动轮换')
}

/** 启动后立即检查一次，之后按间隔重复。失败只打日志。 */
const startEncryptionRotate = () => {
  const run = () => {
    tickEncryptionRotate().catch((err: unknown) => {
      console.error('登录密钥轮换检查失败：', err instanceof Error ? err.message : err)
    })
  }
  run()
  setInterval(run, CHECK_MS)
}

export { startEncryptionRotate, tickEncryptionRotate, shouldAutoRotate, todayTwoAmMs }
