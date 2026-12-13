# 任务列表：电脑端账本只读助手（更好问 C1–C3）

**输入**: `/specs/038-pc-readonly-assistant/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)、[spec.md](./spec.md)、[research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)  
**测试**: 规格无强制自动化门禁；验收按 [quickstart.md](./quickstart.md) 手工冒烟（本列表不写单测任务）

**组织方式**: 按用户故事分组；C1–C3 须一体对成员可见上线，开发可按故事拆开。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1～US6）
- 描述中含确切文件路径

## 路径约定

- 后端：`server/`
- 电脑：`frontend/`
- 手册/方案：`docs/`
- 部署：`deploy/`

---

## 阶段 1：准备（共享基础设施）

**目的**: 依赖与目录就位，避免故事实现期临时拉包

- [X] T001 在 `server/package.json` 增加兼容版本的 `ai` 与 `@ai-sdk/openai`，安装锁定；确认与现网 Node 可解析
- [X] T002 [P] 在 `frontend/package.json` 增加兼容版本的 `ai` 与 `@ai-sdk/vue`，安装锁定；与服务端 `ai` 主版本对齐协议
- [X] T003 [P] 按 plan 创建空目录与占位导出：`server/modules/ai/tools/`、`frontend/src/components/assistant/`（可先放 `.gitkeep` 或空 `index`）

**检查点**: 两端依赖可安装，目录存在

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 统一 AI SDK 底座、三张表、会话/偏好存储骨架、旧能力迁 `generateText`；任意助手故事前必须完成

**⚠️ 关键**: 本阶段完成前，不得开始用户故事 UI/chat 编排

- [X] T004 新建 `server/database/schema/ai-chat.ts`：表 `ai_chat_sessions`（含 `title` 非空默认语义「新对话」、`isDel` 布尔默认 `false`、索引 `(userId, billId, updatedAt)`）、`ai_chat_messages`（`role` 仅 `user`|`assistant`、`citationsJson` 可空）、`ai_chat_preferences`（主键 `(userId, billId)`；`answerStyle` 默认 `concise`；`amountFocus` 默认 `consumption`；`note` 可空且业务上限 **1～100** 字）；在 `server/database/schema/index.ts` 导出并接入启动补表
- [X] T005 新建 `server/utils/ai/sdk-provider.ts`：用 `@ai-sdk/openai` 指向 `server/config/ai.ts` 的 `baseURL`/`apiKey`/`model`；导出可供 `generateText`/`streamText` 使用的 model 句柄；未配置 `AI_API_KEY` 时可区分未配置错误
- [X] T006 更新 `server/utils/ai/index.ts`：导出 `sdk-provider`；停止引导新代码使用裸 `chatCompletions`
- [X] T007 改造 `server/modules/ai/parse-service.ts`：上游改为同一底座 `generateText`；保留提示词、JSON 抽取、额度编排与 `AiErrorCategory` 映射；对外行为见 [contracts/legacy-ai-sdk-migration.md](./contracts/legacy-ai-sdk-migration.md)
- [X] T008 [P] 改造 `server/modules/ai/parse-image-service.ts` 文本阶段为 `generateText`；OCR/计次时机不变
- [X] T009 [P] 改造 `server/modules/ai/narrative-service.ts` 为 `generateText`；对外契约不变
- [X] T010 删除或停用 `server/utils/ai/client.ts` 裸 `fetch` Chat Completions，并清理全部引用；错误超时仍走 `errors.ts`
- [X] T011 在 `server/modules/ai/types.ts` 增加 chat/会话/偏好相关类型（对齐 contracts：原文 ≤**2000** 字、意图枚举、偏好三字段）
- [X] T012 新建 `server/modules/ai/relative-range.ts`：将「今天/昨天/本周/上周/这个月/今年/近 N 月/近 N 年」收成明确起止；时区缺省东八区；近月 **N≤60**、近年 **N≤10**
- [X] T013 新建 `server/modules/ai/chat-store.ts`：会话/消息 CRUD；查询默认 `isDel = false` 且约 **30** 天；每用户每账本活跃会话最多 **50**，超限将最旧 `isDel` 置 `true`；空会话标题「新对话」；首条用户消息落库后标题截断/摘要（建议 ≤**40** 字）；加载近 **10** 轮上下文；不存系统 prompt/完整 tool observation
- [X] T014 [P] 新建 `server/modules/ai/preference-store.ts`：按 `(userId, billId)` 读写/清空；`note` 超 **100** 字拒绝；默认 `concise`/`consumption`/`note=null`；禁止把整段聊天原文原样写入 `note`

**检查点**: 表可启动补齐；旧解析/年报能经 `generateText` 冒烟；chat-store/preference-store 可单测或脚本读写

---

## 阶段 3：用户故事 1 - 在账本内用悬浮助手只读问数（优先级：P1）🎯 MVP

**目标**: 四只读工具 + 受控 `streamText` + `POST /ai/chat` 问数主路径 + PC 右下角悬浮可提问并对照页面数字

**独立测试**: 账本内问汇总/明细/预算/年报各 ≥1 条，金额与页面一致且无写业务数据（quickstart 场景 A）

### 用户故事 1 的实现

- [X] T015 [P] [US1] 新建 `server/modules/ai/tools/list-transactions.ts`：AI SDK `tool()` 封装 `transaction.getList`；强制会话 `billId`；`viewerUserId` 固定登录用户；Schema 剥多余字段
- [X] T016 [P] [US1] 新建 `server/modules/ai/tools/get-overview-balance.ts`：封装 `overview.getBlance`；强制 `billId`；相对区间经 `relative-range.ts`
- [X] T017 [P] [US1] 新建 `server/modules/ai/tools/get-annual-report.ts`：封装 `overview.getAnnualReport`；自然年口径；禁止另算
- [X] T018 [P] [US1] 新建 `server/modules/ai/tools/get-budget-status.ts`：封装 `budget.getList`；强制 `billId`
- [X] T019 [US1] 新建 `server/modules/ai/tools/index.ts`：注册上述四工具；observation 截断后仅供 Loop 内存
- [X] T020 [US1] 新建 `server/modules/ai/agent-runtime.ts`：`streamText` + tools；`maxSteps ≤ 5`；整轮超时约 **60s**；系统提示只读/数字须来自工具/回答须 Markdown 且带时间范围；输出 UI Message Stream（见 [contracts/ai-chat.md](./contracts/ai-chat.md)）
- [X] T021 [US1] 新建 `server/modules/ai/chat-service.ts`：成员校验 → 若缺 `sessionId` 则本轮创建空会话（标题「新对话」）并固定写回目标为发起时 `billId`+`sessionId` → **须含规则快拒**（写操作/越权口吻：落库拒答、不计次；完整结构化意图分类可延至 US3）→ 占次 → 加载上下文 → 调 `agent-runtime` → 成功落库完整 MD；新会话 id 须经流 metadata/约定字段回传客户端；审计 `capability: 'chat'` 且**不落** prompt/正文
- [X] T022 [US1] 在 `server/modules/ai/router.ts` 注册 `POST /api/v1/ai/chat`：对齐 DefaultChatTransport；原文去空白后非空且 ≤**2000**；未配置/非成员/超长返回 JSON `ResModel`；成功问数返回 UI Message Stream；支持无 `sessionId` 时由服务端创建并回传
- [X] T023 [P] [US1] 新建 `frontend/src/components/assistant/api.ts`：至少实现 `POST /ai/chat/sessions` 创建会话（及可选 list）；不得留空实现导致无法拿到 `sessionId`（亦允许仅依赖 chat 缺省自动建会话，但客户端须能保存回传的 `sessionId`）
- [X] T024 [P] [US1] 新建 `frontend/src/components/assistant/assistant-markdown.ts`：对齐 `frontend/src/views/annual-report/narrative-render.ts` 的 markstream 安全选项
- [X] T025 [US1] 新建 `frontend/src/components/assistant/use-assistant-chat.ts`：`@ai-sdk/vue` `useChat` + `DefaultChatTransport` 指向 `/api/v1/ai/chat`；注入登录态、`billId`、`timezone`；首次提问前确保有 `sessionId`（先 `POST /sessions` 或接受服务端自动创建回传后本地保存）
- [X] T026 [US1] 新建 `frontend/src/components/assistant/AssistantFab.vue` 与 `AssistantThread.vue`：悬浮入口 + 输入发送 + 气泡区；仅有 `billId` 时由 Layout 挂载
- [X] T027 [US1] 在 `frontend/src/components/layout/Layout.vue` 以 `v-if="billId"` 挂载助手；**不改** `BillTab`、不加独立路由；账本列表/后台/登录不显示

**检查点**: PC 进入账本可悬浮提问四类问数，数字与页面一致（US1 MVP）。**说明**：本检查点含规则快拒，但完整结构化意图分类（跑题/追问白名单）在 US3 后才对齐契约终态；非正式对成员可见上线门禁。

---

## 阶段 4：用户故事 2 - 流式可读回答与失败不留半截成功气泡（优先级：P1）

**目标**: `submitted`→`streaming`→`ready`；Markdown 安全渲染；失败无半截成功气泡；历史 MD 一致

**独立测试**: 长答流式出字；注入失败后无半截成功气泡；刷新历史 MD 一致（quickstart 场景 A/失败注入）

### 用户故事 2 的实现

- [X] T028 [US2] 完善 `frontend/src/components/assistant/AssistantThread.vue`：按 `useChat` status 展示「正在查询…」/流式增量；网络正常时发送后 **10 秒内**须进入 `submitted` 或开始出字；助手 text 经 `assistant-markdown.ts` + markstream 渲染；不对用户展示 tool JSON；citations 有则展示、无则忽略
- [X] T029 [US2] 完善 `server/modules/ai/agent-runtime.ts` / `chat-service.ts`：流成功才写完整助手成功气泡；超时/步数用尽/上游失败写明确失败提示或仅提示且**不得**写半截成功内容；citations 可经 metadata 回传（不强制独立出处面板）
- [X] T030 [US2] 完善 `frontend/src/components/assistant/use-assistant-chat.ts`：error 态提示可重试；历史回放静态渲染完整 MD

**检查点**: 流式体验与失败语义可独立验收（US2）；含 SC-003 的 10s 进度感知抽检

---

## 阶段 5：用户故事 3 - 意图闸门：拒写、拒跑题、允许追问（优先级：P1）

**目标**: 规则快拒不计次但落库；结构化分类白名单；追问可进工具；欢迎文案

**独立测试**: 写操作/越权/闲聊/合法追问样例（quickstart 场景 B）

### 用户故事 3 的实现

- [X] T031 [US3] 新建/完善 `server/modules/ai/intent-gate.ts`：在 US1 已有规则快拒基础上，补全 ② `generateText`/结构化输出分类（温度约 0.1、不挂 tools），参考近 1～2 轮用户话；白名单校验 intent（规则快拒逻辑可抽到本模块统一维护）
- [X] T032 [US3] 接入 `server/modules/ai/chat-service.ts`：编排顺序对齐 [contracts/ai-chat.md](./contracts/ai-chat.md) **终态**（规则快拒 → 占次 → 意图分类 → 分支）；仅 `ask_*`/`followup` 进 Tool Loop；`reject_*` 固定中文拒答并落库；规则快拒落库不计次；至此才可作为对成员可见上线的闸门门禁
- [X] T033 [US3] 在 `frontend/src/components/assistant/AssistantThread.vue`（或 Fab 空态）展示欢迎说明大意：想查本账本花销、预算或年度数据，直接问我

**检查点**: 闸门与追问可独立验收（US3）

---

## 阶段 6：用户故事 4 - 会话历史、开启新对话与退出再进（优先级：P2）

**目标**: 历史分组、新对话、标题摘要、单会话确认软删（`isDel`）、退出再进、流式中切换写回原会话

**独立测试**: quickstart 场景 C

### 用户故事 4 的实现

- [X] T034 [US4] 在 `server/modules/ai/router.ts` 实现会话 API（见 [contracts/ai-chat-sessions.md](./contracts/ai-chat-sessions.md)）：`GET` 列表分组（今天/昨天/7 天内/30 天内）、`GET` 详情、`POST` 新建（标题「新对话」、超 50 软删最旧）、`DELETE` 软删（`isDel=true`）；均不计次；仅本人+成员
- [X] T035 [US4] 完善 `server/modules/ai/chat-store.ts` / `chat-service.ts`：首条用户消息后更新标题摘要；拒答/成功均落库；请求写回目标绑定发起时 `billId`+`sessionId`（澄清：切换不改写目标）
- [X] T036 [P] [US4] 新建 `frontend/src/components/assistant/AssistantHistory.vue`：分组列表、开启新对话、删除二次确认、点击切换会话加载消息
- [X] T037 [US4] 完善 `frontend/src/components/assistant/use-assistant-chat.ts`：分离「UI 当前 session」与「in-flight persist target」；允许流式中切换账本/会话；旧回合完成后只刷新/写入原会话；当前面板不混入旧流式正文；切换 `billId` 重载列表防串账

**检查点**: C2 会话体验可独立验收（US4）

---

## 阶段 7：用户故事 5 - 长期偏好可设置、可注入、可清空（优先级：P2）

**目标**: 面板编辑风格/侧重点/备注（≤100）；对话可设枚举偏好；注入系统提示；清空含备注；按账本隔离

**独立测试**: quickstart 场景 D

### 用户故事 5 的实现

- [X] T038 [US5] 在 `server/modules/ai/router.ts` 实现偏好 API（见 [contracts/ai-chat-preferences.md](./contracts/ai-chat-preferences.md)）：`GET`/`PUT`/`DELETE`；`note` 有内容时长度 **1～100**，超限拒绝；GET/PUT/DELETE 不计次
- [X] T039 [US5] 完善 `server/modules/ai/chat-service.ts` / `agent-runtime.ts`：问数前加载偏好注入系统提示；备注仅影响表述并忽略越权叮嘱（FR-010a）；处理 intent `set_preference`/`clear_preference`（改枚举/清空，不得把聊天原文原样写入 `note`）
- [X] T040 [P] [US5] 新建 `frontend/src/components/assistant/AssistantPrefs.vue`：编辑 `answerStyle`/`amountFocus`/`note`、清空偏好；超 100 字前端亦拦截
- [X] T041 [US5] 将 `AssistantPrefs.vue` 接入 `AssistantFab.vue` 面板；切换账本重载偏好，不串账本 A→B

**检查点**: C3 偏好可独立验收（US5）

---

## 阶段 8：用户故事 6 - 日额度、成员校验与既有智能能力兼容（优先级：P2）

**目标**: 计次口径对齐 FR-016；审计不落正文；旧解析/年报契约回归；Nginx 流式说明

**独立测试**: quickstart 场景 B/E 与失败注入

### 用户故事 6 的实现

- [X] T042 [US6] 核对并固化 `server/modules/ai/chat-service.ts` 计次：规则快拒不计次；进入意图分类后本轮 **1** 次（含跑题拒答、对话设偏好成功）；Tool Loop 多步不另占次；sessions/preferences 管理不计次；非成员拒绝不计次；复用 `acquireDailyQuota`
- [X] T043 [US6] 完善 `writeAiAudit` 调用：`capability: 'chat'`，可记 intent 元数据；确认审计表/日志**不含** prompt 与聊天正文
- [X] T044 [US6] 按 [contracts/legacy-ai-sdk-migration.md](./contracts/legacy-ai-sdk-migration.md) 回归 `parse-batch` / `parse-one` / `parse-image` / annual-narrative 成功与失败路径，对外形状与计次与迁移前一致
- [X] T045 [P] [US6] 在 `deploy/linux.md` 与/或 `deploy/windows.md` / `deploy/README.md` 增加 `/api/v1/ai/chat` 关闭 response buffering、超时 ≥60s 的说明

**检查点**: 额度与旧能力兼容可独立验收（US6）

---

## 阶段 9：打磨与横切

**目的**: 文档同步与全量手工验收

- [X] T046 [P] 更新 `docs/用户手册.md`：右下角助手、流式回答、历史/新对话/删除、偏好与备注/清空、只答本账本、日额度
- [X] T047 [P] 更新 `docs/记亿由薪 · AI _ Agent 可落地方案.md`：勾选 C1/C2/C3；底座改为 AI SDK；入口为悬浮；修订记录升版
- [X] T048 按 [quickstart.md](./quickstart.md) 跑通场景 A～F 与失败注入；抽检 SC-003（发送后 **10s 内**有进度、整轮约 **60s** 内结束或超时提示）；修复阻断项
- [X] T049 清理无用导出/死代码；确认 H5/小程序/官网未误加助手入口；确认未改 `BillTab`

## 阶段 10：多会话并发（2026-12-13 追加）

**目的**: 同一账本内多个会话可同时回答，删除/切账本不再残留或空转

- [X] T050 前端改为会话级 Chat 实例注册表：`sid → { chat, createdAt, finished }`，transport 创建时固化 `billId`/`sessionId`，移除全局 `inFlightSessionId`
- [X] T051 面板消息按当前 `sessionId` 从实例或历史缓存取；新建实例用后端历史做 `messages` 种子，保证多轮上下文
- [X] T052 同会话串行（输入禁用 + `sendUserText` 兜底拦截），跨会话并发；历史列表加「回答中」脉动圆点
- [X] T053 删除会话/切账本时 `stop()` 实例并清缓冲与历史缓存；切账本销毁全部实例
- [X] T054 后端 `runAskStream` 支持 `clientSignal`，`req.on('close')` 时中止上游；新增审计类别 `aborted`，客户端断开不写失败文案
- [X] T055 更新 `contracts/ui-pc-assistant.md`、`spec.md`（FR-012d / US4 4b、4c）、`docs/用户手册.md`、方案文档 v2.7；审计 `aborted` 记入本切片 data-model，**不改** `specs/021-ai-client-foundation/`
- [X] T056 真机回归：`checklists/regression-multi-session.md` 验收轮，基线 4 红灯全部转绿，3.2 修复


## 阶段 11：切账本续跑 + 停止按钮（2026-12-13 追加）

**目的**: 切走 ≠ 放弃——切账本不再中止；真正的「不要了」由停止按钮/删除显式中止

- [X] T057 前端切账本改为 detach：在跑实例转入 `detached` 后台跑完，回到该账本领回直播；`onFinish` 加账本守卫，禁止旧账本结果刷进当前列表
- [X] T058 新增 `POST /api/v1/ai/chat/abort` 与 `active-streams` 注册表（userId|billId|sessionId → AbortController），中止原因区分 `user_abort` / `client_closed`
- [X] T059 停止按钮：发送键在 busy 时切为「停止」，点击 `stop()` + 调中止接口；已生成部分正文落库并标注「已停止生成」；停止后审计记 `aborted`
- [X] T060 同步 `spec.md`（4d/4e、FR-012e）、`contracts/ui-pc-assistant.md`、`docs/用户手册.md`
- [X] T061 真机验证：停止立即生效（审计 `aborted` 13.9s）且保留部分正文；切走后审计为 33s 成功（非 aborted），回来可见完整答案；删除会话中止因 ✕ 点不中未实点

**检查点**: 切账本不再中止、停止按钮可用（已真机验证）；3.1'/2.1' 因自动化 hover 限制待人工补点

**检查点**: 1.2 / 1.3 / 1.4 / 3.2 / 4.3 由红转绿；3.3 待人工补点；服务端显式 abort 接口列为后续

**检查点**: 交付门禁（含 SC-008 文档）通过

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞**全部用户故事
- **用户故事（阶段 3～8）**: 均依赖基础能力；建议顺序 US1 → US2 → US3 → US4 → US5 → US6（流式/闸门紧挨问数主路径）
- **打磨（阶段 9）**: 依赖所需用户故事均已完成

### 用户故事依赖

- **US1（P1）**: 基础完成后即可——MVP
- **US2（P1）**: 依赖 US1 的 chat/UI 骨架
- **US3（P1）**: 依赖 US1 的 `chat-service`；可与 US2 部分并行（后端闸门 vs 前端渲染）
- **US4（P2）**: 依赖 US1 落库与面板；写回语义依赖 US2 流式生命周期
- **US5（P2）**: 依赖基础 `preference-store` 与 US1 运行时注入点；可与 US4 并行（不同文件）
- **US6（P2）**: 依赖 chat 计次路径与阶段 2 旧能力迁移；回归宜在主路径稳定后

### 并行机会

- T001∥T002∥T003；T008∥T009；T015～T018；T023∥T024；T036∥偏好前端 T040；T046∥T047∥T045

---

## 并行示例：用户故事 1

```bash
# 同时实现四只读工具：
任务: T015 list-transactions.ts
任务: T016 get-overview-balance.ts
任务: T017 get-annual-report.ts
任务: T018 get-budget-status.ts

