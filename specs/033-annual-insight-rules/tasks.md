---

description: "年度回顾规则洞察扩充与变化高亮任务列表"
---

# 任务列表：年度回顾规则洞察扩充与变化高亮

**输入**: `/specs/033-annual-insight-rules/` 下的设计文档

**前置条件**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**测试**: 规格未要求自动化测试，仓库也无测试门禁，`server/` 下没有现成的测试文件。本列表不含测试任务。验收按 [quickstart.md](./quickstart.md) 手工完成，最后阶段统一执行。`pnpm typecheck`（`server/`）与 `pnpm build`（`frontend/`，含 `vue-tsc`）作为类型门禁。

**组织方式**: 按用户故事分组。故事 1 到 3 只改后端洞察，功能上互不依赖（同改 `insights.ts`，按编号顺序编辑），页面不改也能在现有洞察列表里看到文字。故事 4 改年报分类字段与分类表，故事 5 的「分类金额同比」依赖故事 4 的字段。故事 6 改页面着色与洞察渲染，可在洞察和分类字段就绪后独立验收。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无依赖）
- **[Story]**: 所属用户故事
- 描述中含确切文件路径。路径均相对仓库根。

## 路径约定

- 后端：`server/modules/overview/`、`server/utils/`
- 电脑端：`frontend/src/views/annual-report/`
- 手册：`docs/用户手册.md`
- 不改 `server/modules/ai/`、`server/modules/budget/`、`mobile-h5/`、`miniapp/`、`website/`，不恢复旧 `mobile/`

---

## 阶段 1：准备（共享基础设施）

**目的**: 先把两个与具体规则无关的小工具备好

- [X] T001 在 `server/utils/timezone.ts` 新增并导出 `ReportClock` 类型 `{ year: number; dayOfYear: number; daysInYear: number }` 与 `clockInTimeZone(timeZone: string, now: Date = new Date()): ReportClock`。用 `Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now)` 取该时区当天的年月日，再用 `Date.UTC` 算 `dayOfYear`（1 月 1 日为 1，含今天），`daysInYear` 按闰年算 365 或 366。不改现有 `resolveTimeZone` 与 `currentYearInTimeZone`。1 月 30 日必须返回 `dayOfYear` 为 30
- [X] T002 [P] 新建 `frontend/src/views/annual-report/change-style.ts`，导出三个纯函数，函数上方写中文注释。`changeTone(delta, side)`：`delta` 为 `null`、`undefined` 或 0 返回空字符串；`side` 为 `'expense'` 时，大于 0 返回 `'tone-expense'`，小于 0 返回 `'tone-income'`；`side` 为 `'income'` 时，大于 0 返回 `'tone-income'`，小于 0 返回 `'tone-expense'`。`signedPercent(value)`：先判断是否为 0，为 0 返回 `0.00%`，否则返回 `+23.11%`、`-5.20%` 这样带正负号、保留两位小数、带百分号的文字，不得产生 `-0.00%`。`categoryYoyText(item)`：入参为分类的 `yoy`（`{ delta, ratio }`），`delta` 为空返回「上年不可比」；`ratio` 存在返回 `signedPercent(ratio * 100)`；只有 `delta` 时返回带正负号的两位小数金额差（如 `+120.00`，0 不带符号）。同时导出 `segmentTone(segment)`：片段没有 `trend` 或 `side` 返回空字符串，否则等价于 `changeTone(trend === 'up' ? 1 : -1, side)`

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 类型对齐，洞察的组装函数、新输入和七个按顺序排好的占位规则

**⚠️ 关键**: 本阶段完成前，不得开始用户故事实现

