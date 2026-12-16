# 任务列表：PC 运营后台信息架构升级

**输入**: `/specs/040-pc-admin-ops/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)、[spec.md](./spec.md)、[research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)  
**测试**: 规格无强制自动化门禁；验收按 [quickstart.md](./quickstart.md) 手工冒烟（本列表不写单测任务）

**组织方式**: 按用户故事分组，以便每个故事可独立实现与测试。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1～US4）
- 描述中含确切文件路径

## 路径约定

- 后端：`server/`
- 电脑：`frontend/src/views/admin/`
- 手册：`docs/`
- 不改：`mobile-h5/`、`miniapp/`、`website/`

---

## 阶段 1：准备（共享基础设施）

**目的**: 表定义与迁移落地，不新增 npm 包

- [x] T001 确认不新增 npm 依赖、不改登录成功 JSON 形状；在 `server/database/schema/`、`server/utils/ops-record.ts`、`server/http/client-channel.ts`、`server/modules/admin/` 预留将新增文件的落点（可先空导出）
- [x] T002 [P] 新建 `server/database/schema/security-event.ts`：表 `security_events` 注释「安全事件表」；列 `id` CHAR(36) PK、`created_at` BIGINT NOT NULL（毫秒）、`action` VARCHAR(32) NOT NULL、`outcome` VARCHAR(16) NOT NULL（仅 `success`/`error`）、`login_name` VARCHAR(64) 可空、`user_id` CHAR(36) 可空、`channel` VARCHAR(16) NOT NULL（仅 `pc`/`h5`/`miniapp`/`unknown`）、`source` VARCHAR(128) NOT NULL、`detail` VARCHAR(128) 可空；索引 `(created_at)`、`(user_id, created_at)`、`(action, created_at)`、`(login_name, created_at)`；禁止密码/openid/token/滑块列
- [x] T003 [P] 新建 `server/database/schema/action-log.ts`：表 `action_logs` 注释「操作记录表」；列 `id` CHAR(36) PK、`created_at` BIGINT NOT NULL、`scope` VARCHAR(16) NOT NULL（仅 `admin`/`bill`）、`action` VARCHAR(32) NOT NULL、`actor_user_id` CHAR(36) NOT NULL、`bill_id` CHAR(36) 可空、`target_user_id` CHAR(36) 可空、`target_kind` VARCHAR(16) 可空、`target_id` VARCHAR(32) 可空、`summary` VARCHAR(256) 可空；索引 `(created_at)`、`(scope, created_at)`、`(bill_id, created_at)`
- [x] T004 [P] 修改 `server/database/schema/ai-audit.ts`：增加可空 `intent` VARCHAR(64)；既有列与索引不得删改
- [x] T005 修改 `server/database/schema/index.ts` 导出 `securityEvents`、`actionLogs`；确认 `aiCallAudits` 仍导出
- [x] T006 新增 `server/database/migrations/0002_admin_ops.sql` 与 `0002_admin_ops.down.sql`（建/删两表、给 `ai_call_audits` 加/删 `intent`），并在 `server/database/migrations/meta/_journal.json` 登记；`when` 必须大于 `0001_ai_chat` 的 1797200000000；down 须可回滚

**检查点**: `pnpm typecheck`（server）能解析新 schema；尚未要求启动写库

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 写入封装与端推断就绪；任意故事往登录/管理路由挂钩子前必须完成

**⚠️ 关键**: 本阶段完成前，不得开始用户故事的路由接入

- [x] T007 [P] 新建 `server/http/client-channel.ts`：从 User-Agent / Referer / Origin 尽力返回 `pc`/`h5`/`miniapp`，否则 `unknown`；不新增必填请求头、不改三端登录契约
- [x] T008 新建 `server/utils/ops-record.ts`：导出 `writeSecurityEvent`、`writeActionLog`；对齐 `server/utils/ai/audit.ts`——先打 `[security-event]`/`[action-log]` JSON，再异步入库；失败只 `console.error`，**不得**抛给调用方；`action` 仅允许 [research.md](./research.md) 第 3 节与 `action_logs` 枚举；`source` 用 `readClientSource` 原文；禁止写入密码、openid、token、prompt、密钥
- [x] T009 在 `server/modules/admin/types.ts` 追加 Overview 三字段、安全事件列表入参/行（含 `beginDate`/`endDate`/`range`/`action`/`outcome`/`keyword`/`userId`）、操作记录列表入参/行（`scope` 缺省 `admin`）、审计扩展筛选（`capability`/`errorCategory`/`result`/`billKeyword`/`userId`/`beginDate`/`endDate`/`range`/`intent`）、用户详情 `recentSecurity` 与 `recentAi.billName`、账本详情 `memberEvents`；023 已有字段不得改名删除

**检查点**: 可在 Node 侧调用写入函数且模拟入库失败时调用方仍 resolve；类型能被后续服务 import

---

## 阶段 3：用户故事 1 - 查看安全事件与总览告警（优先级：P1）🎯 MVP

**目标**: 登录相关事件可检索；总览展示东八区今日失败（仅 `password_mismatch`）、今日暂停（仅 `login_paused`）、在跑助手路数；点数字跳到已筛选的安全事件列表

**独立测试**: 连续输错密码直至暂停后，管理员总览数字可对上，点失败只看到密码不匹配，点暂停只看到暂停开始；暂停期内再登录有「已暂停拒绝」且不增加今日失败。见 [quickstart.md](./quickstart.md) 场景 A

### 用户故事 1 的实现

- [x] T010 [US1] 在 `server/modules/auth/router.ts` 的 `POST /login`：滑块通过后密码不匹配写 `password_mismatch`/`error`；成功写 `login_password`/`success`；暂停拒绝写 `login_paused_reject`/`error`。滑块失败与用户名格式错误**不写**。写入失败不得改变现网 `message`。来源过频写入见 T013
- [x] T011 [US1] 在 `server/modules/auth/limit.ts`：达到失败上限写入暂停 Key 的同一路径调用 `writeSecurityEvent`，`action=login_paused`、`outcome=error`；暂停到期不写解除事件
- [x] T012 [US1] 在 `server/modules/auth/router.ts` 为 `POST /wxBind` 接入与 T010 相同的密码不匹配（计入今日失败）、成功（`wechat_bind`）、暂停拒绝；其它绑定失败写 `wechat_bind_error`（**不**计入今日失败）。来源过频写入见 T013
- [x] T013 [US1] 在 `server/modules/auth/router.ts`：凡现网 `sourceHit.over` 均写 `source_rate_limited`/`error`（不计入今日失败）——`POST /login`、`/register`、`/wxBind`、`/wxRegister` 的 `detail=pwd`；`GET /captcha` 的 `detail=cap`；`POST /wxLogin` 的 `detail=wx`。`POST /wxLogin` 成功写 `login_wechat`/`success`；需要绑定写 `wechat_need_bind`/`error`。注册/开户成功**不写**安全事件
- [x] T014 [US1] 在 `server/modules/auth/router.ts` 的 `POST /logout` 写 `logout`/`success`；在 `server/modules/auth/service.ts` 改密吊销成功写 `tokens_revoked`/`success`（logout 路径只写 `logout`，改密路径只写 `tokens_revoked`）
- [x] T015 [US1] 新建 `server/modules/admin/security-event-service.ts`：`listSecurityEvents` 按 `createdAt` 倒序分页（page 从 1，默认 20，上限 100）；缺省 `beginDate`/`endDate` 为东八区今日；`range=7|30` 时忽略 `beginDate`/`endDate` 并用 `shanghaiRange`；可筛 `action`/`outcome`/`keyword`（loginName 或用户名/昵称）/`userId`；行含 `source` 原文；不得返回密码/openid/token
- [x] T016 [US1] 修改 `server/modules/admin/overview-service.ts`：追加 `todayLoginFailCount`（今日 `password_mismatch`）、`todayPauseCount`（今日 `login_paused`）、`activeStreamCount`（调用 `server/modules/ai/active-streams.ts` 的 `activeStreamCount()`）；不得把过频、滑块错误、微信需绑定计入失败；既有 `range=7|30` 趋势不得改成自定义起止
- [x] T017 [US1] 修改 `server/modules/admin/router.ts`：`GET /security-events` 走 `requireAdmin`；`GET /overview` 成功体追加 T016 三字段；非管理员 `data` 为 null 且不含来源地址
- [x] T018 [US1] 修改 `frontend/src/views/admin/api.ts` 增加 `getAdminSecurityEvents`；修改 `frontend/src/views/admin/Admin.vue`：侧栏增加「安全事件」；provide 跳转载荷（目标 Tab + `action` + 今日窗口）
- [x] T019 [US1] 新建 `frontend/src/views/admin/SecurityEventsPanel.vue`：时间（默认今日，可近 7/30 或 `beginDate`/`endDate`）、种类、结果、关键词、分页；展示来源地址；无密码
- [x] T020 [US1] 修改 `frontend/src/views/admin/OverviewPanel.vue`：展示今日失败、今日暂停、在跑 AI 流；点击失败跳转 `action=password_mismatch`，点击暂停跳转 `action=login_paused`，均带今日窗口

**检查点**: quickstart 场景 A 可走通；普通账号请求安全事件被拒

---

## 阶段 4：用户故事 2 - 按能力与日期排查 AI 调用（优先级：P1）

**目标**: 审计可按能力、错误分类、账本、日期、用户筛选；`aborted` 显示「已停止」；chat 展示 intent；导出 CSV 上限 5000 且截断必提示；用户详情最近 AI 显示账本名并可跳转

**独立测试**: 一次 chat 问数、一次停止、按能力与「已停止」能找到；导出无 prompt。见 quickstart 场景 B

### 用户故事 2 的实现

- [x] T021 [P] [US2] 修改 `server/utils/ai/audit.ts`：`AiAuditEntry` 增加可选 `intent`（VARCHAR 语义，最长 64）；入库写 `intent` 可空；仍禁止 prompt/正文/密钥；无账本仍不入库
- [x] T022 [US2] 修改 `server/modules/ai/chat-service.ts`：已完成意图分类（含规则快拒白名单 intent）时把 `intent` 传入 `writeAiAudit`；可保留 `[ai-audit-intent]` 控制台行
- [x] T023 [US2] 修改 `server/modules/admin/audit-list-service.ts`：追加筛选 `capability`、`errorCategory`、`result`（`aborted`=`error_category=aborted`；`error`=失败且不是 aborted；`success`=成功）、`billKeyword`、`userId`、`beginDate`/`endDate`、`range=7|30`；列表项追加 `intent`；023 的 `outcome` 参数行为保持（`error` 含 aborted）
- [x] T024 [US2] 在 `server/modules/admin/router.ts` 增加 `GET /ai-audits/export`：筛选同列表、忽略分页；`text/csv; charset=utf-8`，`Content-Disposition: attachment; filename="ai-audits.csv"`；最多 **5000** 行按 `createdAt` 倒序；命中总数大于 5000 时设 `X-Export-Truncated: 1` 与 `X-Export-Total`；鉴权失败仍 JSON `ResModel`；CSV 不得含 prompt/密钥
- [x] T025 [US2] 修改 `frontend/src/views/admin/AiAuditsPanel.vue` 与 `api.ts`：能力、错误分类、「已停止」、账本关键词、日期/`range`、导出；`errorCategory===aborted` 结果显示「已停止」不得显示「失败」；根据截断响应头提示，不得静默少导
- [x] T026 [US2] 修改 `server/modules/admin/user-service.ts` 与 `frontend/src/views/admin/UsersPanel.vue`：`recentAi` 每项补 `billName`；点击跳到 AI 审计并带上该 `userId`

**检查点**: quickstart 场景 B；总览成功率分母仍包含 aborted

---

## 阶段 5：用户故事 3 - 追溯管理操作（优先级：P2）

**目标**: 默认类型增改删与密钥轮换成功后可在「管理操作」按时间找到；改名摘要含旧名与新名；无密钥；上线前不回灌

**独立测试**: 新增、改名、软删各一条默认类型后三条可区分。见 quickstart 场景 C

### 用户故事 3 的实现

- [x] T027 [US3] 修改 `server/modules/admin/catalog-defaults-service.ts`：增/改/删**成功后** `writeActionLog`，`scope=admin`，action 分别为 `catalog_create`/`catalog_rename`/`catalog_delete`；`target_kind`/`target_id` 必填；改名 `summary` 须含旧名与新名（长度 ≤256）；失败路径不写
- [x] T028 [US3] 修改 `server/modules/auth/service.ts` 的 `updateEncryptionKey`：轮换成功写 `encryption_rotate`，`summary` 短句且**不得**含密钥
- [x] T029 [US3] 新建 `server/modules/admin/action-log-service.ts`：`listActionLogs`，`scope` 缺省 `admin`；可筛 `action`/`billId`/`beginDate`/`endDate`/`range`；分页同安全事件；按 `createdAt` 倒序
- [x] T030 [US3] 修改 `server/modules/admin/router.ts` 增加 `GET /action-logs`（`requireAdmin`）；修改 `frontend/src/views/admin/api.ts`、`Admin.vue` 侧栏「管理操作」；新建 `frontend/src/views/admin/ActionLogsPanel.vue` 默认 `scope=admin`

**检查点**: quickstart 场景 C；列表无密钥

---

## 阶段 6：用户故事 4 - 账本成员时间线与用户最近安全事件（优先级：P3）

**目标**: 上线后新建账本时间线有「创建」（不得写成「加入」）；加入/退出/移除可追溯；用户详情「最近安全事件」最多 10 条可跳转；后台无移除成员按钮

**独立测试**: 新建账本见「创建」，再加入/退出见后续记录。见 quickstart 场景 D

### 用户故事 4 的实现

- [x] T031 [US4] 修改 `server/modules/bill/service.ts`：`createBill` 成功写 `scope=bill` `action=member_create`（界面文案「创建」）；`joinBill` 成功写 `member_join`；`quitBill` 成功写 `member_quit`；`removePerson` 成功写 `member_remove`；`bill_id` 必填；`actor_user_id`/`target_user_id` 按操作者与对象填；上线前已有账本**不得**补写 `member_create`
- [x] T032 [US4] 修改 `server/modules/admin/bill-admin-service.ts` 与 `router.ts`：账本详情追加 `memberEvents`（该 `billId` 且 `scope=bill`，倒序，一次返回该账本全部记录，不设 50 条上限）；不得返回流水正文；不得新增管理员移除成员写接口
- [x] T033 [US4] 修改 `server/modules/admin/user-service.ts`：`recentSecurity` 为 `user_id` 匹配的安全事件倒序最多 **10** 条；`user_id` 为空的过频不得出现
- [x] T034 [US4] 修改 `frontend/src/views/admin/BillsPanel.vue`：详情展示成员时间线，`member_create` 显示「创建」而非「加入」；无「移除成员」按钮
- [x] T035 [US4] 修改 `frontend/src/views/admin/UsersPanel.vue`：板块标题「最近安全事件」（含成功/失败/暂停/绑定）；跳转安全事件并带上该 `userId`

**检查点**: quickstart 场景 D；SC-006

---

## 阶段 7：打磨与横切

**目的**: 手册与零回归

- [x] T036 [P] 更新 `docs/用户手册.md` 第 17 节：新入口、总览三数字、审计筛选与「已停止」、管理操作、成员时间线、「最近安全事件」；写明不做用户侧最近登录、手工解锁、访问日志页、解绑
- [x] T037 在 `server/` 执行 `pnpm typecheck`；确认未改 `mobile-h5/`、`miniapp/`、`website/` 管理入口
- [x] T038 按 [quickstart.md](./quickstart.md) 场景 A–E 手工验收（含可选写入失败抽检）

**检查点**: SC-008 零回归；手册与界面一致

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞**全部用户故事
- **用户故事（阶段 3+）**: 均依赖基础能力完成
  - US1 与 US2 均为 P1，建议先 US1（总览跳转与写入是审计页的运营入口）
  - US3 / US4 不依赖彼此，依赖 T008 写入封装
- **打磨（阶段 7）**: 依赖所需用户故事均已完成

### 用户故事依赖

- **用户故事 1（P1）**: 基础能力完成后即可开始——MVP
- **用户故事 2（P1）**: 基础能力完成后即可开始；与 US1 共享 `Admin.vue` provide，合并时注意冲突
- **用户故事 3（P2）**: 依赖 T008；不依赖安全事件列表
- **用户故事 4（P3）**: 依赖 T008 与安全事件表（最近安全事件读 `security_events`）；建议 US1 写入钩子完成后再做用户详情

### 每个用户故事内部

- 先 schema/写入，再列表服务，再路由，再 PC 页
- 本故事完成后再进入下一优先级（US1 验收后再 US2 亦可）

### 并行机会

- T002 / T003 / T004 可并行
- T007 与 T009 可并行（T008 依赖 T002/T003）
- T010～T014 写入点可按文件串行（同改 `router.ts` 不宜并行）
- US3 与 US4 在 T008 完成后可两人并行（不同文件：catalog vs bill）

---

## 并行示例：准备阶段

```bash
# 同时写两张新表 schema：
任务: T002 server/database/schema/security-event.ts
任务: T003 server/database/schema/action-log.ts
任务: T004 server/database/schema/ai-audit.ts intent 列
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1：准备（迁移）
2. 完成阶段 2：写入封装
3. 完成阶段 3：安全事件 + 总览数字与跳转
4. **停下来验收** quickstart 场景 A
5. 若就绪可演示「登不上能在后台查到」

### 增量交付

1. 准备 + 基础 → 可写库
2. US1 → 安全事件 MVP
3. US2 → AI 审计增强
4. US3 → 管理操作
5. US4 → 成员时间线与用户详情
6. 打磨手册与 typecheck

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- 时间筛选字段统一为 `beginDate`/`endDate`（毫秒），与流水/概览一致；禁止再用 `from`/`to`
- 今日失败只计 `password_mismatch`（含 `wxBind` 输错密码）
- 来源过频：现网全部 `sourceHit.over` 都写（login/register/wxBind/wxRegister/`captcha`/`wxLogin`），`detail` 为 `pwd`/`cap`/`wx`
- 「管理操作」与「成员变更」共用 `action_logs`（`scope=admin|bill`）
- `member_create` 界面必须是「创建」
- 每完成一个任务或逻辑组即提交
- 可在 US1 检查点停下独立验收

---

## Phase 8: Convergence

- [x] T039 撤回 `website/app/pages/privacy.vue` 中本功能未点名的「运营查看」段落，使官网回到规格改动端之外的原文 per Constitution II (contradicts)
