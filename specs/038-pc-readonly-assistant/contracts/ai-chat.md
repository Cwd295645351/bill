# 契约：助手问数 `POST /api/v1/ai/chat`

**功能分支**: `038-pc-readonly-assistant` | **日期**: 2026-12-12

## 目的

电脑端 `@ai-sdk/vue` `useChat` / `DefaultChatTransport` 的聊天入口。成功问数返回 **AI SDK UI Message Stream**；规则快拒、未配置、过频、非成员、部分短拒答可返回普通 JSON `ResModel`。

## 请求

- **方法/路径**: `POST /api/v1/ai/chat`
- **鉴权**: 须登录（既有 JWT）
- **Content-Type**: `application/json`
- **Body**（业务字段 + AI SDK 消息协议）:

| 字段 | 必填 | 说明 |
|------|------|------|
| billId | 是 | 当前账本；须为成员 |
| sessionId | 条件 | 已有会话必传；若缺省，服务端**必须**本轮创建空会话（标题「新对话」）并在流 metadata / 约定字段回传 `sessionId`（实现与 transport 对齐，须保证落库会话明确）；客户端须保存回传 id 供后续轮次使用 |
| timezone | 否 | IANA；缺省东八区 |
| messages | 是 | AI SDK UI messages（与 `useChat` 一致） |
| 其他 | — | 以所选 `ai` / `@ai-sdk/vue` 兼容版本的 DefaultChatTransport 为准 |

**校验**:

- 最新用户文本去空白后非空，长度 ≤ **2000**；超限拒绝，不计次。
- `billId` 成员校验失败 → 拒绝，不计次。
- AI 未配置 → 友好说明，不计次。

## 编排顺序（不得颠倒）

1. 登录与输入校验（含长度、时区）
2. 成员校验
3. 解析/创建会话绑定（本轮固定 `billId`+`sessionId`，即使客户端随后切换 UI）
4. **规则快拒**：命中则写 user+拒答、返回短答（JSON 或等价），**不计次**
5. 未配置 / 日额度 `acquireDailyQuota`（进入分类前占 1 次）
6. 加载近 10 轮、加载偏好、意图分类
7. 分支：拒写/跑题/设偏好/清偏好 → 落库并短答；问数/追问 → `streamText`+tools
8. 流成功后落库完整助手 Markdown + citations；审计 `capability: 'chat'`（不落正文）

## 成功响应（问数）

- **类型**: UI Message Stream（`createUIMessageStreamResponse` 或当前 SDK 等价）
- 助手终答 text 为 **Markdown**
- 不得把未 scrub 的 tool observation 当作用户正文 part
- citations 可通过 message metadata / data part 回传

## 非流式 / 错误（JSON `ResModel`）

沿用现网 `ResModel` 形状。典型情况：

| 场景 | 计次 | 说明 |
|------|------|------|
| 规则快拒 | 否 | 固定中文；仍落库 |
| 非成员 / 超长 / 非法时区 | 否 | |
| 未配置 | 否 | |
| 日额度用尽 / Redis 不可用 | 否（用尽）/ 按既有 rateLimit 行为 | 文案与解析类一致口吻 |
| 意图跑题/拒写（已占次） | 是 | 短说明 + 落库 |
| 上游超时/失败 | 已占次则保持 | 不留半截成功气泡 |

## 流式进行中切换

服务端以请求开始时的 `billId`+`sessionId` 为写回目标；不因后续客户端切换而改写目标。客户端契约见 [ui-pc-assistant.md](./ui-pc-assistant.md)。

## 部署

Nginx（或反代）对本路径须 **关闭 response buffering**；读/发送超时建议 ≥ 60s。

## 与旧接口关系

不修改 `parse-batch` / `parse-one` / `parse-image` / annual-narrative 的对外路径与成功 `data` 形状。迁移见 [legacy-ai-sdk-migration.md](./legacy-ai-sdk-migration.md)。
