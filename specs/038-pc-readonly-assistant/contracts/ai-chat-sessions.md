# 契约：助手会话 API

**功能分支**: `038-pc-readonly-assistant` | **日期**: 2026-12-12

前缀：`/api/v1/ai/chat/sessions`。均须登录；均须校验 `billId` 成员；**不计日额度**。

## `GET /api/v1/ai/chat/sessions?billId=`

列出当前用户在该账本下未软删（`isDel = false`）、默认约 30 天内的会话，按更新时间分组。

**响应 `data` 示例形状**:

```json
{
  "groups": [
    {
      "label": "今天",
      "sessions": [{ "id": "...", "title": "这个月花了多少", "updatedAt": 0 }]
    }
  ]
}
```

`label` 取值：`今天` / `昨天` / `7 天内` / `30 天内`（无会话的组可省略）。只返回本人会话。

## `GET /api/v1/ai/chat/sessions/:sessionId?billId=`

加载会话详情与消息。

**响应 `data`**:

```json
{
  "sessionId": "...",
  "title": "...",
  "messages": [
    {
      "role": "user",
      "content": "...",
      "createdAt": 0
    },
    {
      "role": "assistant",
      "content": "...",
      "citations": null,
      "createdAt": 0
    }
  ]
}
```

非本人、已软删（`isDel = true`）、或不属于该 `billId` → 拒绝。

## `POST /api/v1/ai/chat/sessions`

**Body**: `{ "billId": "..." }`

创建空会话，标题「新对话」。若已达每账本 50 上限，先将最旧活跃会话 `isDel` 置 `true`。

**响应 `data`**: `{ "sessionId": "..." }`

说明：`POST /ai/chat` 在请求未带 `sessionId` 时，也可由服务端等价创建空会话并回传 id（见 [ai-chat.md](./ai-chat.md)）。

## `DELETE /api/v1/ai/chat/sessions/:sessionId?billId=`

软删：将 `isDel` 置 `true`；仅本人。删除前由前端确认（见 UI 契约）。成功后列表不可见。
