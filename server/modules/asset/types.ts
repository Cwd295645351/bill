/**
 * 家庭资产各路由的入参和结果。
 * 一项路由一份入参，只保留该路由从查询串或请求体读到、并交给服务的字段。
 * 会放进响应 data 的能力声明结果，只含现在就会返回的字段。删除成功时 data 为空，不另造结果。
 * 盘点时间是毫秒时间戳。查询串里的起止日、截至日仍是日期文本。
 */

/** 成员名单。查询串只读账本编号 */
export interface MemberListInput {
  /** 账本编号 */
  billId?: string
}

/** 新增成员。校验前名称和账本编号可以缺失 */
export interface AddMemberInput {
  /** 显示名 */
  name?: string
  /** 账本编号 */
  billId?: string
}

/** 编辑成员。账本编号不在请求体里，由成员编号反查 */
export interface EditMemberInput {
  /** 成员编号 */
  id?: string
  /** 新的显示名 */
  name?: string
}

/** 删除成员。查询串只读成员编号 */
export interface DeleteMemberInput {
  /** 成员编号 */
  id?: string
}

/** 成员接口放进响应 data 的一项。linked 表示已对应账本账号 */
export interface MemberResult {
  /** 成员编号 */
  id?: string
  /** 显示名 */
  name?: string
  /** 账本编号 */
  billId?: string
  /** 是否已对应账本账号 */
  linked: boolean
}

/** 资产名单。查询串只读账本、成员、类型和四笔钱 */
export interface AssetListInput {
  /** 账本编号 */
  billId?: string
  /** 资产成员。不传表示不限 */
  memberId?: string
  /** 资产类型 */
  type?: string
  /** 四笔钱分类 */
  fourMoneyType?: string
}

/** 带统计的资产名单。查询串只读账本和成员 */
export interface AssetStatsInput {
  /** 账本编号 */
  billId?: string
  /** 资产成员。不传表示不限 */
  memberId?: string
}

/** 新增资产。校验前各字段可以缺失，金额仍接受数字或文本 */
export interface AddAssetInput {
  /** 资产名称 */
  name?: string
  /** 账本编号 */
  billId?: string
  /** 所属资产成员 */
  memberId?: string
  /** 资产类型 */
  type?: string
  /** 四笔钱分类 */
  fourMoneyType?: string
  /** 当前金额，单位元 */
  latestAmount?: number | string
  /** 保险类别。非保险资产为空 */
  insuranceCategory?: string | null
  /** 年缴保费，单位元 */
  annualPremium?: number | string | null
  /** 币种，例如 CNY */
  currency?: string | null
  /** 渠道或机构 */
  channel?: string | null
  /** 周转周期，例如 T+0 */
  turnaroundCycle?: string | null
}

/** 编辑资产。账本编号不在请求体里，由资产编号反查 */
export interface EditAssetInput {
  /** 资产编号 */
  id?: string
  /** 资产名称 */
  name?: string
  /** 所属资产成员 */
  memberId?: string
  /** 资产类型 */
  type?: string
  /** 四笔钱分类 */
  fourMoneyType?: string
  /** 当前金额，单位元 */
  latestAmount?: number | string
  /** 保险类别 */
  insuranceCategory?: string | null
  /** 年缴保费，单位元 */
  annualPremium?: number | string | null
  /** 币种 */
  currency?: string | null
  /** 渠道或机构 */
  channel?: string | null
  /** 周转周期 */
  turnaroundCycle?: string | null
}

/** 删除资产。查询串只读资产编号 */
export interface DeleteAssetInput {
  /** 资产编号 */
  id?: string
}

/** 资产上挂的成员表行。名单会带上，创建和编辑不一定有 */
export interface AssetMemberRow {
  /** 成员编号 */
  id?: string
  /** 账本编号 */
  billId?: string
  /** 显示名 */
  name?: string
  /** 对应的账本账号。自定义成员为空 */
  userId?: string | null
  /** 是否已停用或隐藏 */
  isDel?: boolean
}