- [X] T003 在 `server/modules/overview/types.ts` 改类型，字段与 [data-model.md](./data-model.md) 一致：`AnnualInsightCode` 在原有四个之外新增 `'scissors_gap'`、`'surplus_rate_drop'`、`'category_yoy'`、`'budget_fast'`、`'budget_slack'`、`'large_expense'`、`'same_month_yoy'`。新增并导出 `AnnualInsightSegment { text: string; trend?: 'up' | 'down'; side?: 'expense' | 'income' }`，`trend` 与 `side` 同时出现或同时缺省。`AnnualInsight` 增加必填 `segments: AnnualInsightSegment[]`，注释写明「所有片段 `text` 顺序拼接后恒等于 `text`，至少一个片段」。`AnnualCategory` 增加 `yoy: AnnualYoyItem`（该分类金额同比）与 `previousMoney: number | null`（上一年没有任何未删除记账为 `null`，上一年没有该分类为 0）。不改旧字段含义，不删字段
- [X] T004 [P] 在 `frontend/src/views/annual-report/type.d.ts` 对齐 T003：`AnnualInsight.code` 增加七个新编码；增加 `InsightSegment`；`AnnualInsight` 增加 `segments?: InsightSegment[]`（前端对旧响应容错，缺省时回退到 `text`）；`AnnualCategory` 增加 `yoy: YoyItem` 与 `previousMoney: number | null`
- [X] T005 改 `server/modules/overview/insights.ts`：常量与辅助函数，不改任何规则的触发条件（依赖 T003）：
  - 把规格阈值写成命名常量并配中文注释，不得由页面或请求传入：`SCISSORS_GAP_POINTS = 10`、`SURPLUS_RATE_DROP_POINTS = 10`、`CATEGORY_YOY_RATIO_THRESHOLD = 0.1`、`CATEGORY_YOY_MIN_MONEY = 2000`、`BUDGET_FAST_MULTIPLE = 1.2`、`BUDGET_FAST_MIN_DAYS = 30`、`BUDGET_SLACK_RATIO = 0.5`、`LARGE_EXPENSE_SHARE_PERCENT = 10`、`LARGE_EXPENSE_MIN_COUNT = 10`、`LARGE_EXPENSE_LIMIT = 3`、`SAME_MONTH_RATIO_THRESHOLD = 0.5`、`SAME_MONTH_MIN_GAP_PERCENT = 3`。此任务内 `SHARE_SHIFT_THRESHOLD` 仍为 5，由 T016 调整。
  - 新增片段组装函数 `composeInsight(code, parts, evidence)`，`parts` 为 `{ text, trend?, side? }[]`，返回的 `AnnualInsight` 的 `text` 必须由 `parts` 顺序拼接得到，不得另写一份。
  - 新增比较辅助函数并写中文注释：`roundRatio`（四位小数）、`roundPoints`（两位小数）、`centsAtLeastPercent(money, base, percent)`（用以分为单位的整数判断 `money` 是否达到 `base` 的 `percent`%，不用浮点除法）。
  - 新增名称清理函数 `safeLabel(name)`：去掉换行和 `<`、`>`、反引号，截断到 30 个字，为空返回「未分类」，规则与 `server/modules/ai/narrative-service.ts` 的 `safeName` 一致。只用于新规则，不改原有四条的名称写法。
- [X] T005b 改 `server/modules/overview/insights.ts`：原有四条拆片段（依赖 T005，同文件顺序执行）：
  - 把原有四条改为用 `composeInsight` 组装，**文案逐字不变**：消费同比的「增加或减少 X 元（P%）」为一个 `side: 'expense'` 片段，方向取 `delta` 正负；结构漂移的「变化 Z 个百分点」为一个 `side: 'expense'` 片段，方向取 `shareDelta` 正负；预算偏紧、异常月只有一个纯文字片段。证据字段不变。
- [X] T005c 改 `server/modules/overview/insights.ts`：新输入与七个占位规则（依赖 T001、T005b，同文件顺序执行）：
  - `InsightInput` 增加三个只读输入：`previous: InsightPrevious`（`hasRecords`、`totalIncome`、`totalConsumption`、`months: AnnualMonth[]`）、`clock: ReportClock`、`currentHasRecords: boolean`。导出 `InsightPrevious`。`ExpenseSample` 新增的 `costTypeId` 由 T006 提供。
  - `buildInsights` 的返回顺序为原有四条，其后依次调用七个占位函数：`scissorsGapInsights`、`surplusRateDropInsights`、`categoryYoyInsights`、`budgetFastInsights`、`budgetSlackInsights`、`largeExpenseInsights`、`sameMonthYoyInsights`，每个现在返回 `[]`，由各故事任务填充。这七个新规则合起来受 `currentHasRecords` 控制：为 `false`（所选年没有任何未删除记账）时整体不出现，原有四条不受影响。
- [X] T006 改 `server/modules/overview/annual-report.ts`（依赖 T001、T003、T005c）：`ExpenseSample` 增加 `costTypeId: string`，`buildYearFacts` 在推入 `expenseRows` 时一并写入；`getAnnualReport` 调用 `buildInsights` 时传入 `previous`（用已经算出的 `previous` 汇总，含 `hasRecords`、`totalIncome`、`totalConsumption`、`months`）、`clock`（`clockInTimeZone(timezone)`）和 `currentHasRecords`（`currentRows.length > 0`）。年报的其他字段、同比、成员负担的计算保持不变

