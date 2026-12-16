/** 东八区自然日 yyyy-MM-dd */
const shanghaiDateKey = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

/** 近 N 个东八区自然日的起止（含今天），返回 UTC Date 与日键列表（旧→新） */
const shanghaiRange = (days: 7 | 30) => {
  const keys: string[] = []
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  const todayKey = shanghaiDateKey()
  // 从今天往前推 days-1 天
  const probe = new Date()
  for (let i = 0; i < days + 2; i++) {
    const key = formatter
      .formatToParts(new Date(probe.getTime() - i * 24 * 3600 * 1000))
      .reduce((acc, p) => {
        if (p.type !== 'literal') acc[p.type] = p.value
        return acc
      }, {} as Record<string, string>)
    const dateKey = `${key.year}-${key.month}-${key.day}`
    if (!keys.includes(dateKey)) keys.push(dateKey)
    if (keys.length >= days) break
  }
  keys.reverse()
  // 窗口起点：第一天东八区 0 点对应的 UTC 近似（用该日正午反向不够稳，改用固定偏移）
  const startKey = keys[0] || todayKey
  const endKey = keys[keys.length - 1] || todayKey
  const startAt = new Date(`${startKey}T00:00:00+08:00`)
  const endAt = new Date(`${endKey}T23:59:59.999+08:00`)
  return { days, keys, startAt, endAt, startKey, endKey }
}

/** 记账日毫秒 → 东八区 yyyy-MM-dd */
const shanghaiKeyFromTimestamp = (ts: number) => shanghaiDateKey(new Date(ts))

/** 毫秒 → 东八区 yyyy-MM-dd HH:mm:ss，供导出等给人看的文本 */
const shanghaiDateTime = (ts: number | null | undefined) => {
  const n = Number(ts)
  if (!Number.isFinite(n) || n <= 0) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date(n))
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}:${values.second}`
}

/** 东八区今日 0 点到 23:59:59.999 */
const shanghaiToday = () => {
  const key = shanghaiDateKey()
  return {
    startKey: key,
    endKey: key,
    startAt: new Date(`${key}T00:00:00+08:00`),
    endAt: new Date(`${key}T23:59:59.999+08:00`)
  }
}

/** 列表查询时间窗：range 优先；否则 beginDate/endDate；defaultToday 时缺省为今日 */
const resolveTimeBounds = (opts: {
  beginDate?: number
  endDate?: number
  range?: string
  defaultToday?: boolean
}) => {
  if (opts.range === '7' || opts.range === '30') {
    const window = shanghaiRange(opts.range === '30' ? 30 : 7)
    return { startMs: window.startAt.getTime(), endMs: window.endAt.getTime() }
  }
  const begin = Number(opts.beginDate)
  const end = Number(opts.endDate)
  const hasBegin = Number.isFinite(begin) && begin > 0
  const hasEnd = Number.isFinite(end) && end > 0
  if (hasBegin || hasEnd) {
    return {
      startMs: hasBegin ? begin : undefined,
      endMs: hasEnd ? end : undefined
    }
  }
  if (opts.defaultToday) {
    const today = shanghaiToday()
    return { startMs: today.startAt.getTime(), endMs: today.endAt.getTime() }
  }
  return {}
}

export { shanghaiDateKey, shanghaiRange, shanghaiKeyFromTimestamp, shanghaiDateTime, shanghaiToday, resolveTimeBounds }