/** 单笔资产放进响应 data 的列。创建、编辑和名单共用 */
export interface AssetResult {
  /** 资产编号 */
  id?: string
  /** 资产名称 */
  name?: string
  /** 账本编号 */
  billId?: string
  /** 所属资产成员 */
  memberId?: string
  /** 资产类型 */
  type?: string
  /** 币种 */
  currency?: string
  /** 四笔钱分类 */
  fourMoneyType?: string | null
  /** 渠道或机构 */
  channel?: string | null
  /** 周转周期 */
  turnaroundCycle?: string
  /** 是否计入负债 */
  isDebt?: boolean
  /** 最新金额，单位元 */
  latestAmount?: number
  /** 保险类别 */
  insuranceCategory?: string | null
  /** 年缴保费，单位元 */
  annualPremium?: number | null
  /** 最近一次盘点时间，毫秒时间戳 */
  lastUpdatedDate?: number | null
  /** 是否已删除留档 */
  isDel?: boolean
  /** 联查到的资产成员 */
  member?: AssetMemberRow | null
}

/** 统计行里的一条资产。金额已折成人民币 */
export interface AssetStatsItem {
  /** 资产编号 */
  id?: string
  /** 资产名称 */
  name?: string
  /** 所属资产成员 */
  memberId?: string
  /** 成员名称 */
  memberName: string
  /** 资产类型 */
  type?: string | number
  /** 四笔钱分类 */
  fourMoneyType?: string
  /** 渠道或机构 */
  channel: string
  /** 周转周期 */
  turnaroundCycle: string
  /** 原币种 */
  currency: string
  /** 原币金额 */
  rawAmount: number
  /** 折成人民币后的金额，单位元 */
  latestAmount: number
  /** 是否计入负债 */
  isDebt: boolean
  /** 保险类别。非保险资产为空字符串 */
  insuranceCategory: string
  /** 年缴保费，单位元 */
  annualPremium: number | null
  /** 上一次金额，单位元。没有对比时为空 */
  prevAmount: number | null
  /** 相对上一次的差额，单位元 */
  change: number | null
  /** 占所在分组的百分比 */
  percent: number
}

/** 按类型汇总的一组 */
export interface AssetStatsGroup {
  /** 资产类型 */
  type: string
  /** 类型名称 */
  typeName: string
  /** 组内合计，单位元 */
  amount: number
  /** 相对上一次的差额，单位元 */
  change: number | null
  /** 占资产或负债的百分比 */
  percent: number
  /** 组内资产 */
  assets: AssetStatsItem[]
}

/** 带统计的资产名单放进响应 data 的内容 */
export interface AssetStatsResult {
  /** 资产合计，单位元 */
  assetAmount: number
  /** 负债合计，单位元 */
  debtAmount: number
  /** 净资产，单位元 */
  netAmount: number
  /** 资产分组 */
  assetGroups: AssetStatsGroup[]
  /** 负债分组 */
  debtGroups: AssetStatsGroup[]
}

/** 新增盘点。账本编号不在请求体里，由资产编号反查 */
export interface AddAssetRecordInput {
  /** 资产编号 */
  assetId?: string
  /** 盘点金额，单位元 */
  amount?: number | string
  /** 盘点时间，毫秒时间戳。校验前可以不填 */
  date?: number | null
}

/** 盘点列表。查询串读资产编号、起止日期和分页 */
export interface AssetRecordsInput {
  /** 资产编号 */
  assetId?: string
  /** 开始日期，查询串里的日期文本 */
  startDate?: string
  /** 结束日期，查询串里的日期文本 */
  endDate?: string
  /** 页码。不传则返回全部 */
  page?: string | null
  /** 每页条数 */
  pageSize?: string | null
}

/** 编辑盘点。账本编号不在请求体里，由盘点编号反查 */
export interface EditAssetRecordInput {
  /** 盘点编号 */
  id?: string
  /** 资产编号 */
  assetId?: string
  /** 盘点金额，单位元 */
  amount?: number | string
  /** 盘点时间，毫秒时间戳。校验前可以不填 */
  date?: number | null
}

/** 删除盘点。查询串只读盘点编号 */
export interface DeleteAssetRecordInput {
  /** 盘点编号 */
  id?: string
}

/** 一条盘点放进响应 data 的列 */
export interface AssetRecordResult {
  /** 盘点编号 */
  id?: string
  /** 所属资产 */
  assetId?: string
  /** 盘点金额，单位元 */
  amount?: number
  /** 盘点时间，毫秒时间戳 */
  date?: number
  /** 是否已删除留档 */
  isDel?: boolean
}

/** 分页后的盘点。不传页码时接口直接返回数组 */
export interface AssetRecordPageResult {
  /** 当前页 */
  list: AssetRecordResult[]
  /** 总条数 */
  total: number
  /** 页码 */
  page: number
  /** 每页条数 */
  pageSize: number
}

