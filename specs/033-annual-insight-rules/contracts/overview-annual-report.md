# 契约：年度回顾（033 增量）

**基础路径**: `/api/v1`
**响应形状**: 不变。`{ retCode, message, data }`，成功时 `retCode === 0`。
**鉴权**: 不变。须已登录，且是该账本成员，非成员 `message` 为「不是该账本成员」。

本文件只写相对 [032 契约](../../032-annual-review/contracts/overview-annual-report.md) 的变化。`GET /overview/annual-report` 的路径、参数和错误说明都不变。请求不得新增阈值参数。

## `GET /overview/annual-report` 响应变化

所有变化都是追加，不删字段，不改旧字段含义。

### `data.categories[]` 追加

| 字段 | 类型 | 说明 |
|------|------|------|
| yoy | `{ delta: number \| null, ratio: number \| null }` | 该分类金额同比。含义见 [数据模型](../data-model.md) |
| previousMoney | `number \| null` | 上一年该分类金额。上一年没有记账为 `null` |

### `data.insights[]` 追加

| 字段 | 类型 | 说明 |
|------|------|------|
| segments | `{ text: string, trend?: 'up' \| 'down', side?: 'expense' \| 'income' }[]` | 有序片段，拼接后等于 `text` |

`code` 取值新增：`scissors_gap`、`surplus_rate_drop`、`category_yoy`、`budget_fast`、`budget_slack`、`large_expense`、`same_month_yoy`。原有四个不变。新调用方应忽略不认识的 `code`，按 `segments` 和 `text` 展示。

### 行为变化

- `share_shift` 的触发线由 5 个百分点调整为 10 个百分点。字段、文案格式不变。
- `level` 不再固定为 `warn`。全部变化都朝有利方向时为 `good`，页面标「改善」；其余为 `warn`，页面标「警示」。该规则对原有的消费同比、结构漂移同样生效（它们的变化数字也是片段）；`text` 与 `evidence` 不因此改变，原有洞察的条件和文案也不变。
- `insights` 可能出现更多条，顺序见数据模型。没有达到条件的新规则不出现。

### 不变

- `year`、`timezone`、`timezoneNote`、`totalExpense`、`investCost`、`totalConsumption`、`totalIncome`、`surplus`、`yoy`、`members`、`months` 不变。
- 原有三条洞察 `consumption_yoy`、`budget_tight`、`abnormal_month` 的 `text` 与 `evidence` 不变。
- 总消费、同比、成员负担的口径不变，仍与近五年表和整年概览一致。

## `POST /ai/annual-narrative`

路径、参数、错误说明和次数规则都不变。成功响应里的 `data.report` 是同一份年报，因此也带上以上追加字段。事实清单已包含每条洞察的 `text`，新洞察自动进入。

## 页面约束

这些不是额外字段，是电脑页面必须满足的展示约定：

- 支出分类表列顺序：分类、金额、同比、占比、占比变化。原「较上年占比」表头改为「占比变化」，页面上不再出现「较上年占比」。
- 「同比」列：比率存在写带符号的百分号；只有金额差写带符号的金额差；不可比写「上年不可比」；比率为 0 写 `0.00%`。
- 「占比变化」列：写带符号的百分号，例如 `+23.11%`，不出现「个百分点」；等于 0 写 `0.00%`；不可比写「上年不可比」。数值仍是占比差的百分点数。
- 颜色按指标分组，颜色值取自主题变量 `--ledger-income` 与 `--ledger-expense`：
  - 支出侧：总支出、总消费卡片的同比，分类表「同比」「占比变化」，以及洞察里 `side` 为 `expense` 的片段。增加用支出色，减少用收入色。
  - 收入与结余侧：总收入、总投资卡片的同比，以及洞察里 `side` 为 `income` 的片段。增加用收入色，减少用支出色。
  - 差额为空、为 0，或「上年不可比」时用默认文字色。
- 洞察按 `segments` 逐段渲染，只有带 `trend` 与 `side` 的片段着色。原有的增减文字和正负号保留，颜色不替代它们。
- 洞察标记：`level` 为 `good` 时显示「改善」，其余（含缺省）显示「警示」。
- 成员负担「净额」现有的正负着色不变。金额本身、占比本身、预算、已花费、倍数、月份不着色。
- 页面只在电脑网页。H5、小程序、官网不改。

## 兼容性

电脑网页是该接口唯一的调用方。旧版页面忽略新增字段，不会出错。新页面依赖新增字段，与服务端同批发布。
