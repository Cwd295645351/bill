import { randomUUID } from 'crypto'
import { client } from '../../utils/redis'
import { xssData } from '../../utils/xss'
import { writeSecurityEvent, type SecurityEventInput } from '../../utils/ops-record'

/** 连续「滑块已过且密码不匹配」达到该次数后暂停 */
export const FAIL_LIMIT = 5
/** 登录名暂停窗口（秒） */
export const LOCK_TTL_SEC = 900
/** 未暂停时失败计数 TTL（1 天） */
export const FAIL_TTL_SEC = 24 * 60 * 60
/** 来源滑动窗口（毫秒） */
export const SOURCE_WINDOW_MS = 15 * 60 * 1000
/** 同一来源任意连续 15 分钟内密码类提交上限；大于该值拒绝 */
export const SOURCE_PWD_LIMIT = 20
/** 同一来源任意连续 15 分钟内拉题上限；大于该值拒绝 */
export const SOURCE_CAP_LIMIT = 40
/** 同一来源任意连续 15 分钟内微信静默登录上限；大于该值拒绝 */
export const SOURCE_WX_LIMIT = 40

const FAIL_PREFIX = 'bill:auth:fail:'
const LOCK_PREFIX = 'bill:auth:lock:'
const SRC_PWD_PREFIX = 'bill:auth:src:pwd:'
const SRC_CAP_PREFIX = 'bill:auth:src:cap:'
const SRC_WX_PREFIX = 'bill:auth:src:wx:'

const PASSWORD_MISMATCH = '账号密码不匹配'

export class LimitStoreUnavailableError extends Error {
  constructor(action: string, cause?: unknown) {
    super('登录防护暂时不可用')
    this.name = 'LimitStoreUnavailableError'
    ;(this as Error & { action?: string; cause?: unknown }).action = action
    if (cause !== undefined) (this as Error & { cause?: unknown }).cause = cause
  }
}

export type SourceKind = 'pwd' | 'cap' | 'wx'

export type PauseState = {
  paused: boolean
  remainingMs: number
}

export type SourceWindowHit = {
  over: boolean
  remainingMs: number
}

/** 剩余等待向上取整到分钟，至少 1 */
export function waitMinutes(remainingMs: number): number {
  return Math.max(1, Math.ceil(remainingMs / 60000))
}

export function pauseMessage(remainingMs: number): string {
  return `该账号已暂停密码登录，请约 ${waitMinutes(remainingMs)} 分钟后再试`
}

export function rateLimitMessage(remainingMs: number): string {
  return `操作过于频繁，请约 ${waitMinutes(remainingMs)} 分钟后再试`
}

export function isPasswordMismatch(err: string | null | undefined): boolean {
  return err === PASSWORD_MISMATCH
}

function loginNameKeyPart(username: string): string {
  return xssData(username)
}

function failKey(username: string): string {
  return `${FAIL_PREFIX}${loginNameKeyPart(username)}`
}

function lockKey(username: string): string {
  return `${LOCK_PREFIX}${loginNameKeyPart(username)}`
}

function sourceKey(kind: SourceKind, source: string): string {
  const prefix = kind === 'cap' ? SRC_CAP_PREFIX : kind === 'wx' ? SRC_WX_PREFIX : SRC_PWD_PREFIX
  return `${prefix}${source || 'unknown'}`
}

function sourceLimit(kind: SourceKind): number {
  if (kind === 'cap') return SOURCE_CAP_LIMIT
  if (kind === 'wx') return SOURCE_WX_LIMIT
  return SOURCE_PWD_LIMIT
}

function failClosed(action: string, err: unknown): never {
  console.error(`登录防护 Redis 不可用（${action}，本层拒绝）：`, err instanceof Error ? err.message : err)
  throw new LimitStoreUnavailableError(action, err)
}

function remainingFromLockedUntil(lockedUntil: number, now: number): number {
  return Math.max(0, lockedUntil - now)
}

function remainingFromOldest(oldestMs: number, now: number): number {
  return Math.max(0, oldestMs + SOURCE_WINDOW_MS - now)
}

