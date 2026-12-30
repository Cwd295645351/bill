const DAY_MS = 24 * 60 * 60 * 1000

const calendarDay = (ms: number, timeZone: string): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(ms))

export type SessionGroupKey = 'today' | 'yesterday' | 'last7d' | 'last30d'

/** 按今天/昨天/7天内/30天内分组，附带稳定 groupKey */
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

  const buckets: Record<'今天' | '昨天' | '7 天内' | '30 天内', typeof sessions> = {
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
  const groupKeyByLabel: Record<'今天' | '昨天' | '7 天内' | '30 天内', SessionGroupKey> = {
    今天: 'today',
    昨天: 'yesterday',
    '7 天内': 'last7d',
    '30 天内': 'last30d'
  }
  return (['今天', '昨天', '7 天内', '30 天内'] as const)
    .filter((label) => buckets[label].length)
    .map((label) => ({ label, groupKey: groupKeyByLabel[label], sessions: buckets[label] }))
}
