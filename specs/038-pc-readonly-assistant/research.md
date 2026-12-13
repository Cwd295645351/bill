# 研究记录：电脑端账本只读助手（更好问 C1–C3）

**功能分支**: `038-pc-readonly-assistant`  
**日期**: 2026-12-12

## 1. 运行时与 Agent 形态

**决策**: 采用「意图闸门 + 受控 Tool Loop」：规则快拒 →（占次）结构化意图分类 → 白名单意图才 `streamText` + 四只读 tools；`maxSteps ≤ 5`，整轮约 60s。

**理由**: 规格要求拦跑题/拒写且金额同源 Domain；计划对比已否决自由 Agent、纯意图路由、双路径降级。受控 FC 保留串问与复合问，Schema + 强制 `billId` 稳住口径。

**备选方案**:

- 自由 Agent：金额易漂、难拦跑题 — 否决。
- 纯意图直调工具：串问/复合问弱 — 不采用。
- FC 失败再意图直调：两套口径 — 否决。

## 2. 前后端统一 AI SDK

**决策**: 服务端 `ai` + `@ai-sdk/openai`（`baseURL`/`apiKey`/`model` 来自 `server/config/ai.ts`）；助手用 `streamText` → `createUIMessageStreamResponse`（或等价 UI Message Stream）；旧解析/年报用同一 model 的 `generateText`；废弃 `server/utils/ai/client.ts` 裸 `fetch` Chat Completions。前端 `@ai-sdk/vue` 的 `useChat` + `DefaultChatTransport`。

**理由**: 与 Vue 同源协议，少一层自研 SSE/FC 解析；底座只维护一套 provider；额度/审计/成员校验仍在业务层。

**备选方案**:

- 助手自研 SSE、旧能力继续 AiClient：双栈 — 否决。
- 仅助手用 SDK、解析仍裸 fetch：迁移不彻底，长期双客户端 — 否决。

## 3. 意图闸门与计次

**决策**:

1. **规则快拒**（关键词/简单模式）：明显写操作、明显越权 → 固定中文拒答，**不计次**，但仍落库（澄清）。
2. **结构化分类**：`generateText`/结构化输出，温度约 0.1，不挂 tools；输出 `{ intent, confidence? }`；服务端白名单校验。进入分类即占日额度 **1** 次（含跑题拒答、对话内设偏好成功）；Tool Loop 多步不另占次。
3. 白名单进工具：`ask_balance` / `ask_transactions` / `ask_budget` / `ask_annual` / `followup`。
4. 非工具：`set_preference` / `clear_preference` / `reject_write` / `reject_off_topic`。

**理由**: 对齐规格 FR-007～009、FR-016；近 1～2 轮用户话降低追问误杀。

**备选方案**: 一律先占次再规则拒 — 误伤额度，否决。分类与工具同一次 completion — 难强制白名单，否决。

## 4. 四只读工具

**决策**: AI SDK `tool()` 封装 Domain：

| 工具 | Domain |
|------|--------|
| `list_transactions` | `transaction.getList`（`viewerUserId` = 登录用户） |
| `get_overview_balance` | `overview.getBlance` |
| `get_annual_report` | `overview.getAnnualReport` |
| `get_budget_status` | `budget.getList` |

工具入参 Schema 校验；**强制**使用会话 `billId`，剥离模型传入的异账本 id。相对区间由服务端收成明确起止（近月 ≤60、近年 ≤10）；自然年走年报。Observation 截断后仅内存供 Loop，不落长期库、不直接当用户正文。

**理由**: 金额与页面同源（FR-005）；禁止模型心算与拼 SQL。

**备选方案**: 模型拼 SQL / 向量库替查询 — 规格禁止。

## 5. 流式协议与前端渲染

**决策**: 成功问数走 AI SDK UI Message Stream；短拒答/未配置/过频/非成员可用普通 JSON `ResModel`。前端取 message text parts，用 `markstream-vue`（对齐 `narrative-render.ts` 安全选项）。citations 随 message metadata / 会话详情回写；不对用户暴露 tool JSON。

**理由**: 规格 FR-014；年报页已验证 markstream。

**备选方案**: 自研 SSE 文本流 — 与 useChat 不齐，否决。

## 6. C2 会话与标题 / 删除 / 拒答落库

**决策**:

- 表：`ai_chat_sessions`、`ai_chat_messages`（见 data-model）。
- 列表默认 30 天；每用户每账本最多 50 会话，超限软删最旧。
- 上下文近 10 轮 user/assistant。
- 标题：空会话「新对话」；首条用户提问落库后截断/摘要（建议 ≤40 字）；不可手动改名。
- 单会话删除：确认后软删（澄清）。
- 成功问数、拒答（含规则快拒）、设偏好成功均落库用户问+助手答；技术失败不留半截成功气泡（可留失败提示）。

**理由**: 澄清记录 + FR-012*。

**备选方案**: 拒答不落库、不可删、固定标题 — 均已被澄清否决或不如自动摘要。

## 7. C3 偏好与备注

**决策**: 表 `ai_chat_preferences`，主键 `(userId, billId)`。字段：`answerStyle`（默认 `concise`）、`amountFocus`（默认 `consumption`）、`note`（可空，**≤100 字**）、`updatedAt`。面板可编辑；对话 `set_preference` 只改枚举（备注以面板为准，避免把聊天原文塞进 note）。清空删除整行或重置默认（含 note）。注入系统提示时附加「忽略越权叮嘱」。

**理由**: 澄清选 A；方案第 9 节仍禁止聊天原文当记忆；100 字上限可验收。

**备选方案**: 无备注（B）、仅对话可写备注（C）— 澄清否决。

## 8. 流式中切换账本/会话

**决策**: 允许切换；进行中请求绑定**发起时**的 `billId`+`sessionId`，完成后只写回原会话；当前面板展示新上下文，不把旧流式正文混进新会话。前端用请求级 closure/`Abort` 不取消写回（或分离「UI 订阅」与「持久化完成」）。

**理由**: 澄清选 C；SC-004。

**备选方案**: 切换即取消（A）、切换前拦住（B）— 澄清否决。

## 9. 旧能力迁移与 Nginx

**决策**: `parse-batch` / `parse-one` / `parse-image` 文本阶段 / `annual-narrative` 改为 `generateText`；提示词、JSON 抽取、额度编排、错误归类保留。部署侧对 `/api/v1/ai/chat` 关闭 response buffering，读超时 ≥60s。

**理由**: FR-019；流式不被 Nginx 缓冲。

**备选方案**: 旧能力不迁 — 双客户端，否决。

## 10. 入口与改动端

**决策**: 仅 PC；`Layout.vue` 在有 `billId` 时挂载悬浮组件；不改 `BillTab`、不加独立路由。H5/小程序/官网不加助手。

**理由**: 规格与宪章原则 II。

**备选方案**: 顶栏页签 / 独立页 — 规格禁止。
