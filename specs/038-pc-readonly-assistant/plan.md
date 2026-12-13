# 实现计划：电脑端账本只读助手（更好问 C1–C3）

**功能分支**: `038-pc-readonly-assistant` | **日期**: 2026-12-12 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/038-pc-readonly-assistant/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

在电脑端交付「更好问」完整能力（C1 只读问数 + C2 会话记忆 + C3 长期偏好，一体上线）：进入具体账本后 Layout 右下角悬浮面板；两级意图闸门；四只读工具（流水/汇总/年报/预算）经受控多步查询出数；回答流式 Markdown；会话持久、开启新对话、单会话软删、标题自动摘要；偏好含风格/侧重点/受控短备注且可清空。前后端统一 Vercel AI SDK（服务端 `ai` + OpenAI 兼容 provider，前端 `@ai-sdk/vue`）；旧解析/年报迁到同一底座的 `generateText`，对外 HTTP 契约与计次口径保持兼容。不做可写、H5/小程序、向量库、闲聊百科。

技术路径：

- 新建 `sdk-provider`；废弃裸 `fetch` `AiClient`；额度/审计/错误归类复用。
- `POST /api/v1/ai/chat` → UI Message Stream；会话/偏好 JSON API。
- 意图闸门：规则快拒（不计次）+ 结构化分类（占 1 次）；白名单才挂 tools。
- PC：`@ai-sdk/vue` `useChat` + `markstream-vue`；流式中切换允许，结果写回发起时会话。
- 同步用户手册与 AI 方案文档。