**检查点**: `pnpm typecheck`（`server/`）与 `pnpm build`（`frontend/`）通过；同一账本的年报在原有四条洞察上输出与改动前一致（文案、证据、顺序，结构漂移仍是 5 个百分点），新规则还没有输出

---

## 阶段 3：用户故事 1 - 看出收入与结余在变差（优先级：P1）🎯 MVP

**目标**: 洞察里出现「收支剪刀差」和「结余率明显变差」

**独立测试**: 准备两年账本，分别构造消费涨幅比收入涨幅高出 10 个百分点和 9.99 个百分点，结余率下降 10 个百分点、9 个百分点，结余由正转负，以及上年没有记账、上年总收入为 0 的情形。对照 quickstart「洞察边界」前两行

- [X] T007 [US1] 在 `server/modules/overview/insights.ts` 实现 `scissorsGapInsights(report)`，编码 `scissors_gap`：取 `report.yoy.totalConsumption.ratio` 与 `report.yoy.totalIncome.ratio`，任一为 `null` 返回 `[]`。`gapPoints = roundPoints((消费比率 - 收入比率) * 100)`，大于等于 `SCISSORS_GAP_POINTS` 才出现，至多一条。文案：`{year} 年总消费比上年{增加/减少} {X 元}（{P}%），总收入比上年{增加/减少} {Y 元}（{Q}%），消费变化比收入变化高 {G} 个百分点。` 两个变化数字各是一个片段：总消费片段 `side: 'expense'`，总收入片段 `side: 'income'`，`trend` 取各自差额的正负；某个差额为 0 时该处写「与上年持平」，不着色。证据字段：`year`、`consumptionDelta`、`consumptionRatio`、`incomeDelta`、`incomeRatio`、`gapPoints`。文案里的每个金额都必须同时出现在证据里，证据金额字段不得命名为 `year` 或 `month`（依赖 T005c）
- [X] T008 [US1] 在 `server/modules/overview/insights.ts` 实现 `surplusRateDropInsights(report, previous)`，编码 `surplus_rate_drop`，至多一条。上一年没有记账（`previous.hasRecords` 为假）返回 `[]`。上年粗算结余 `previousSurplus = fixMoney(previous.totalIncome - previous.totalConsumption)`。条件（b）：`previousSurplus >= 0` 且 `report.surplus < 0`。条件（a）：两年总收入都大于 0，结余率 `rate = roundPoints(report.surplus / report.totalIncome * 100)`，上年 `previousRate` 同法，`roundPoints(previousRate - rate) >= SURPLUS_RATE_DROP_POINTS`。两个条件同时满足时只出一条，按（b）写（该约定已写入 [data-model.md](./data-model.md) 触发条件）。（a）文案：`{year} 年粗算结余率由上年的 {A}% 降到 {B}%，下降 {D} 个百分点。粗算结余是总收入减总消费，不是家庭资产的变化。` 其中「下降 D 个百分点」为 `side: 'income'`、`trend: 'down'` 片段。（b）文案：`{year} 年粗算结余 {S 元}，比上年的 {T 元}减少 {U 元}，由结余转为入不敷出。粗算结余是总收入减总消费，不是家庭资产的变化。` 其中「减少 U 元」为 `side: 'income'`、`trend: 'down'` 片段。证据字段：`year`、`surplus`、`previousSurplus`、`delta`、`totalIncome`、`previousTotalIncome`，仅（a）另含 `rate`、`previousRate`、`dropPoints`，（b）不含这三个比率字段，不得写入 `NaN` 或 `Infinity`。必须写明粗算结余不是家庭资产的变化（依赖 T007，同文件顺序执行）

**检查点**: 故事 1 的两条洞察在页面现有洞察列表里以纯文字出现，条件与 quickstart 一致

---

## 阶段 4：用户故事 2 - 看出预算定得是否合理（优先级：P1）

**目标**: 洞察里出现「预算花得比时间快」和「预算远高于实际」

**独立测试**: 准备当年和已结束年份的预算与支出，构造花费是预期 1.21 倍与恰好 1.2 倍、已过 30 天与 29 天、已结束年份花费不到一半与恰好一半，以及同一分类同时「预算偏紧」和没有预算的情形。对照 quickstart「洞察边界」预算两行