/** 盘点列表：全量数组，或带页码的一页 */
export type AssetRecordsResult = AssetRecordResult[] | AssetRecordPageResult

/** 资产总览。查询串读账本、成员和截至日 */
export interface AssetOverviewInput {
  /** 账本编号 */
  billId?: string
  /** 资产成员。不传表示不限 */
  memberId?: string
  /** 截至日，YYYY-MM-DD。不传用默认截至日 */
  asOf?: string
}

/** 总览里一类资产的当前值、对比值和差额 */
export interface CategoryChangeResult {
  /** 资产类型 */
  type: string
  /** 类型名称 */
  typeName: string
  /** 截至日金额，单位元 */
  current: number
  /** 对比日金额，单位元 */
  prev: number
  /** 差额，单位元 */
  change: number
}

/** 总览放进响应 data 的内容 */
export interface AssetOverviewResult {
  /** 净资产，单位元 */
  netAmount: number
  /** 资产合计，单位元 */
  assetAmount: number
  /** 负债合计，单位元 */
  debtAmount: number
  /** 本次对比用的参考日，YYYY-MM-DD */
  referenceDate: string
  /** 资产相对参考日的差额，单位元 */
  totalChange: number
  /** 负债相对参考日的差额，单位元 */
  debtChange: number
  /** 分类变动 */
  categoryChanges: CategoryChangeResult[]
  /** 默认截至日，YYYY-MM-DD */
  defaultAsOf: string
  /** 最早有盘点的月份，YYYY-MM */
  earliestRecordMonth: string
  /** 港币对人民币的汇率 */
  hkdRate: number
  /** 美元对人民币的汇率 */
  usdRate: number
  /** 是否已保存过汇率 */
  ratesSaved: boolean
}

/** 桑基图。查询串只读账本和成员 */
export interface SankeyInput {
  /** 账本编号 */
  billId?: string
  /** 资产成员。不传表示不限 */
  memberId?: string
}

/** 桑基图节点。负债节点另带成员、币种和原币金额 */
export interface SankeyNodeResult {
  /** 节点编号 */
  id: string
  /** 节点名称 */
  name: string
  /** 节点种类 */
  kind: string
  /** 负债所属成员 */
  memberName?: string
  /** 原币种 */
  currency?: string
  /** 原币金额 */
  rawAmount?: number
}

/** 桑基图连线 */
export interface SankeyLinkResult {
  /** 起点节点 */
  source: string
  /** 终点节点 */
  target: string
  /** 流量，单位元 */
  value: number
}

/** 桑基图放进响应 data 的内容 */
export interface SankeyResult {
  /** 节点 */
  nodes: SankeyNodeResult[]
  /** 连线 */
  links: SankeyLinkResult[]
}

/** 四笔钱。查询串只读账本和成员 */
export interface FourMoneyInput {
  /** 账本编号 */
  billId?: string
  /** 资产成员。不传表示不限 */
  memberId?: string
}

/** 四笔钱里的一条资产 */
export interface FourMoneyAssetResult {
  /** 资产编号 */
  id?: string
  /** 资产名称 */
  name?: string
  /** 资产类型 */
  type?: string | number
  /** 四笔钱分类 */
  fourMoneyType?: string
  /** 渠道或机构 */
  channel: string
  /** 周转周期 */
  turnaroundCycle: string
  /** 折成人民币后的金额，单位元 */
  latestAmount: number
  /** 原币金额 */
  rawAmount: number
  /** 原币种 */
  currency: string
  /** 是否计入负债 */
  isDebt: boolean
  /** 所属资产成员 */
  memberId?: string
  /** 成员名称 */
  member: { name: string }
  /** 保险类别。非保险资产为空字符串 */
  insuranceCategory: string
  /** 年缴保费，单位元 */
  annualPremium: number | null
}

/** 四笔钱的一档。保险档另有保费合计和险种计数 */
export interface FourMoneyBucketResult {
  /** 档位名称 */
  name: string
  /** 档内合计，单位元 */
  amount: number
  /** 资产条数 */
  count: number
  /** 档内资产 */
  assets: FourMoneyAssetResult[]
  /** 年缴保费合计，单位元。只有保险档有 */
  totalPremium?: number
  /** 险种计数。键是险种 */
  categories?: Record<string, number>
}

