# 契约：只读问数工具（增量）

**功能分支**: `048-assistant-ask-upgrade`  
**日期**: 2026-12-29

工具由 `createReadonlyTools(ctx)` 注册。`billId` / `userId` / `timeZone` 只来自会话上下文，模型入参不得改账本。观察须 scrub；不得作为成员可读正文。

## 既有工具变更

### `list_transactions`

| 入参 | 必填 | 说明 |
|------|------|------|
| relativeRange | 否 | 相对或绝对时间说法 |
| type | 否 | `expense` \| `income` \| `all`；缺省 `all`（未点明种类） |
| costTypeName | 否 | 支出类型名 |
| incomesTypeName | 否 | 收入类型名 |
| belongName | 否 | 归属人姓名；「我」由运行时换成当前用户，不必依赖模型 |
| minMoney | 否 | 金额阈值，比较符默认 ≥ |
| pageSize | 否 | 默认 30，最大 50 |

成功观察：`ok, rangeLabel, beginDate, endDate, data: { total, sumMoney, truncated, items }`。多名匹配：`ok: false, reason: 'ambiguous', candidates: string[]`。

合计口径：`expense` 与记账页「支出」一致（含类型「基金」）；`income` 仅收入；`all` 含全部可见流水（含基金）。`items` / `total` / `sumMoney` 必须同一 `where`。

### `get_overview_balance`

入参 `relativeRange` 须能解析「上个月 / 去年 / 近几个月」。成功观察保持与概览同源的 `totalCost` / `investCost` / `consumptionCost` / `totalIncomes` 等。

### `get_annual_report`

成功观察必须含：`year, totalExpense, totalConsumption, totalIncome, investCost, surplus, yoy, categories[], members[], months[], insights[]`。分类与成员可截断并标明，总量不得缺。

### `get_budget_status`

本切片不改口径；描述可识别所问年份。

## 新增工具

### `get_settlement`

| 入参 | 必填 | 说明 |
|------|------|------|
| relativeRange | 否 | 缺省这个月 |

调用 `getSettlement(..., { cumulativeIncome: false })`。观察：`rangeLabel, transfers[], lines[], memberNets[]`（供净额图）。只读。

### `get_asset_summary`

无时间入参（以页面当前总览为准）。观察：`netWorth, totalAssets, totalLiabilities, fourMoney: [{ key, name, amount }]`。不回每笔资产明细。

### `get_open_plans`

无筛选入参。观察：`count, items: [{ title, priority }]`，仅未完成。调用后计划条数不得变。

## 相对时间（供各工具共用）

见研究记录第 1 节。解析失败时工具返回 `ok: false` 与中文原因，不得默默改成「今天」。