- [X] T009 [US2] 在 `server/modules/overview/insights.ts` 实现 `budgetFastInsights(report, details, clock)`，编码 `budget_fast`：只在 `clock.year === report.year` 且 `clock.dayOfYear >= BUDGET_FAST_MIN_DAYS` 时判断；对每个 `Number(budget) > 0` 的分类，`progress = clock.dayOfYear / clock.daysInYear`，`expected = budget * progress`，`multiple = roundRatio(cost / expected)`，严格大于 `BUDGET_FAST_MULTIPLE` 才出现。若该分类已满足现有「预算偏紧」（`cost / budget > BUDGET_TIGHT_THRESHOLD`），跳过，不得再出这一条。按预算明细原顺序，每个分类一条。预算与已花费直接取预算明细的 `budget` 与 `cost`，不另算分类花费。文案：`「{名称}」预算 {B 元}，已花费 {C 元}；全年已过去 {P}%，预期花费 {E 元}，已花费是预期的 {K} 倍。` 名称用 `safeLabel`，类型编号 `1015`（用 `server/modules/overview/invest.ts` 的 `isInvestCost`）的名称后写「（投资，不计入日常消费）」，不着色，只有一个纯文字片段。证据字段：`costTypeId`、`budget`、`cost`、`expected`、`multiple`、`progress`（百分数，两位小数）、`elapsedDays`、`daysInYear`。结论只陈述事实，不得建议修改预算。不改原有「预算偏紧」（依赖 T005c、T008，同文件顺序执行）
- [X] T010 [US2] 在 `server/modules/overview/insights.ts` 实现 `budgetSlackInsights(report, details, clock)`，编码 `budget_slack`：只在 `report.year < clock.year` 时判断；对每个 `Number(budget) > 0` 的分类，`ratio = roundRatio(cost / budget)`，严格小于 `BUDGET_SLACK_RATIO` 才出现，恰好 0.5 不出现。按预算明细原顺序，每个分类一条。没有预算行或没有大于 0 的预算时返回 `[]`，不得写成「执行良好」。文案：`「{名称}」{year} 年预算 {B 元}，只花了 {C 元}，是预算的 {R}%。` 名称用 `safeLabel`，类型编号 `1015` 的名称后写「（投资，不计入日常消费）」，不着色。证据字段：`costTypeId`、`budget`、`cost`、`ratio`。结论只陈述事实，不得建议下调预算（依赖 T009）

**检查点**: 故事 2 的两条洞察按所选年是今年还是已结束年份分别出现，数字与预算页一致，没有预算时为空

---

## 阶段 5：用户故事 3 - 看出单笔过大和同月变化（优先级：P2）

**目标**: 洞察里出现「单笔过大」和「同比同月」

**独立测试**: 构造占全年总消费 10% 与 9.99% 的单笔、流水 9 笔与 10 笔、投资 1015 的大额，以及某月相对去年同月变化 50%、49%、金额差不足 3% 的情形。对照 quickstart「洞察边界」后两行

- [X] T011 [US3] 在 `server/modules/overview/insights.ts` 实现 `largeExpenseInsights(report, expenseRows)`，编码 `large_expense`：先排除类型编号为 `1015` 的流水（用 `server/modules/overview/invest.ts` 的 `isInvestCost`），剩余计入总消费的流水不少于 `LARGE_EXPENSE_MIN_COUNT`（10）笔，且 `report.totalConsumption > 0`。某笔 `centsAtLeastPercent(money, report.totalConsumption, LARGE_EXPENSE_SHARE_PERCENT)` 为真才出现。按金额从大到小、金额相同时日期晚的在前，最多 `LARGE_EXPENSE_LIMIT`（3）条，每笔一条。`share = fixMoney(money / totalConsumption * 100)`。文案：`{YYYY-MM-DD}「{类型名称}」一笔 {M 元}，占 {year} 年总消费的 {S}%。` 类型名称用 `safeLabel`，不着色。证据字段：`date`（`YYYY-MM-DD` 文本）、`typeName`、`money`、`share`、`totalConsumption`，不含备注原文（依赖 T006、T005c，同文件顺序执行）
- [X] T012 [US3] 在 `server/modules/overview/insights.ts` 实现 `sameMonthYoyInsights(report, previous)`，编码 `same_month_yoy`：`previous.hasRecords` 为假，或 `report.totalConsumption` 不大于 0 时返回 `[]`。对 1 月到 12 月，取 `previous.months[m - 1].totalConsumption` 为 `prev`，必须大于 0。`delta = fixMoney(cur - prev)`，`ratio = roundRatio(delta / prev)`，`Math.abs(ratio) >= SAME_MONTH_RATIO_THRESHOLD`，并且 `centsAtLeastPercent(Math.abs(delta), report.totalConsumption, SAME_MONTH_MIN_GAP_PERCENT)` 为真才出现；上升和下降都适用，月份升序，每月一条。所选年总消费为 0（例如只有收入）时整条规则不出现，不会产生一串「减少 100%」。文案：`{m} 月总消费 {C 元}，比上年同月的 {P 元}{增加/减少} {D 元}（{R}%）。` 变化数字「增加或减少 D 元（R%）」为 `side: 'expense'` 片段，`trend` 取 `delta` 正负。证据字段：`monthNumber`（不得命名为 `month`，因为年度文字的金额核对会跳过该键）、`totalConsumption`、`previousTotalConsumption`、`delta`、`ratio`（依赖 T011，同文件顺序执行）