# 同时准备前端辅助：
任务: T023 api.ts
任务: T024 assistant-markdown.ts
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1～2  
2. 完成阶段 3：US1（工具 + runtime + chat + 悬浮可问）  
3. **停下来验收** quickstart 场景 A  
4. 再叠加 US2/US3 使闸门与流式达标  

### 增量交付

1. 准备 + 基础 → SDK 与表就绪、旧能力已迁  
2. US1 → 可演示只读问数（MVP）  
3. US2 + US3 → 流式与闸门  
4. US4 + US5 → 会话与偏好  
5. US6 + 打磨 → 额度/回归/文档，一体上线  

### 建议 MVP 范围

**US1 仅**：能在账本内悬浮提问四类只读问题并得到同源数字。闸门/历史/偏好可随后增量，但对成员可见上线须 C1–C3 齐备。

---

## 备注

- [P] = 不同文件、无未完成依赖  
- 软删字段统一 **`isDel`**（非 `deletedAt`）  
- `sessionId`：缺省时服务端本轮创建并回传；客户端须持久化回传 id（T021/T022/T025）  
- US1 检查点含规则快拒，但结构化意图分类须至 US3 才对齐契约终态  
- 偏好 `note` 上限 **100** 字；提问原文上限 **2000** 字；会话上限 **50**/账本；列表约 **30** 天；上下文近 **10** 轮；`maxSteps ≤ 5`；进度感知 **10s**；整轮约 **60s**  
- 每完成一个任务或逻辑组即提交  
- 可在检查点按 [quickstart.md](./quickstart.md) 独立验收  

---

## Phase 12: Convergence

**目的**: 对照 spec / plan / 已完成任务收口仍未满足的实现与文档缺口

- [X] T062 删除会话改为先 `stop()` + `POST /api/v1/ai/chat/abort` 再软删；`DELETE /chat/sessions/:sessionId` 服务端同步调用 `abortActiveStream`，避免删后仍向上游生成 per FR-012d (partial)
- [X] T063 修正方案文档摘要/v2.7 修订记录与 `contracts/ui-pc-assistant.md` 中「切账本即中止」的过时表述，使之与 FR-012d、用户手册「来回切换不打断」及 detach 实现一致（切账本续跑，仅停止/删除中止） per FR-021 (contradicts)
- [X] T064 停止生成后在当前直播气泡末尾立即标注「已停止生成」，并保证 `finishAborted` 落库与紧接着的新提问不乱序 per FR-012e (partial)
