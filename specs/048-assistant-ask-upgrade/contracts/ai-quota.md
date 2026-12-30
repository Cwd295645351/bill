# 契约：日额度只读查看

**功能分支**: `048-assistant-ask-upgrade`  
**日期**: 2026-12-29

## `GET /api/v1/ai/quota`

- **鉴权**: 须登录
- **查询串**: `billId` 必填（与会话接口同一校验文案「账本id不能为空」）
- **成员**: 非本账本成员 → 拒绝，不计次（文案与 chat 非成员一致）

### 成功 `ResModel`

```json
{
  "retCode": 0,
  "message": "ok",
  "data": {
    "used": 3,
    "limit": 60,
    "remaining": 57
  }
}
```

- `limit` 来自现网 `dailyLimit`（默认 60），本切片不改该数字。
- `used` 为东八区当日已占用次数；无 Redis key 时为 0。
- `remaining = max(0, limit - used)`。
- **不得** INCR。

### 错误

| 场景 | 计次 | 说明 |
|------|------|------|
| 未登录 / 缺 billId / 非成员 | 否 | JSON `ResModel` |
| Redis 不可用 | 否 | 友好说明，不把内部错误给成员 |

打开助手面板与每轮问数结束后客户端应再拉一次。只开关历史或改偏好后 remaining 不变。
