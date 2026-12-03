# 数据模型：年度回顾规则洞察扩充与变化高亮

**功能分支**: `033-annual-insight-rules` | **日期**: 2026-12-03

本切片不新增表，也不修改记账、预算、概览规则或审计表结构。下面只写相对 [032 数据模型](../032-annual-review/data-model.md) 的变化，都是追加字段，不删字段，不改旧字段含义。金额单位为元，保留两位。

## 分类（追加字段）

| 字段 | 说明 |
|------|------|
| yoy | 该分类金额的同比，结构同总量同比的同比项：`delta` 为所选年金额减上年金额，`ratio` 为差额除以上年金额，保留四位小数 |
| previousMoney | 上一年该分类金额。上一年没有任何未删除记账时为空，上一年没有该分类时为 0 |

`yoy` 的取值规则：

- 上一年没有任何未删除记账：`delta` 与 `ratio` 都为空。
- 上一年有记账，但该分类上年为 0：只有 `delta`，`ratio` 为空。
- 上一年该分类大于 0：两者都有。只在上一年出现、所选年为 0 的分类，`ratio` 为 -1，页面写 `-100.00%`。

原有 `share`、`shareDelta`、`invest` 不变。

## 洞察（追加字段与新编码）

追加字段：

| 字段 | 说明 |
|------|------|
| segments | 有序片段，所有片段 `text` 顺序拼接后恒等于 `text`。至少一个片段 |

`level` 不再固定为 `warn`。`good` 表示改善，`warn` 表示警示。全部带 `trend` 的片段都朝有利方向（`expense` 且 `down`，或 `income` 且 `up`）时为 `good`；没有变化片段，或其中有不利方向时为 `warn`。

片段：

| 字段 | 说明 |
|------|------|
| text | 这一段文字 |
| trend | 可选。`up` 表示这段是上升的变化数字，`down` 表示下降。仅变化数字有 |
| side | 可选。`expense` 表示支出侧，`income` 表示收入与结余侧。与 `trend` 同时出现 |

编码新增七个，原有四个不变：

| 编码 | 规则 | 排序 |
|------|------|------|
| `scissors_gap` | 收支剪刀差 | 至多一条 |
| `surplus_rate_drop` | 结余率明显变差 | 至多一条 |
| `category_yoy` | 分类金额同比 | 变化绝对值大的在前，其次金额大的，再其次类型编号小的 |
| `budget_fast` | 预算花得比时间快 | 按预算明细原顺序 |
| `budget_slack` | 预算远高于实际 | 按预算明细原顺序 |
| `large_expense` | 单笔过大 | 金额大的在前，金额相同日期晚的在前，最多 3 条 |
| `same_month_yoy` | 同比同月 | 月份升序 |

整体展示顺序：`consumption_yoy`、`share_shift`、`budget_tight`、`abnormal_month`（原有顺序不变），其后依次为 `scissors_gap`、`surplus_rate_drop`、`category_yoy`、`budget_fast`、`budget_slack`、`large_expense`、`same_month_yoy`。

### 触发条件

比较方式见 [research.md](./research.md)「边界比较」。

| 编码 | 触发条件 | 不出现的情形 |
|------|----------|--------------|
| `scissors_gap` | 总消费同比比率减总收入同比比率，达到或超过 10 个百分点 | 任一比率为空 |
| `surplus_rate_drop` | （a）所选年与上一年总收入都大于 0，且结余率比上年下降达到或超过 10 个百分点；或（b）上一年有记账且粗算结余大于等于 0，所选年粗算结余小于 0。两者同时满足时只出一条，按（b）写 | 上一年没有记账；（a）中任一年总收入为 0 |
| `category_yoy` | 某分类 `yoy.ratio` 存在，其绝对值达到或超过 0.10，且所选年金额与上一年金额里较大的一个达到或超过 2000 元 | 上一年没有记账；上年该分类为 0；两年金额都不足 2000 元 |
| `budget_fast` | 所选年等于今年，已过去天数不少于 30，预算大于 0，已花费除以「预算乘时间进度」大于 1.2 | 同一分类已有 `budget_tight`；没有预算 |
| `budget_slack` | 所选年早于今年，预算大于 0，已花费除以预算小于 0.5 | 没有预算 |
| `large_expense` | 所选年计入总消费的记账不少于 10 笔，某笔金额达到或超过全年总消费的 10% | 总消费为 0；笔数不足；类型 1015 不计入 |
| `same_month_yoy` | 上一年有记账，所选年总消费大于 0，上年该月总消费大于 0，该月同比比率的绝对值达到或超过 0.5，且金额差的绝对值达到或超过所选年总消费的 3% | 上年同月为 0；上一年没有记账；所选年总消费为 0；金额差不足 |
| `share_shift`（调整） | 分类占比差的绝对值达到或超过 10 个百分点（原为 5） | 上一年整体不可比 |