**检查点**: 故事 3 的两条洞察出现，投资大额不触发单笔过大，上年同月为 0 的月份不出现

---

## 阶段 6：用户故事 4 - 支出分类表看到金额同比，并统一占比变化的写法（优先级：P1）

**目标**: 支出分类表有「同比」列，原「较上年占比」改为「占比变化」且用百分号

**独立测试**: 用有两年数据的账本打开分类表，核对同比的计算、上年为 0、只在上年出现、上年不可比、占比变化的写法与表头。对照 quickstart「分类表」

- [X] T013 [US4] 在 `server/modules/overview/annual-report.ts` 的 `buildCategories` 里给每个分类补 `yoy` 与 `previousMoney`：`before` 为上一年同编号分类，`yoy = buildYoyItem(money, before?.money ?? 0, previous.hasRecords)`（复用顶部总量同比的同一个函数，规则见 [data-model.md](./data-model.md)「分类（追加字段）」：上一年没有任何未删除记账时 `delta` 与 `ratio` 都为空；上年该分类为 0 时只有 `delta`；上年该分类大于 0 时两者都有，只在上年出现的分类 `ratio` 为 -1）。`previousMoney = previous.hasRecords ? (before?.money ?? 0) : null`。原有 `share`、`shareDelta`、`invest`、排序保持不变（依赖 T003）
- [X] T014 [P] [US4] 改 `frontend/src/views/annual-report/AnnualReport.vue` 的支出分类表（依赖 T002、T004）：列顺序改为分类、金额、同比、占比、占比变化。新增「同比」列，单元格用 `categoryYoyText(row.yoy)`。原「较上年占比」列表头改为「占比变化」，单元格改用 `signedPercent(row.shareDelta)`，`shareDelta` 为空写「上年不可比」。删除原来写「个百分点」的 `shareDeltaText`。页面上不得再出现「较上年占比」和「个百分点」（洞察结论里的「个百分点」不在此列）。本任务只改文字，颜色由 T017 处理

**检查点**: 分类表五列正确，同比与占比变化的各种取值显示符合规格，只有一年记账的账本两列都写「上年不可比」

---

## 阶段 7：用户故事 5 - 分类金额和结构变化达到 10% 时预警（优先级：P2）

**目标**: 洞察里出现「分类金额同比」，且「结构漂移」触发线改为 10 个百分点

**独立测试**: 构造某分类同比 +10.00%、+9.99%、-10.00%、上年为 0、只在上年出现、两年金额都不足 2000 元、恰好 2000 元的情形，以及占比差 9.99、10.00 个百分点、5 到 10 之间的情形。对照 quickstart「洞察边界」分类金额同比与结构漂移两行

