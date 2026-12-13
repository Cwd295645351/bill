# 数据模型：电脑端账本只读助手

**功能分支**: `038-pc-readonly-assistant` | **日期**: 2026-12-12

本切片新增三张 PostgreSQL 表（Drizzle + 启动补表）。日额度仍用 Redis，不新增额度表。审计继续写现有 `ai_call_audits`，不在此扩展聊天正文。

## 助手会话 `ai_chat_sessions`

某用户在某账本下的一次对话容器。

| 字段 | 规则 |
|------|------|
| id | UUID，主键 |
| userId | 登录用户，必填 |
| billId | 账本，必填 |
| title | 非空。新建为「新对话」；首条用户消息落库后更新为该提问截断/摘要（建议 ≤40 字，超出省略） |
| createdAt | 创建时间 |
| updatedAt | 最近消息或标题变更时更新；列表排序依据 |
| isDel | 布尔，默认 `false`；`true` 表示软删，列表不可见（与存量表 `is_del` 约定一致） |

**索引建议**: `(userId, billId, updatedAt)`；查询默认 `isDel = false` 且 `updatedAt` 在约 30 天内。

**约束**:

- 仅本人可读写/删除自己的会话。
- 每用户每账本活跃会话（`isDel = false`）最多 **50**；新建时若超限，将该范围内 `updatedAt` 最旧会话的 `isDel` 置 `true` 直至 ≤49 再插入。
- 首期不可手动改名。

**状态**:

| 状态 | 含义 |
|------|------|
| 活跃空会话 | `isDel = false`，无消息，标题「新对话」 |
| 活跃有消息 | `isDel = false`，有消息；标题已摘要或仍待首条后更新 |
| 已软删 | `isDel = true`；列表不可见；消息可保留供审计/清理策略，对外 API 不可读 |

## 助手消息 `ai_chat_messages`

隶属于会话的一条用户问或助手答。

| 字段 | 规则 |
|------|------|
| id | UUID，主键 |
| sessionId | 所属会话，必填 |
| role | `user` \| `assistant` |
| content | 正文。助手成功问数为完整 Markdown；拒答为固定中文说明；失败提示可为短文本 |
| citationsJson | 可空。出处/引用元数据 JSON；不得存完整 tool observation |
| createdAt | 创建时间 |

**索引建议**: `(sessionId, createdAt)`。

**写入规则**:

- 成功问数、拒答（含规则快拒）、对话内设偏好成功：写 user + assistant。
- 技术失败：不得写半截「成功」助手气泡；可写明确失败提示（若已绑定会话）。
- **不存**：系统 prompt、完整 tool observation、API Key。

**与模型上下文**: 加载近 **10** 轮（20 条）user/assistant 供串问；不含已软删会话。

## 助手偏好 `ai_chat_preferences`

某用户在某账本下的长期表述偏好；与会话表分离。

| 字段 | 规则 |
|------|------|
| userId | 主键之一 |
| billId | 主键之一 |
| answerStyle | `concise` \| `detailed`，默认 `concise` |
| amountFocus | `consumption` \| `expense`，默认 `consumption` |
| note | 可空字符串；有则长度 **1～100**（Unicode 字数按产品统一口径，建议按码点/字符计）；禁止把整段聊天原文原样写入 |
| updatedAt | 最近更新时间 |

**约束**:

- 按 `(userId, billId)` 隔离；换账本不串偏好。
- 清空：删除该行或重置为默认并清空 `note`（实现选一，对外表现为「无自定义偏好」）。
- 备注仅影响表述；越权内容在问数时忽略（规格 FR-010a）。

## 问数意图（运行时，不落独立表）

本轮分类结果，可写入审计元数据，不单独建表。

| intent | 是否进 Tool Loop | 说明 |
|--------|------------------|------|
| ask_balance | 是 | 区间汇总 |
| ask_transactions | 是 | 明细 |
| ask_budget | 是 | 预算进度 |
| ask_annual | 是 | 自然年年报 |
| followup | 是 | 追问 |
| set_preference | 否 | 写偏好枚举 |
| clear_preference | 否 | 清空偏好 |
| reject_write | 否 | 拒写 |
| reject_off_topic | 否 | 拒跑题 |

## 日额度（既有 Redis）

与现有智能解析共用：按登录用户东八区自然日计数。本助手：规则快拒不计次；进入意图分类后本轮 +1；会话/偏好管理不计次。

## 审计（既有 `ai_call_audits`）

`capability: 'chat'`；可记 intent、是否上游、outcome、耗时、token、dailyCount。**不得**落 prompt 或聊天正文。

本切片在既有 `errorCategory` 上**仅对本能力**增加 `aborted`（用户点停止 / 删除会话显式中止上游）。不回写 `specs/021-ai-client-foundation/` 的枚举表。`aborted` 计次口径与进入意图分类后的问数相同（本轮已占次则保留）；`outcome` 为 `error`。

## 关系概览

```text
User + Bill
  ├── ai_chat_sessions (1..N，软删)
  │     └── ai_chat_messages (0..N)
  └── ai_chat_preferences (0..1)
```

流水/预算/概览/年报等业务表**只读引用**，本切片不改其结构。