七条新规则合起来还受一个总开关控制：所选年没有任何未删除记账时，七条都不出现（原有四条不受影响）。

### 证据与文案

每条证据里的金额都必须同时出现在 `text` 里被引用的位置，反之亦然（见研究记录）。证据金额字段不得命名为 `year` 或 `month`。

| 编码 | 证据字段 | 文案要点（着色片段用【】标出，括号内为 `side`） |
|------|----------|--------------------------------------------------|
| `scissors_gap` | `year`、`consumptionDelta`、`consumptionRatio`、`incomeDelta`、`incomeRatio`、`gapPoints` | 总消费比上年【增加或减少 X 元（P%）】(expense)，总收入比上年【增加或减少 Y 元（Q%）】(income)，消费变化比收入变化高 G 个百分点 |
| `surplus_rate_drop`（a） | `year`、`rate`、`previousRate`、`dropPoints`、`surplus`、`previousSurplus`、`delta`、`totalIncome`、`previousTotalIncome` | 粗算结余率由上年的 A% 降到 B%，【下降 D 个百分点】(income)；写明粗算结余不是家庭资产的变化 |
| `surplus_rate_drop`（b） | `year`、`surplus`、`previousSurplus`、`delta`、`totalIncome`、`previousTotalIncome`（不含 `rate`、`previousRate`、`dropPoints`；某年总收入为 0 时不写入对应比率，不得出现 `NaN`、`Infinity`） | 粗算结余 S 元，比上年的 T 元【减少 U 元】(income)，由结余转为入不敷出；写明粗算结余不是家庭资产的变化 |
| `category_yoy` | `costTypeId`、`money`、`previousMoney`、`delta`、`ratio` | 「分类名」金额 M 元，比上年的 N 元【增加或减少 D 元（R%）】(expense)；类型 1015 写明投资，不计入日常消费 |
| `budget_fast` | `costTypeId`、`budget`、`cost`、`expected`、`multiple`、`progress`、`elapsedDays`、`daysInYear` | 「分类名」预算 B 元，已花费 C 元；全年已过去 P%，预期花费 E 元，已花费是预期的 K 倍。不着色；类型 1015 的分类名后写「（投资，不计入日常消费）」 |
| `budget_slack` | `costTypeId`、`budget`、`cost`、`ratio` | 「分类名」预算 B 元，只花了 C 元，是预算的 R%。不着色；类型 1015 的分类名后写「（投资，不计入日常消费）」 |
| `large_expense` | `date`、`typeName`、`money`、`share`、`totalConsumption` | 日期「类型名称」一笔 M 元，占全年总消费的 S%。不着色 |
| `same_month_yoy` | `monthNumber`、`totalConsumption`、`previousTotalConsumption`、`delta`、`ratio` | M 月总消费 C 元，比上年同月的 P 元【增加或减少 D 元（R%）】(expense) |

文案里出现的类型名称、分类名称先做名称清理（见研究记录）。`large_expense` 的证据不含备注原文。

结论只陈述事实，不得建议修改预算、改账或删账。涉及粗算结余的两条必须写明它不是家庭资产的变化。

### 原有四条的片段

| 编码 | 着色片段 |
|------|----------|
| `consumption_yoy` | 「增加或减少 X 元（P%）」，`expense` |
| `share_shift` | 「变化 Z 个百分点」，`expense`，方向取占比差正负 |
| `budget_tight` | 无，不着色 |
| `abnormal_month` | 无，不着色 |

## 洞察输入

不是对外结构，只是服务内部：

| 输入 | 说明 |
|------|------|
| report | 已算好总量、同比、分类、月份的年报，不读它的 `insights` |
| expenseRows | 所选年计入总支出的流水，每条含日期、类型编号、类型名称、金额 |
| budgetDetails | 所选年预算明细，没有预算时为空数组 |
| previous | 上一年摘要：是否有记账、总收入、总消费、十二个月的总消费 |
| clock | 本次时区的今年、今天是当年第几天（含今天）、当年总天数 |
| currentHasRecords | 所选年是否有未删除记账。为 `false` 时七条新规则整体不出现，原有四条不受影响 |

## 年度文字

不保存正文，不新增字段。事实清单对每条洞察使用其 `text`，成功响应里的 `report` 带上新增字段。

## 关系与校验

- 分类的 `yoy` 与总量同比使用同一个计算函数，上一年没有记账的判定也与之相同。
- 洞察只由一份年报与它的上一年摘要推导，不单独存储。
- 页面颜色由 `trend` 与 `side` 或差额与指标分组决定，颜色值取自主题变量，不在数据里出现。
