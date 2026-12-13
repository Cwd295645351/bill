/**
 * 助手会话 / 消息持久化。
 */
import { randomUUID } from 'crypto'
import { and, asc, desc, eq, exists, gte } from 'drizzle-orm'
import { db } from '../../database'
import { aiChatMessages, aiChatSessions } from '../../database/schema'

const MAX_SESSIONS_PER_BILL = 50
const LIST_DAYS = 30
const TITLE_MAX = 40
const CONTEXT_ROUNDS = 10
const DAY_MS = 24 * 60 * 60 * 1000

const nowMs = () => Date.now()

/** 会话是否已有消息（空会话不进入列表、也不占 50 个名额） */
const sessionHasMessages = () =>
  exists(
    db
      .select({ id: aiChatMessages.id })
      .from(aiChatMessages)
      .where(eq(aiChatMessages.sessionId, aiChatSessions.id))
  )

/** 截断标题摘要 */
export const summarizeTitle = (text: string) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim()
  if (!t) return '新对话'
  return t.length <= TITLE_MAX ? t : `${t.slice(0, TITLE_MAX)}…`
}

/** 指定时区日历日 YYYY-MM-DD */
const calendarDay = (ms: number, timeZone: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(ms))
      .map((x) => [x.type, x.value])
  )
  return `${p.year}-${p.month}-${p.day}`
}

/** 创建空会话；超限软删最旧 */
export const createSession = async (userId: string, billId: string) => {
  const active = await db
    .select({ id: aiChatSessions.id })
    .from(aiChatSessions)
    .where(
      and(
        eq(aiChatSessions.userId, userId),
        eq(aiChatSessions.billId, billId),
        eq(aiChatSessions.isDel, false),
        sessionHasMessages()
      )
    )
    .orderBy(asc(aiChatSessions.updatedAt))

  const overflow = active.length - (MAX_SESSIONS_PER_BILL - 1)
  if (overflow > 0) {
    for (const row of active.slice(0, overflow)) {
      await db.update(aiChatSessions).set({ isDel: true, updatedAt: nowMs() }).where(eq(aiChatSessions.id, row.id))
    }
  }

  const id = randomUUID()
  const ts = nowMs()
  await db.insert(aiChatSessions).values({
    id,
    userId,
    billId,
    title: '新对话',
    createdAt: ts,
    updatedAt: ts,
    isDel: false
  })
  return { sessionId: id, title: '新对话' }
}

/** 校验会话归属 */
export const getOwnedSession = async (sessionId: string, userId: string, billId: string) => {
  const [row] = await db
    .select()
    .from(aiChatSessions)
    .where(
      and(
        eq(aiChatSessions.id, sessionId),
        eq(aiChatSessions.userId, userId),
        eq(aiChatSessions.billId, billId),
        eq(aiChatSessions.isDel, false)
      )
    )
    .limit(1)
  return row || null
}

/** 软删会话 */
export const softDeleteSession = async (sessionId: string, userId: string, billId: string) => {
  const owned = await getOwnedSession(sessionId, userId, billId)
  if (!owned) return false
  await db.update(aiChatSessions).set({ isDel: true, updatedAt: nowMs() }).where(eq(aiChatSessions.id, sessionId))
  return true
}

/** 列表（约 30 天） */
export const listSessions = async (userId: string, billId: string) => {
  const since = nowMs() - LIST_DAYS * DAY_MS
  return db
    .select({
      id: aiChatSessions.id,
      title: aiChatSessions.title,
      updatedAt: aiChatSessions.updatedAt
    })
    .from(aiChatSessions)
    .where(
      and(
        eq(aiChatSessions.userId, userId),
        eq(aiChatSessions.billId, billId),
        eq(aiChatSessions.isDel, false),
        gte(aiChatSessions.updatedAt, since),
        sessionHasMessages()
      )
    )
    .orderBy(desc(aiChatSessions.updatedAt))
}

/** 按今天/昨天/7天内/30天内分组 */
export const groupSessions = (
  sessions: { id: string; title: string; updatedAt: number }[],
  timeZone = 'Asia/Shanghai'
) => {
  const today = calendarDay(Date.now(), timeZone)
  const yesterday = calendarDay(Date.now() - DAY_MS, timeZone)
  const dayDiff = (ms: number) => {
    const a = new Date(`${today}T12:00:00Z`).getTime()
    const b = new Date(`${calendarDay(ms, timeZone)}T12:00:00Z`).getTime()
    return Math.round((a - b) / DAY_MS)
  }

  const buckets: Record<string, typeof sessions> = {
    今天: [],
    昨天: [],
    '7 天内': [],
    '30 天内': []
  }
  for (const s of sessions) {
    const d = calendarDay(s.updatedAt, timeZone)
    if (d === today) buckets['今天'].push(s)
    else if (d === yesterday) buckets['昨天'].push(s)
    else {
      const diff = dayDiff(s.updatedAt)
      if (diff >= 2 && diff <= 7) buckets['7 天内'].push(s)
      else if (diff > 7 && diff <= 30) buckets['30 天内'].push(s)
    }
  }
  return (['今天', '昨天', '7 天内', '30 天内'] as const)
    .filter((label) => buckets[label].length)
    .map((label) => ({ label, sessions: buckets[label] }))
}

/** 加载消息 */
export const listMessages = async (sessionId: string) => {
  const rows = await db
    .select()
    .from(aiChatMessages)
    .where(eq(aiChatMessages.sessionId, sessionId))
    .orderBy(asc(aiChatMessages.createdAt))
  return rows.map((r) => ({
    role: r.role as 'user' | 'assistant',
    content: r.content,
    citations: r.citationsJson ?? null,
    createdAt: r.createdAt
  }))
}

/** 近 N 轮上下文 */
export const loadRecentMessages = async (sessionId: string, rounds = CONTEXT_ROUNDS) => {
  const all = await listMessages(sessionId)
  return all.slice(-(rounds * 2)).map((m) => ({ role: m.role, content: m.content }))
}

/** 追加一轮消息；首条用户消息更新标题 */
export const appendTurn = async (opts: {
  sessionId: string
  userId: string
  billId: string
  userContent: string
  assistantContent: string
  citations?: unknown
}) => {
  const owned = await getOwnedSession(opts.sessionId, opts.userId, opts.billId)
  if (!owned) return false

  const existing = await db
    .select({ id: aiChatMessages.id })
    .from(aiChatMessages)
    .where(eq(aiChatMessages.sessionId, opts.sessionId))
    .limit(1)

  const ts = nowMs()
  await db.insert(aiChatMessages).values([
    {
      id: randomUUID(),
      sessionId: opts.sessionId,
      role: 'user',
      content: opts.userContent,
      citationsJson: null,
      createdAt: ts
    },
    {
      id: randomUUID(),
      sessionId: opts.sessionId,
      role: 'assistant',
      content: opts.assistantContent,
      citationsJson: opts.citations ?? null,
      createdAt: ts + 1
    }
  ])

  const patch: { updatedAt: number; title?: string } = { updatedAt: ts + 1 }
  if (!existing.length) patch.title = summarizeTitle(opts.userContent)
  await db.update(aiChatSessions).set(patch).where(eq(aiChatSessions.id, opts.sessionId))
  return true
}

export { MAX_SESSIONS_PER_BILL, LIST_DAYS, CONTEXT_ROUNDS }