- [X] T015 [US5] 在 `server/modules/overview/insights.ts` 实现 `categoryYoyInsights(report)`，编码 `category_yoy`：遍历 `report.categories`，`yoy.ratio` 不为 `null` 且 `Math.abs(yoy.ratio) >= CATEGORY_YOY_RATIO_THRESHOLD`，并且 `money` 与 `previousMoney` 里较大的一个达到或超过 `CATEGORY_YOY_MIN_MONEY`（2000 元）才出现，两年都不足时不出现。只在上年出现、今年为 0 且上年金额达到下限的分类 `ratio` 为 -1，同样出现。上年该分类为 0 或上一年没有记账时 `ratio` 为空，不出现。排序：变化绝对值大的在前，其次 `money` 大的，再其次 `costTypeId` 小的。名称用 `safeLabel`，类型编号 `1015` 的名称后写「（投资，不计入日常消费）」。文案：`「{名称}」{year} 年金额 {M 元}，比上年的 {N 元}{增加/减少} {D 元}（{R}%）。` 变化数字「增加或减少 D 元（R%）」为 `side: 'expense'` 片段（含类型 1015，按规格支出分类行都归支出侧），`trend` 取 `yoy.delta` 正负。证据字段：`costTypeId`、`money`、`previousMoney`、`delta`、`ratio`（依赖 T013、T012，同文件顺序执行）
- [X] T016 [US5] 在 `server/modules/overview/insights.ts` 把 `SHARE_SHIFT_THRESHOLD` 由 5 改为 10，并把常量注释改为「分类占比变化达到这个百分点（绝对值）时出现结构漂移」。结构漂移的判断仍用 `shareDelta` 的绝对值大于等于该常量，上一年整体不可比时不出现，文案、证据字段和排序不变。占比差在 5 到不足 10 个百分点之间的分类不再出现。同一分类同时满足分类金额同比和结构漂移时，两条都出现（依赖 T015）

**检查点**: 同一份账本里分类金额同比和结构漂移独立出现，类型 1015 的句子写明是投资，占比差不足 10 个百分点的分类不再出现结构漂移

---

## 阶段 8：用户故事 6 - 所有变化数字用颜色区分升降（优先级：P1）

**目标**: 卡片、分类表和洞察里的变化数字按指标分组着色

**独立测试**: 打开有两年数据的年度回顾，逐处核对卡片同比、分类表两列、洞察变化数字。支出侧增加红、减少绿，收入与结余侧增加绿、减少红，无变化与不可比为默认色。对照 quickstart「颜色」

- [X] T017 [US6] 改 `frontend/src/views/annual-report/AnnualReport.vue` 的卡片与分类表着色（依赖 T014，同文件顺序执行）：顶部四张卡片的 `.metric-yoy` 元素按指标加类名 `:class="changeTone(report.yoy.X.delta, side)"`：总支出、总消费用 `'expense'`，总投资、总收入用 `'income'`。分类表「同比」单元格用 `changeTone(row.yoy.delta, 'expense')`，「占比变化」单元格用 `changeTone(row.shareDelta, 'expense')`，用 `<span>` 包裹文字，分类表所有行（含类型 1015）都按支出侧。在样式里新增 `.tone-income { color: var(--ledger-income) }` 与 `.tone-expense { color: var(--ledger-expense) }`，**不写色值**，并确保选择器优先级高于 `.metric-card .metric-yoy` 的灰色（可写成 `.metric-card .metric-yoy.tone-income` 之类）。差额为空、为 0、「上年不可比」时不加类名。不得删掉正负号，不改成员负担「净额」现有的 `color-green`、`color-red` 规则，不改金额本身、占比本身的颜色
- [X] T018 [US6] 改 `frontend/src/views/annual-report/AnnualReport.vue` 的洞察渲染（依赖 T017，同文件顺序执行）：用 `item.segments` 逐段渲染，每段 `<span :class="segmentTone(segment)">{{ segment.text }}</span>`；`segments` 缺省时回退成一个纯文字片段 `item.text`。新增洞察不需要修改异常月的 `sample` 渲染。原有的增减文字和正负号保留，颜色不替代它们。洞察中的金额本身、占比本身、倍数、预算、月份不着色（这些片段服务端没有标 `trend`）
- [X] T019 [US6] 全页核对着色规则，不新增功能（依赖 T018）：在 `frontend/src/views/annual-report/` 内搜索确认没有写死的 `#` 色值参与升降着色；确认 `color-red`、`color-green` 仍只用于总量数字与成员净额；确认总支出、总消费增加为红，总投资、总收入增加为绿，分类表增加为红，洞察里 `side` 为 `expense` 的片段增加为红、`income` 的片段增加为绿；在浏览器开发者工具里改写 `--ledger-income` 与 `--ledger-expense`，页面颜色跟着变。发现不一致时在对应文件上就地修正

**检查点**: 页面所有变化数字的颜色符合 spec FR-012 与 SC-004，成员净额颜色不变

---

## 阶段 9：打磨与横切

**目的**: 手册、类型门禁和完整验收