/** 四笔钱放进响应 data 的四档 */
export interface FourMoneySummaryResult {
  /** 生活备用 */
  living: FourMoneyBucketResult
  /** 稳健理财 */
  steady: FourMoneyBucketResult
  /** 长期投资 */
  longterm: FourMoneyBucketResult
  /** 保险 */
  insurance: FourMoneyBucketResult
}

/** 月报。年份来自查询串，缺省时路由改用当前年，因此数字和文本都接受 */
export interface MonthlyReportInput {
  /** 账本编号 */
  billId?: string
  /** 年份 */
  year?: string | number
  /** 资产成员。不传表示不限 */
  memberId?: string
}

/** 月报里的一个类别 */
export interface MonthSeriesResult {
  /** 最近一个有值月份的金额，单位元 */
  current: number | null
  /** 相对去年同月的差额，单位元 */
  yearChange: number | null
  /** 该类别最近盘点日，YYYY-MM-DD */
  lastUpdate: string
  /** 一月到十二月的金额，没有盘点的月份为空 */
  monthlyData: (number | null)[]
}

/** 月报放进响应 data 的七个类别 */
export interface MonthlyReportResult {
  /** 流动资金 */
  流动资金: MonthSeriesResult
  /** 投资理财 */
  投资理财: MonthSeriesResult
  /** 固定资产 */
  固定资产: MonthSeriesResult
  /** 应收款 */
  应收款: MonthSeriesResult
  /** 总资产 */
  总资产: MonthSeriesResult
  /** 总负债 */
  总负债: MonthSeriesResult
  /** 总净资产 */
  总净资产: MonthSeriesResult
}

/** 趋势。查询串读账本、起止月、粒度和指标、成员 */
export interface AssetTrendInput {
  /** 账本编号 */
  billId?: string
  /** 开始月份，YYYY-MM */
  startMonth?: string | null
  /** 结束月份，YYYY-MM */
  endMonth?: string | null
  /** 粒度：month 或 year */
  grain?: string | null
  /** 指标：all 或 net */
  metric?: string | null
  /** 资产成员。不传表示不限 */
  memberId?: string | null
}

/** 趋势的一条序列 */
export interface AssetTrendSeriesResult {
  /** 序列键 */
  key: string
  /** 序列名称 */
  name: string
  /** 与 labels 对齐的金额，没有值的点为空 */
  values: (number | null)[]
}

/** 趋势图例：窗口内首个和末个有值的点 */
export interface AssetTrendLegendResult {
  /** 序列键 */
  key: string
  /** 窗口内第一个有值的点 */
  first: number | null
  /** 窗口内最后一个有值的点 */
  last: number | null
  /** 末值减首值 */
  delta: number | null
}

/** 趋势放进响应 data 的内容 */
export interface AssetTrendResult {
  /** 账本编号 */
  billId: string
  /** 开始月份，YYYY-MM */
  startMonth: string
  /** 结束月份，YYYY-MM */
  endMonth: string
  /** 粒度 */
  grain: 'month' | 'year'
  /** 指标 */
  metric: 'all' | 'net'
  /** 资产成员。不限时为空 */
  memberId: string | null
  /** 点数是否被截断 */
  capped: boolean
  /** 横轴标签 */
  labels: string[]
  /** 序列 */
  series: AssetTrendSeriesResult[]
  /** 图例 */
  legend: AssetTrendLegendResult[]
}

/** 读取汇率。查询串只读账本编号 */
export interface ExchangeRateInput {
  /** 账本编号 */
  billId?: string
}

/** 保存汇率。两个汇率仍接受数字或文本 */
export interface SaveExchangeRateInput {
  /** 账本编号 */
  billId?: string
  /** 港币对人民币的汇率 */
  hkdRate?: number | string
  /** 美元对人民币的汇率 */
  usdRate?: number | string
}

/** 汇率放进响应 data 的内容。尚未保存时 saved 为 false */
export interface ExchangeRateResult {
  /** 港币对人民币的汇率 */
  hkdRate: number
  /** 美元对人民币的汇率 */
  usdRate: number
  /** 是否已保存过汇率 */
  saved: boolean
}

/** 对账时调用方临时改的一条数量规则。不写回概览配置 */
export interface LedgerQuantityInput {
  /** 规则编号 */
  ruleId?: string
  /** 临时数量 */
  quantity?: number | string | null
  /** 数量归属的成员 */
  belongUserId?: string | null
}

