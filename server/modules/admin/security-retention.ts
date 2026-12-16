import { lt } from 'drizzle-orm'
import { db, securityEvents } from '../../database/index'

/** 安全事件保留六个月，按 180 天计算 */
const RETENTION_MS = 180 * 24 * 60 * 60 * 1000

/** 每天扫一次过期行 */
const SWEEP_MS = 24 * 60 * 60 * 1000

/**
 * 删除超过保留期的安全事件。
 * 管理操作与成员变更不在此清理。
 */
const purgeExpiredSecurityEvents = async () => {
  const cutoff = Date.now() - RETENTION_MS
  await db.delete(securityEvents).where(lt(securityEvents.createdAt, cutoff))
}

/** 启动后立即清一次，之后按天重复。失败只打日志。 */
const startSecurityEventRetention = () => {
  const run = () => {
    purgeExpiredSecurityEvents().catch((err: unknown) => {
      console.error('安全事件清理失败：', err instanceof Error ? err.message : err)
    })
  }
  run()
  setInterval(run, SWEEP_MS)
}

export { purgeExpiredSecurityEvents, startSecurityEventRetention }