- [X] T020 同步 `docs/用户手册.md` 第 7.4 节「年度回顾」（依赖前面各故事完成）：把规则洞察一节改为十一条。`结构漂移` 改为「某个分类占总支出的比例比上年变化达到 10 个百分点及以上」；增加「收支剪刀差」「结余率明显变差」「分类金额同比」「预算花得比时间快」「预算远高于实际」「单笔过大」「同比同月」，各写明触发条件、不出现的情形，预算类写明没有预算时不出现、投资分类会标明「投资，不计入日常消费」，两条涉及粗算结余的写明它不是家庭资产的变化；「同比同月」写明所选年没有消费时不出现；写明所选年没有记账时新增洞察都不出现。「已过去天数」含今天，写入「预算花得比时间快」的说明。支出分类的说明里加上「同比」列，并把「较上年占比」写成「占比变化」，说明它是两个占比相减的百分点数，用百分号显示。新增一小段说明颜色：总支出、总消费、分类的同比与占比变化，增加红色、减少绿色；总收入、总投资、粗算结余和结余率，增加绿色、减少红色。保持手册原有口吻
- [X] T021 在 `server/` 执行 `pnpm typecheck`，在 `frontend/` 执行 `pnpm build`（含 `vue-tsc`），修正由本切片引入的类型错误。不修无关的旧错误
- [X] T022 核对年度文字对新洞察的处理，不改 `server/modules/ai/narrative-service.ts` 与提示词（依赖前面各故事完成）：逐条对照新增洞察的 `text` 与 `evidence`，确认 `text` 里出现的每个金额都出现在 `evidence` 里；确认证据金额字段没有命名为 `year` 或 `month`；确认 `evidence` 的值都是数字、文本或 `samples` 数组。发现遗漏就地补进对应规则的证据
- [X] T023 更正 `specs/033-annual-insight-rules/checklists/requirements.md` 备注里过时的颜色描述：改为「总支出、总消费、分类同比与占比变化：增加为支出色、减少为收入色；总投资、总收入、粗算结余、结余率：增加为收入色、减少为支出色」，其余内容不变
- [X] T024 按 [quickstart.md](./quickstart.md) 在电脑网页走一遍：分类表、颜色、洞察边界、年度文字、其他端与权限、手册，逐项确认。确认原有消费同比、预算偏紧、异常月文案与改动前一致，结构漂移在占比差 5 到不足 10 个百分点时不再出现。H5、小程序、官网没有任何改动。切换年份时在浏览器开发者工具里看年度回顾接口耗时，确认页面在 2 秒内展示完整（SC-006）

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，T001、T002 可并行
- **基础能力（阶段 2）**: 依赖阶段 1，**阻塞**全部用户故事。T003 与 T004 可并行；T005 依赖 T003，T005b 依赖 T005，T005c 依赖 T001、T005b；T006 依赖 T001、T003、T005c
- **用户故事（阶段 3 起）**: 均依赖阶段 2
- **打磨（阶段 9）**: 依赖所需用户故事均已完成

### 用户故事依赖

故事 1、2、3、5 中后端洞察任务都改同一个文件 `insights.ts`，下面写的先后只是同文件的编辑顺序，不是功能依赖，各故事仍可独立验收。

- **故事 1（P1）**: 阶段 2 完成后开始，不依赖其他故事
- **故事 2（P1）**: 阶段 2 完成后开始，与故事 1 无功能依赖
- **故事 3（P2）**: 阶段 2 完成后开始，依赖 T006 提供的流水类型编号
- **故事 4（P1）**: 阶段 2 完成后开始。后端 T013 与前端 T014 互不依赖
- **故事 5（P2）**: `category_yoy` 依赖故事 4 的 T013，结构漂移阈值调整无其他依赖
- **故事 6（P1）**: 前端着色依赖故事 4 的分类表（T014）；洞察片段依赖阶段 2 的 T005b。洞察里的新规则不要求先完成

### 每个用户故事内部

- 先类型后聚合，先聚合后展示
- 同一文件上的任务按编号顺序执行：`insights.ts`（T005、T005b、T005c、T007 到 T012、T015、T016）、`annual-report.ts`（T006、T013）、`AnnualReport.vue`（T014、T017、T018、T019）、`types.ts`（T003）

### 并行机会

- T001 与 T002 可并行
- T003 与 T004 可并行
- 故事 4 内：T013（后端）与 T014（前端）可并行
- 后端洞察任务（T007 到 T012、T015、T016，都改 `insights.ts`）与前端任务（T014、T017、T018）可并行推进，只要不同时改同一文件
- T020、T023 可与代码任务并行，不与改同一文件的任务同时进行

