# 契约：助手偏好 API

**功能分支**: `038-pc-readonly-assistant` | **日期**: 2026-12-12

前缀：`/api/v1/ai/chat/preferences`。均须登录与 `billId` 成员校验。

计次：`GET` / `PUT` / `DELETE` **不计日额度**。经 `POST /ai/chat` 对话意图 `set_preference` / `clear_preference` 且已进入分类的，仍按 chat 计次规则占 1 次。

## `GET /api/v1/ai/chat/preferences?billId=`

**响应 `data`**:

```json
{
  "preferences": {
    "answerStyle": "concise",
    "amountFocus": "consumption",
    "note": null
  }
}
```

无行时返回默认值（`concise` / `consumption` / `note: null`），不必强制先 INSERT。

## `PUT /api/v1/ai/chat/preferences`

**Body**:

```json
{
  "billId": "...",
  "answerStyle": "detailed",
  "amountFocus": "expense",
  "note": "少列明细，直接给合计"
}
```

字段均可选，但至少一项；`note` 传 `""` 或 `null` 表示清空备注（保留枚举）。`note` 有内容时长度 ≤ **100**，超限拒绝。

UPSERT `(userId, billId)`。不得接受任意自由 JSON 大段；不得把聊天原文原样写入。

## `DELETE /api/v1/ai/chat/preferences?billId=`

清空该用户在该账本下的助手偏好（含备注），恢复默认。历史会话气泡不变。
