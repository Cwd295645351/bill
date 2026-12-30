/**
 * 问数引用：结构图规格。只存白名单，不存完整工具观察。不生成去页面核对入口。
 */
export const CITATIONS_VERSION = 1 as const

export type ChartKind = 'structure' | 'comparison'

export type ChartItem = {
  name: string
  amount: number
}

export type ChartSpec = {
  kind: ChartKind
  title: string
  timeLabel: string
  items: ChartItem[]
  signed?: boolean
}

export type CitationsPayload = {
  version: typeof CITATIONS_VERSION
  chart: ChartSpec | null
  /** 历史字段；新写入与校验一律为空，前端不渲染核对入口 */
  sources: []
}

export type ToolObservation = {
  toolName: string
  output: unknown
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null

const isOk = (output: unknown) => asRecord(output)?.ok === true

const clampItems = (items: ChartItem[]): ChartItem[] => items.slice(0, 12)

const sanitizeName = (name: unknown) =>
  String(name || '')
    .replace(/```/g, '')
    .replace(/[\r\n]+/g, ' ')
    .trim()

const toChartItems = (rows: unknown, nameKey: string, amountKey: string): ChartItem[] => {
  if (!Array.isArray(rows)) return []
  const items: ChartItem[] = []
  for (const row of rows) {
    const rec = asRecord(row)
    if (!rec) continue
    const name = sanitizeName(rec[nameKey])
    const amount = rec[amountKey]
    if (!name || !isFiniteNumber(Number(amount))) continue
    items.push({ name, amount: Number(amount) })
    if (items.length >= 12) break
  }
  return items
}

const validateChart = (chart: unknown): ChartSpec | null => {
  const rec = asRecord(chart)
  if (!rec) return null
  const kind = rec.kind
  if (kind !== 'structure' && kind !== 'comparison') return null
  const title = sanitizeName(rec.title)
  const timeLabel = sanitizeName(rec.timeLabel)
  if (!title || !timeLabel) return null
  if (!Array.isArray(rec.items) || rec.items.length < 2 || rec.items.length > 12) return null
  const items: ChartItem[] = []
  for (const raw of rec.items) {
    const item = asRecord(raw)
    if (!item) return null
    const name = sanitizeName(item.name)
    if (!name || !isFiniteNumber(item.amount)) return null
    items.push({ name, amount: item.amount })
  }
  if (items.length < 2) return null
  const signed = rec.signed === true ? true : undefined
  return { kind, title, timeLabel, items, ...(signed ? { signed: true } : {}) }
}

/** 写入前校验：非法图丢弃为 null，不影响正文；核对入口一律丢弃 */
export const validateCitations = (input: unknown): CitationsPayload => {
  const rec = asRecord(input)
  const chart = rec ? validateChart(rec.chart) : null
  return { version: CITATIONS_VERSION, chart, sources: [] }
}

const fromAnnualChart = (output: unknown): ChartSpec | null => {
  const rec = asRecord(output)
  const data = asRecord(rec?.data)
  if (!data) return null
  const year = data.year
  const timeLabel = isFiniteNumber(year) ? `${year}年` : '年报'
  const categories = toChartItems(data.categories, 'name', 'money')
  if (categories.length >= 2) {
    return { kind: 'structure', title: '支出分类', timeLabel, items: clampItems(categories) }
  }
  return null
}

const fromAnnualMonths = (output: unknown): ChartSpec | null => {
  const rec = asRecord(output)
  const data = asRecord(rec?.data)
  if (!data) return null
  const year = data.year
  const timeLabel = isFiniteNumber(year) ? `${year}年` : '各月'
  const months = Array.isArray(data.months) ? data.months : []
  const items: ChartItem[] = []
  for (const row of months) {
    const recRow = asRecord(row)
    if (!recRow) continue
    const month = recRow.month
    const amount = Number(recRow.totalConsumption ?? recRow.totalExpense)
    if (!isFiniteNumber(month) || !isFiniteNumber(amount)) continue
    if (amount === 0) continue
    items.push({ name: `${month}月`, amount })
  }
  if (items.length < 2) return null
  return { kind: 'comparison', title: '各月消费', timeLabel, items: clampItems(items) }
}

const fromOverviewComparison = (observations: ToolObservation[]): ChartSpec | null => {
  const balances = observations.filter((o) => o.toolName === 'get_overview_balance' && isOk(o.output))
  if (balances.length < 2) return null
  const items: ChartItem[] = []
  for (const row of balances) {
    const rec = asRecord(row.output)
    const data = asRecord(rec?.data)
    const label = sanitizeName(rec?.rangeLabel) || '区间'
    const amount = Number(data?.consumptionCost ?? data?.totalCost ?? data?.totalExpense)
    if (!isFiniteNumber(amount)) continue
    items.push({ name: label, amount })
  }
  if (items.length < 2) return null
  return {
    kind: 'comparison',
    title: '开销对比',
    timeLabel: items.map((i) => i.name).join(' / '),
    items: clampItems(items)
  }
}

const fromSettlementNets = (output: unknown): ChartSpec | null => {
  const rec = asRecord(output)
  const nets = rec?.memberNets
  const items = toChartItems(nets, 'name', 'net')
  if (items.length < 2) return null
  const timeLabel = sanitizeName(rec?.rangeLabel) || '本区间'
  return { kind: 'comparison', title: '成员净额', timeLabel, items: clampItems(items), signed: true }
}

const fromFourMoney = (output: unknown): ChartSpec | null => {
  const rec = asRecord(output)
  const four = rec?.fourMoney
  const items = toChartItems(four, 'name', 'amount').filter((item) => item.amount !== 0)
  if (items.length < 2) return null
  return { kind: 'structure', title: '四笔钱', timeLabel: '当前', items: clampItems(items) }
}

/**
 * 仅用本轮成功工具观察出图；用户/助手 mermaid 正文一律忽略。
 * 优先级：分类结构 > 近几月对比 > 成员净额 > 四笔钱。
 */
export const buildChartFromToolResults = (observations: ToolObservation[]): ChartSpec | null => {
  const ok = (observations || []).filter((o) => isOk(o.output))
  const annual = ok.find((o) => o.toolName === 'get_annual_report')
  if (annual) {
    const structure = fromAnnualChart(annual.output)
    if (structure) return structure
  }
  const monthCmp = annual ? fromAnnualMonths(annual.output) : null
  const overviewCmp = fromOverviewComparison(ok)
  if (monthCmp || overviewCmp) return overviewCmp || monthCmp
  const settle = ok.find((o) => o.toolName === 'get_settlement')
  if (settle) {
    const nets = fromSettlementNets(settle.output)
    if (nets) return nets
  }
  const asset = ok.find((o) => o.toolName === 'get_asset_summary')
  if (asset) {
    const four = fromFourMoney(asset.output)
    if (four) return four
  }
  return null
}

export const assembleCitations = (observations: ToolObservation[]): CitationsPayload =>
  validateCitations({
    version: CITATIONS_VERSION,
    chart: buildChartFromToolResults(observations),
    sources: []
  })

/** 从助手正文剥离 mermaid 围栏与 HTML，用户 mermaid 不进入 chart */
export const stripUnsafeAssistantText = (text: string) =>
  String(text || '')
    .replace(/```mermaid[\s\S]*?```/gi, '')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .trim()