---

## 并行示例：基础能力

```bash
# 后端类型与前端类型可同时进行：
任务: "在 server/modules/overview/types.ts 增加洞察编码、片段与分类字段（T003）"
任务: "在 frontend/src/views/annual-report/type.d.ts 对齐新增字段（T004）"
```

## 并行示例：用户故事 4

```bash
# 后端分类同比与前端分类表可同时进行：
任务: "在 server/modules/overview/annual-report.ts 给分类补 yoy 与 previousMoney（T013）"
任务: "在 frontend/src/views/annual-report/AnnualReport.vue 改分类表列与表头（T014）"
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1：准备
2. 完成阶段 2：基础能力（阻塞全部故事）
3. 完成阶段 3：用户故事 1
4. **停下来验收**：按 quickstart 的「洞察边界」前两行核对收支剪刀差与结余率明显变差，并确认原有四条洞察与改动前一致
5. 若就绪则演示

### 增量交付

1. 准备 + 基础能力 → 基础就绪
2. 加入故事 1 → 独立验收（收入与结余类洞察）
3. 加入故事 2 → 独立验收（预算类洞察）
4. 加入故事 4 → 独立验收（分类表同比与占比变化）
5. 加入故事 6 → 独立验收（升降颜色）
6. 加入故事 3、5 → 独立验收（明细类洞察、分类金额同比、结构漂移 10 个百分点）
7. 打磨：用户手册、类型门禁与完整快速验收

### 备注

- 故事 5 的 T016 是对 032 行为的唯一变更（结构漂移 5 变 10），规格已批准。其他三条原有洞察的文案和证据必须保持不变
- 分类表里类型 1015 的行按支出侧着色，总投资卡片按收入侧着色，这是规格选定的结果，不要「纠正」成一致
- 不新增表、不加缓存、不改接口路径和参数、不改年度文字的提示词，不增加用户可调阈值
- 新增或修改的函数、常量、类型都要写中文注释；函数写明参数、返回值和边界情况的中文文档注释，变量和函数名保持英文
- 每完成一个任务或逻辑组即提交，提交信息用中文
- 可在任一检查点停下独立验收

---

## 阶段 10：收敛（Convergence）

**目的**: 补齐实现与规格、计划之间剩余的差距。由 `/speckit-converge` 追加，按严重度排序

- [X] T025 修订 `specs/033-annual-insight-rules/spec.md` 的「假设」：洞察完整句子与悬停提示继续用「个百分点」，规则洞察的短标签（`share_shift` 的「占总支出的比例」）与分类表「占比变化」列一样用百分号显示，代码保持 `signedPercent(shareDelta)` 不变 per 规格「假设：洞察里占比变化的写法」 (contradicts，已按用户决定改规格而非改代码)
- [X] T026 修正 `docs/用户手册.md` 7.4 节第一段「可以改选 1900 到 2100 之间的任意年份」：年份选择器现在只能选到今年，之后的年份不可选，没有记账的过去年份仍可打开，各项显示为 0 per FR-015 与 SC-007（手册与页面一致） (contradicts)
- [X] T027 在 `specs/033-annual-insight-rules/spec.md` 的「假设」补记：电脑页面年份选择器最大只到今年（`frontend/src/views/annual-report/hooks/use-annual-report.ts` 的 `disabledYear`），接口仍接受 1900 至 2100 之间的年份，不改 032 的接口约定 per plan: 不改 `use-annual-report.ts` 取数流程（页面年份上限由用户在实现阶段追加，规格与计划均未记录） (unrequested)
- [X] T028 在 `specs/033-annual-insight-rules/spec.md` 的「假设」补记页面展示约定：支出分类表与成员负担表不显示垂直网格线；规则洞察区域字号统一 14px；规则洞察与成员负担的说明文字放在标题下方 per plan: 源码结构（`AnnualReport.vue` 的列出改动点未包含这些展示调整） (unrequested)
- [X] T029 在 `specs/033-annual-insight-rules/spec.md` 的 FR-008 与 FR-014 注明「改善／警示」标记规则同样适用于原有四条洞察中的消费同比与结构漂移，属于本规格批准的、对 032 的第二项行为变更（只改标记，不改条件、文案和证据）；`contracts/overview-annual-report.md` 的「行为变化」同步写明 per FR-008 与 FR-014 (partial)

**检查点**: T025 后分类占比的短标签与规格假设一致；T026 到 T029 完成后手册、规格、契约与页面实际行为一致
