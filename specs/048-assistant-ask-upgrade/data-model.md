# 数据模型：账本助手问数加深

**功能分支**: `048-assistant-ask-upgrade`  
**日期**: 2026-12-29

本切片**不新建表**。会话 / 消息 / 偏好结构沿用 `specs/038-pc-readonly-assistant/data-model.md`。增量集中在消息的 `citationsJson`、运行时意图，以及 Redis 额度的只读查看。

## 消息引用 `citationsJson`（既有列，扩展形状）

`ai_chat_messages.citations_json`（jsonb，可空）。仅助手消息写入；用户消息保持 `null`。不得存完整 tool observation、系统提示或密钥。

```text
CitationsPayload
  version: 1
  chart: ChartSpec | null
  sources: []             # 始终空；历史核对入口忽略
```

历史回放与刷新会话必须原样使用该对象，不得按当前账本数据重算图中金额。

### 结构图规格 `ChartSpec`

由本轮成功问数结果生成，供前端画一张图。

| 字段 | 规则 |
|------|------|
| kind | `structure`（分类 / 四笔钱）或 `comparison`（近几月 / 成员净额） |
| title | 非空短标题，如「今年支出分类」 |
| timeLabel | 时间说明，如「2026年」或「近 3 个自然月」 |
| items | 2～12 项；每项 `{ name: string, amount: number }`；金额单位元，与正文及对应页面一致 |
| signed | 可选布尔。成员净额为 `true` 时 amount 可负 |

**校验（服务端写入前）**:

- `items.length < 2` → 不写 `chart`（视为 `null`）。
- 明细清单、单笔数字、仅总量 → `chart = null`。
- 一轮至多一张；多项工具都可出图时优先：分类结构 > 近几月对比 > 成员净额 > 四笔钱。
- 非法 kind / 非有限数字 → 丢弃图，不影响正文。

**状态**:

| 状态 | 含义 |
|------|------|
| 无图 | `chart` 空；前端不渲染图位 |
| 有规格 | 前端尝试画图 |
| 画失败 | 规格仍在；图位展示「图暂不可用」，正文不变 |

### 核对入口（已取消）

新写入 `sources` 必须为 `[]`。历史消息里若仍带 `SourceLink`，校验与展示均忽略、不跳转。无条件打开各业务页的行为不得被破坏。

## 问数结果（运行时，不落独立表）

本轮只读工具观察的 scrub 后快照，仅内存供 Loop 与 citations 组装。

明细观察必须包含：

| 字段 | 规则 |
|------|------|
| total | 该筛选条件下总笔数 |
| sumMoney | 该筛选条件下合计金额；与 `total`、`items` 同一过滤（问支出含类型「基金」；问收入仅收入；未点明则含全部可见流水） |
| truncated | 列出条数 < total |
| items | 默认最多 30 条摘要（id、类型、金额、日期、备注、类型名、归属人名）；不得与合计使用不同过滤 |
| candidates | 可选；类型或成员多名匹配时只回这个，不查流水 |

## 问数意图（运行时）

在 038 白名单上增加三项，均进 Tool Loop：

| intent | 是否进 Tool Loop | 说明 |
|--------|------------------|------|
| ask_settlement | 是 | 分账建议 |
| ask_asset | 是 | 净资产 / 四笔钱 |
| ask_plan | 是 | 未完成计划 |
| followup | 是 | 短追问；**分类失败或无法识别时也落到此项** |

其余 intent 含义不变。分类失败不得再落到 `reject_off_topic`。

## 日额度（既有 Redis，只读扩展）

Key 仍为 `bill:ai:daily:{userId}:{yyyyMMdd}`（东八区）。

| 操作 | 计次 | 说明 |
|------|------|------|
| `acquireDailyQuota` | 是 | 现网 INCR，本切片不改阈值（默认 60） |
| `peekDailyQuota` | 否 | 读当前值；无 key → used=0 |

`GET /api/v1/ai/quota` 使用 peek。规则快拒、会话 / 偏好管理、只看额度不计次。

## 关系概览

```text
User + Bill
  ├── ai_chat_sessions
  │     └── ai_chat_messages
  │           └── citationsJson?  { chart, sources }
  └── ai_chat_preferences

Redis daily quota ── peek（只读） / acquire（问数占次）

流水 / 预算 / 概览 / 年报 / 结算 / 资产 / 计划    只读引用，不改表结构
```