详见 [research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)、[quickstart.md](./quickstart.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js + Koa 2（`server/`）。电脑 Vue 3 + Vite（`frontend/`）。

**主要依赖**:

- 服务端新增：`ai`、`@ai-sdk/openai`（OpenAI 兼容，指向现网硅基流动 `AI_BASE_URL` / `AI_MODEL` / `AI_API_KEY`）。
- 前端新增：`ai`、`@ai-sdk/vue`；继续用已有 `markstream-vue`。
- 复用：`acquireDailyQuota`、`writeAiAudit`、`messageFor` / `AiErrorCategory`、`readBillRole`、Domain：`transaction.getList`、`overview.getBlance`、`overview.getAnnualReport`、`budget.getList`。

**存储**: PostgreSQL 新增 `ai_chat_sessions`、`ai_chat_messages`、`ai_chat_preferences`（Drizzle + 启动补表）。日额度仍 Redis。审计仍 `ai_call_audits`（`capability: 'chat'`，可记 intent 元数据；不落 prompt/正文）。

**测试**: 无强制自动化门禁。按 [quickstart.md](./quickstart.md) 手工验收；旧解析/年报做契约回归。

**目标平台**: 后端 `/api/v1`；电脑网页 `/pc/`。H5、小程序、官网、旧 `mobile/` **不改**。

**项目类型**: monorepo 增量。

**性能目标**: 成员发出合法问数后 **10s 内**感知进度；整轮硬超时约 **60s**；工具循环 `maxSteps ≤ 5`。原文 ≤2000 字。

**约束**: 仅 PC；只读；金额必须来自 Domain 工具；强制会话 `billId`；审计不落聊天正文；偏好备注 ≤100 字且不得越权；旧 AI 对外契约兼容；Nginx 对 chat 关闭 response buffering。

**规模/范围**: 统一 AI SDK 底座 + 旧能力迁移 + 三张表 + 意图/工具/运行时 + chat/会话/偏好 API + PC 悬浮 UI + 文档。单人理想约 3.5–5 周（含缓冲）。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.9.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只加助手与底座迁移，不重做记账/概览。 | 通过。手册与方案文档同步；变更面见源码树。 |
| II. 多端边界不可混用 | 通过。仅 PC + API；H5/小程序/官网/旧 mobile 不加入口。 | 通过。见源码树；无跨端塞职责。 |
| III. 账本隔离与记账权限 | 通过。成员校验；工具强制 `billId`；只读不改流水/预算。 | 通过。会话/偏好按 userId+billId 隔离。 |
| IV. 公开契约向后兼容 | 通过。新增 chat/会话/偏好；`parse-*`/`annual-narrative` 形状与计次口径不变。 | 通过。见 [contracts/](./contracts/)。 |
| V. 密钥与部署约束 | 通过。仍只读 `AI_*` 环境变量；标识符英文、文档中文。 | 通过。Nginx buffering 属部署约定，写入 quickstart/deploy 说明。 |
| 技术栈落点 | 通过。落在 `server/modules/ai`、`server/utils/ai`、`frontend/src/components/assistant`、`server/database/schema`。 | 通过。 |

无未通过的门禁。宪章不必升版。

### 设计后复核

- 旧能力改 `generateText` 后必须做 parse-batch / parse-one / parse-image / annual-narrative 回归，对外错误文案与额度行为不变。
- `capability: 'chat'` 审计可扩展可选字段记 intent，但**不得**落 prompt/聊天正文。
- 流式中切换（澄清 C）：请求生命周期绑定发起时的 `billId`+`sessionId`；UI 切换不取消后台写回。
- 偏好备注注入系统提示时须加「忽略越权叮嘱」护栏（FR-010a）。
- chat 路由须配合 Nginx `proxy_buffering off`（或等价），否则流式体验失效。

## 项目结构

### 文档（本功能）

```text
specs/038-pc-readonly-assistant/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── ai-chat.md
│   ├── ai-chat-sessions.md
│   ├── ai-chat-preferences.md
│   ├── ui-pc-assistant.md
│   └── legacy-ai-sdk-migration.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 生成；本命令不创建
```

### 源码（仓库根）

```text
server/utils/ai/
├── sdk-provider.ts            # 新建：createOpenAI 兼容 provider + 模型句柄
├── client.ts                  # 停用/删除裸 fetch；调用方改走 generateText 封装
├── errors.ts / rateLimit.ts / audit.ts   # 复用
└── index.ts                   # 导出 sdk-provider；去掉或薄封装旧 chatCompletions

server/modules/ai/
├── router.ts                  # 新增 chat / sessions / preferences；旧路由保留
├── intent-gate.ts             # 新建：规则快拒 + 结构化意图分类
├── chat-service.ts            # 新建：编排闸门→额度→偏好→运行时→落库
├── chat-store.ts              # 新建：会话/消息读写、标题摘要、超限软删（isDel）
├── preference-store.ts        # 新建：偏好读写/清空
├── agent-runtime.ts           # 新建：streamText + tools + maxSteps/超时 → UI Message Stream
├── relative-range.ts          # 新建：相对时间收成起止（可并入 tools 辅助）
├── tools/
│   ├── index.ts               # tool registry
│   ├── list-transactions.ts
│   ├── get-overview-balance.ts
│   ├── get-annual-report.ts
│   └── get-budget-status.ts
├── parse-service.ts           # 改：chatCompletions → generateText
├── parse-image-service.ts     # 改：文本阶段同底座
├── narrative-service.ts       # 改：generateText
└── types.ts                   # 扩展 chat/会话/偏好类型

server/database/schema/
├── ai-chat.ts                 # 新建：sessions / messages / preferences
└── index.ts                   # 导出新表；启动补表

frontend/src/components/assistant/
├── AssistantFab.vue           # FAB + 面板壳
├── AssistantHistory.vue       # 历史分组 + 开启新对话 + 删除确认
├── AssistantThread.vue        # useChat messages + markstream
├── AssistantPrefs.vue         # 偏好查看/编辑/清空
├── use-assistant-chat.ts      # useChat transport、billId/session 绑定、后台写回
├── assistant-markdown.ts      # 对齐 narrative-render 安全渲染选项
└── api.ts                     # sessions/preferences JSON（chat 走 transport）

frontend/src/components/layout/Layout.vue   # v-if="billId" 挂载 AssistantFab
# 不改 BillTab / 不新增助手路由页

docs/用户手册.md
docs/记亿由薪 · AI _ Agent 可落地方案.md
deploy/                        # chat 路由关闭 buffering 说明（若适用）
```

**结构决策**: 沿用现有前后端分离与 `server/modules/ai` 领域落点；PC 助手组件挂在 `components/assistant` 并由 Layout 挂载，不新增 `views` 独立页；数据库表进 `server/database/schema`，与 `ai_call_audits` 同层。

## 复杂度跟踪

> **仅当宪章检查存在必须正当化的违规时填写**

本切片无宪章违规。下列为**必要复杂度**说明（非违规）：

| 项 | 为何需要 | 更简单方案及否决原因 |
|----|----------|----------------------|
| 统一 AI SDK + 旧能力迁移 | 与 `@ai-sdk/vue` 同源协议；底座只维护一套 provider | 助手自研 SSE、旧能力继续裸 fetch：双协议与双客户端，长期更贵 |
| 意图闸门 + Tool Loop | 拦跑题/拒写且保留串问与复合问 | 纯意图直调工具：串问弱；自由 Agent：金额易漂 |
| 三张持久表 | C2/C3 产品承诺（退出再进、可清空偏好） | 仅 Redis/内存：不满足退出再进与隔离审计 |