/** 年度对账。请求体读账本、年份、成员和可选的数量 */
export interface LedgerInput {
  /** 账本编号 */
  billId?: string
  /** 年份 */
  year?: number | string
  /** 成员。不传表示全部 */
  memberId?: string
  /** 本次临时使用的数量 */
  quantityInputs?: LedgerQuantityInput[]
}

/** 对账里返回的一条数量规则 */
export interface LedgerQuantityRuleResult {
  /** 规则编号 */
  id?: string
  /** 规则名称 */
  name?: string
  /** 数量单位 */
  unitName: string
  /** 单价，单位元 */
  unitPrice: number
  /** 当年数量 */
  quantity: number
  /** 数量归属的成员。未指定时为空字符串 */
  belongUserId: string
  /** 归属成员名称 */
  belongUserName: string
}

/** 对账放进响应 data 的内容 */
export interface LedgerResult {
  /** 对账年份 */
  year: number
  /** 可选年份 */
  years: number[]
  /** 年末月份，YYYY-MM */
  endMonth: string
  /** 年初月份，YYYY-MM */
  openingMonth: string
  /** 年初资产，单位元。没有盘点时为空 */
  openingAsset: number | null
  /** 年末资产，单位元。没有盘点时为空 */
  closingAsset: number | null
  /** 收入，单位元 */
  income: number
  /** 支出，单位元 */
  expense: number
  /** 结余，单位元 */
  surplus: number
  /** 只归该成员的支出，单位元 */
  exclusive: number
  /** 多人共同支出里分到的一份，单位元 */
  sharedShare: number
  /** 公共支出里分到的一份，单位元 */
  publicShare: number
  /** 有效收入 */
  effectiveIncome: { userId: string; name: string; effectiveIncome: number }[]
  /** 收支与资产变动是否对不上 */
  unmatched: boolean
  /** 对账说明 */
  message: string
  /** 资产变动，单位元 */
  assetChange: number | null
  /** 净值变动，单位元 */
  netChange: number | null
  /** 结余与资产变动的差，单位元 */
  diff: number | null
  /** 是否对齐。缺少盘点时为空 */
  equal: boolean | null
  /** 数量规则 */
  quantityRules: LedgerQuantityRuleResult[]
}

/**
 * 读取养老计划。
 * 查询串读账本、成员、收支年数和是否跳过无收入月。年数和跳过标记缺省由服务按原规则处理。
 */
export interface RetirePlanInput {
  /** 账本编号 */
  billId?: string
  /** 资产成员。不传表示全部 */
  memberId?: string
  /** 收入取样年数，查询串文本 */
  incomeYears?: string
  /** 支出取样年数，查询串文本 */
  expenseYears?: string
  /** 是否跳过没有收入的月份。查询串文本 */
  skipIdle?: string | null
}

/** 保存养老计划。目标月份可以空 */
export interface SaveRetirePlanInput {
  /** 账本编号 */
  billId?: string
  /** 资产成员。空表示全部 */
  memberId?: string
  /** 目标金额，单位元 */
  amount?: number | string
  /** 开始月份，YYYY-MM */
  startMonth?: string
  /** 目标月份，YYYY-MM。未填时为空 */
  targetMonth?: string | null
}

/** 养老计划放进响应 data 的内容。读取和保存都是这一形状 */
export interface RetirePlanResult {
  /** 已保存的计划。还没有计划时为空 */
  plan: { amount: number; startMonth: string; targetMonth: string | null } | null
  /** 推算的月收入，单位元 */
  monthlyIncome: number
  /** 推算的月支出，单位元 */
  monthlyExpense: number
  /** 被跳过的无收入月 */
  idleMonths: { name: string; month: string }[]
  /** 是否跳过无收入月 */
  skipIdle: boolean
  /** 收支取样是否对不上 */
  unmatched: boolean
  /** 说明 */
  message: string
  /** 当前净值，单位元 */
  netWorth: number
  /** 按月的净值。没有值的月份为空 */
  series: { month: string; value: number | null }[]
}

/** 月末汇总要读的资产字段。只换参数类型，不改变汇总算法 */
export interface MonthEndAsset {
  /** 资产编号 */
  id?: string
  /** 资产类型 */
  type?: string | number
  /** 币种 */
  currency?: string
  /** 是否计入负债 */
  isDebt?: boolean
}

/** 月末汇总要读的盘点字段 */
export interface MonthEndSnap {
  /** 所属资产 */
  assetId?: string
  /** 盘点金额，单位元 */
  amount?: number | string
  /** 盘点时间，毫秒时间戳 */
  date?: number | null
}