/** 暂停 Key 已消失而失败计数仍 ≥ 上限时删掉，避免到期后立刻再锁 */
async function deleteStaleFailIfUnlocked(username: string): Promise<void> {
  const countRaw = await client.get(failKey(username))
  if (countRaw == null) return
  if (Number(countRaw) >= FAIL_LIMIT) await client.del(failKey(username))
}

/**
 * 查询登录名是否在暂停期内。lock 过期或不存在时清掉残留的满额失败计数。
 */
export async function readLoginPause(username: string): Promise<PauseState> {
  const notPaused: PauseState = { paused: false, remainingMs: 0 }
  if (!username) return notPaused
  try {
    const now = Date.now()
    const lockedUntilRaw = await client.get(lockKey(username))
    if (lockedUntilRaw != null && lockedUntilRaw !== '') {
      const lockedUntil = Number(lockedUntilRaw)
      if (Number.isFinite(lockedUntil) && lockedUntil > now) {
        return { paused: true, remainingMs: remainingFromLockedUntil(lockedUntil, now) }
      }
      await client.del(lockKey(username))
    }
    await deleteStaleFailIfUnlocked(username)
    return notPaused
  } catch (err: unknown) {
    if (err instanceof LimitStoreUnavailableError) throw err
    failClosed('查询暂停', err)
  }
}

/**
 * 滑块已过且验密不匹配时累计。暂停期内不再增加。
 * 满 5 次写入暂停 Key，保留 fail 并把 TTL 改为 900 秒。
 */
export async function recordPasswordFail(
  username: string,
  event?: Pick<SecurityEventInput, 'channel' | 'source' | 'userId'>
): Promise<void> {
  if (!username) return
  try {
    const pause = await readLoginPause(username)
    if (pause.paused) return
    const count = await client.incr(failKey(username))
    if (count >= FAIL_LIMIT) {
      const lockedUntil = Date.now() + LOCK_TTL_SEC * 1000
      // NX：窗口固定 15 分钟，再提交不得延长
      const created = await client.set(lockKey(username), String(lockedUntil), 'EX', LOCK_TTL_SEC, 'NX')
      await client.expire(failKey(username), LOCK_TTL_SEC)
      if (created === 'OK') {
        writeSecurityEvent({
          action: 'login_paused',
          outcome: 'error',
          loginName: username,
          userId: event?.userId,
          channel: event?.channel || 'unknown',
          source: event?.source || 'unknown'
        })
      }
    } else {
      await client.expire(failKey(username), FAIL_TTL_SEC)
    }
  } catch (err: unknown) {
    if (err instanceof LimitStoreUnavailableError) throw err
    failClosed('累计失败次数', err)
  }
}

/** 密码登录或绑定成功后清掉失败计数 */
export async function clearPasswordFail(username: string): Promise<void> {
  if (!username) return
  try {
    await client.del(failKey(username))
  } catch (err: unknown) {
    if (err instanceof LimitStoreUnavailableError) throw err
    failClosed('清除失败次数', err)
  }
}

/**
 * 请求到达即记一笔来源窗口。大于上限视为过频；读写失败则拒绝。
 */
export async function noteSourceWindow(kind: SourceKind, source: string): Promise<SourceWindowHit> {
  const notOver: SourceWindowHit = { over: false, remainingMs: 0 }
  try {
    const key = sourceKey(kind, source)
    const now = Date.now()
    const cutoff = now - SOURCE_WINDOW_MS
    const member = `${now}:${randomUUID()}`
    await client.zadd(key, now, member)
    await client.zremrangebyscore(key, '-inf', cutoff)
    const count = await client.zcard(key)
    await client.expire(key, LOCK_TTL_SEC)
    const limit = sourceLimit(kind)
    if (count <= limit) return notOver
    const oldest = await client.zrange(key, 0, 0, 'WITHSCORES')
    const oldestMs = oldest && oldest.length >= 2 ? Number(oldest[1]) : now
    const remainingMs = Number.isFinite(oldestMs) ? remainingFromOldest(oldestMs, now) : SOURCE_WINDOW_MS
    return { over: true, remainingMs }
  } catch (err: unknown) {
    if (err instanceof LimitStoreUnavailableError) throw err
    failClosed(kind === 'cap' ? '拉题来源窗口' : kind === 'wx' ? '微信登录来源窗口' : '密码类来源窗口', err)
  }
}
