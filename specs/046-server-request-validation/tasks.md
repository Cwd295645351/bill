# 任务列表：后端全模块请求参数统一校验

**输入**: `/specs/046-server-request-validation/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)（必须）、[spec.md](./spec.md)（用户故事必须）  
**测试**: 规格无强制自动化门禁；用 `specs/046-server-request-validation/baseline/` 下的轻量接口基线脚本做改造前后对照，配合 `pnpm --dir server typecheck` 与三端手工抽测

**组织方式**: 按实现阶段分组（基线 → 公共底座 → 按风险由低到高逐模块接入 → 收尾对照验收），每个阶段结束都有检查点。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1 合法请求兼容、US2 非法入参拦截与统一文案、US3 顺序敏感接口）
- 描述中含确切文件路径

## 路径约定

- 后端：`server/`
- 本功能文档与基线：`specs/046-server-request-validation/`
- 客户端 `frontend/`、`mobile-h5/`、`miniapp/` 只用于核对提示展示，不改代码
- 全程保持 `dev` 分支，不切换分支，不改 `.specify/feature.json`

---

## 阶段 0：基线（改造前录制）

**目的**: 在任何代码改动前，录制 10 个模块关键接口的现状，作为等价性对照依据

- [x] T001 确认起点：`git -C E:\bill branch --show-current` 为 `dev`；记录 `git status --short`（现有未跟踪的 `server/server.zip` 不属于本切片，不动）；确认 `server/package.json` 已含 `zod@^4.6.7`
- [x] T002 在 `specs/046-server-request-validation/baseline/cases.json` 整理用例清单：每个接受入参的接口至少包含合法请求、缺必填、错误类型（对象/数组/数字）、边界值（`0`、空字符串、越界分页）四类；覆盖三端传参习惯（小程序删除类接口走查询串、数字形态编号、文本形态金额、计划 `priority` 为数字）
- [x] T003 在 `specs/046-server-request-validation/baseline/record.mjs` 编写 Node ≥24 原生脚本（`fetch`）：按用例请求本机后端，记录 HTTP 状态码、`retCode`、`message`、`data` 结构摘要；导出与 CSV 接口记录 `Content-Type`；签名文件接口记录 403
- [x] T004 启动改造前的后端，执行 `node specs/046-server-request-validation/baseline/record.mjs --out specs/046-server-request-validation/baseline/before.json`，保存改造前结果；特别记录 `GET /api/v1/bill` 缺 `id` 当前返回 `retCode: 0`
- [x] T005 [P] 在 `specs/046-server-request-validation/baseline/client-messages.md` 记录客户端关键词匹配点，作为文案保留依据：`mobile-h5/src/views/join/JoinView.tsx`（失效 / 密钥 / 不正确 / 无效 / 不存在）、`miniapp/miniprogram/pages/join/index.ts` 与 `miniapp/miniprogram/pages/mine/index.ts`（失效）、`miniapp/miniprogram/pages/bind/index.ts`（凭证 / 账号已创建）

**检查点**: `before.json` 覆盖 10 个模块；`pnpm --dir server typecheck` 在改造前通过，作为类型基线

---

## 阶段 1：公共底座（阻塞性前置）

**目的**: 建立统一校验入口，不改动任何现有路由

**⚠️ 关键**: 本阶段完成前，不得开始各模块接入

- [x] T006 新建 `server/http/validate/common.ts`：统一文案常量（`账本id不能为空`、`id不能为空`、`年份不能为空`、`年份不正确`、`时区不正确` 等）与公共原子 Schema（`idSchema`、`billIdSchema`、`requiredTextSchema`、`yearSchema`、`timestampSchema`、`moneyLikeSchema`、`pageSchema` / `pageSizeSchema`、`boolStringSchema`、`timezoneSchema`、`commaIdsSchema`），复用 `server/utils/dateUtil.ts` 的 `toTimestamp` 与 `server/utils/timezone.ts` 的 `resolveTimeZone`
- [x] T007 新建 `server/http/validate/parse.ts`：`parseOrFail(ctx, schema, input)`，失败时 `ctx.body = new ResModel(null, 首条中文提示, 'error')` 并返回 `null`；按字段声明顺序挑选首条错误；非中文的默认错误替换为字段统一提示
- [x] T008 新建 `server/http/validate/middleware.ts`：`validate({ body, query, params, xss })`，按选项先对原本清洗的入参执行 `server/utils/xss.ts` 的 `xssData`，再调用与 T007 相同的解析与错误写出逻辑，失败不调用 `next`；`validated(ctx, schemas)` 返回带 `z.output` 类型的结果
- [x] T009 [P] 新建 `server/http/validate/upload.ts`：从 `ctx.request.files.file` 读取文件，同名多份取首项；不改变 `server/app.ts` 中上传总大小超限的 HTTP 200 + `retCode: 1` 提示
- [x] T010 新建 `server/http/validate/index.ts` 统一导出；在 `server/` 执行 `pnpm typecheck`
- [x] T011 用 `node:test` 验证底座（已落盘至 `server/test/http/validate.test.ts` 及 `server/test/modules/*.test.ts` 全模块单测与路由回归测试，通过 `pnpm --dir server test` 运行）：`z.looseObject` 保留额外字段、`""` 不被转成 `0`、数字编号被接受、错误顺序与中文兜底、失败响应为 HTTP 200 + `retCode: 1`

**检查点**: 底座类型检查与自测通过；现有路由行为完全未变（重跑基线与 `before.json` 一致）

---

## 阶段 2：低风险模块 plan / budget / bill / catalog

**目标**: 跑通 `validate` 中间件范式，交付 US1、US2 在这 4 个模块的行为，并落地 FR-011 与 FR-012

**独立测试**: 重跑这 4 个模块的基线用例，除批准的状态与文案差异外与 `before.json` 一致

- [x] T012 [P] [US1] 新建 `server/modules/plan/schema.ts`：列表、新增、编辑、删除的 Schema；`priority` 接受数字或字符串并复刻「`0`、`''`、缺失视为空」
- [x] T013 [US1] 改造 `server/modules/plan/router.ts`：4 个接口挂 `validate`，新增/编辑保持 `xss: true`，删除保持不清洗；删除被替代的手写判空（依赖 T012）
- [x] T014 [P] [US2] 新建 `server/modules/budget/schema.ts`：`GET /list` 的 `date` 为 4 位年份，缺失提示「年份不能为空」、格式错误提示「年份不正确」；新增、编辑、删除保持原判断顺序与 `money` 为 `0` 的判定
- [x] T015 [US2] 改造 `server/modules/budget/router.ts`：4 个接口挂 `validate`，保持 `xssData`；`DELETE` 查询串 `date` 仍转数字；业务校验留在 `server/modules/budget/service.ts`（依赖 T014）
- [x] T016 [P] [US2] 新建 `server/modules/bill/schema.ts`：新建、改名、详情、删除、邀请、加入、退出的 Schema；名称正则 `/^[\u4E00-\u9FA5A-Za-z0-9_]{3,10}$/`；加入保留「邀请码不能为空」
- [x] T017 [US2] 改造 `server/modules/bill/router.ts`：除 `GET /list` 外挂 `validate`；`GET /` 缺 `id` 改为 `retCode: 1` +「id不能为空」；`POST /quit` 保留 `operatorId` 缺失「请先登录」与退出/移人分支（依赖 T016）
- [x] T018 [P] [US2] 新建 `server/modules/catalog/schema.ts`：15 个接口的 Schema；名称先判字符串再 trim；「缺少账本ID」统一为「账本id不能为空」；「参数不完整」按 [plan.md](./plan.md) 对照表拆为具体字段提示
- [x] T019 [US2] 改造 `server/modules/catalog/router.ts`：15 个接口挂 `validate`，不新增清洗；确认名称传数字或对象时返回业务错误而非服务端异常（依赖 T018）

**检查点**: `pnpm --dir server typecheck` 通过；`node specs/046-server-request-validation/baseline/record.mjs --compare specs/046-server-request-validation/baseline/before.json --modules plan,budget,bill,catalog` 只出现批准的差异；H5 与小程序加入账本的错误提示映射不变

---

## 阶段 3：核心业务 transaction / overview

**目标**: 覆盖记账与概览的分页归一化、时间解析、归属人列表与导出/上传

**独立测试**: 重跑这两个模块基线，分页、类型兜底、时间范围结果与改造前一致

- [x] T020 [P] [US1] 新建 `server/modules/transaction/schema.ts`：`POST /list` 的分页、`type`、`rangeMoney` 归一化用 `.transform` 复刻；新增、编辑、删除、批量、本月概况、导出、上传照片、导入的 Schema；批量 1～100 条与首项 `billId` 判断保持顺序
- [x] T021 [US1] 改造 `server/modules/transaction/router.ts`：除 `GET /image/file` 外挂 `validate`；上传照片缺 `billId` 提示统一为「账本id不能为空」，缺文件保留「照片没有保存成功」；导入缺文件保留「导入失败」；`POST /export` 的 xlsx 输出不变；批量逐项 `xssData` 保留（依赖 T020）
- [x] T022 [P] [US2] 新建 `server/modules/overview/schema.ts`：复用 `timestampSchema`、`timezoneSchema`、`commaIdsSchema`；`settlement` 与 `mobile` 的 `cumulativeIncome` 规则分别复刻；`annual-report` 复用 `isValidReportYear`
- [x] T023 [US2] 改造 `server/modules/overview/router.ts`：6 个接口挂 `validate`，不新增清洗；五处「账本id不能未空」统一为「账本id不能为空」（依赖 T022）

**检查点**: `pnpm --dir server typecheck` 通过；两模块基线对照只出现文案统一差异；`POST /transaction/export` 仍返回 xlsx

---

## 阶段 4：asset / admin

**目标**: 覆盖接口最多的资产模块，以及须先鉴权的管理后台

**独立测试**: 资产各子域合法请求与改造前一致；非管理员带缺参请求仍先得到权限拒绝

- [x] T024 [P] [US1] 新建 `server/modules/asset/schema.ts`（必要时拆为 `server/modules/asset/schema/` 下按子域的文件）：成员、资产、盘点、统计、汇率、对账、养老的入参格式校验；请求体编号接受数字或文本
- [x] T025 [US1] 改造 `server/modules/asset/router.ts`：在不改变 `guard` 顺序与 `billIdOfMember` / `billIdOfAsset` / `billIdOfRecord` 反查的前提下接入校验；`GET /records` 不传分页返回全量、`trend` 兜底、`retire-plan` 归一化仍由 service 处理（依赖 T024）
- [x] T026 [P] [US3] 新建 `server/modules/admin/schema.ts`：`range`、关键词、`includeDeleted`、时间窗、分页、路径参数 `:id` / `:kind`、默认分类 `kind` 与 `name` 的 Schema；分页保持 service `pageParams` 的归一
- [x] T027 [US3] 改造 `server/modules/admin/router.ts`：13 个接口在 `requireAdmin(ctx)` 返回通过之后调用 `parseOrFail`；`GET /ai-audits/export` 的 CSV 与截断响应头不变（依赖 T026）

**检查点**: `pnpm --dir server typecheck` 通过；资产基线对照一致；非管理员访问任一 `/api/v1/admin/*` 且缺参时，响应仍为权限拒绝

---

## 阶段 5：高风险模块 auth / ai

**目标**: 在频控、暂停、审计、额度编排不变的前提下接入统一校验

**独立测试**: 登录类接口来源过频时提交错误参数仍先返回频控提示；智能解析缺账本仍写既有审计且不扣每日额度

- [x] T028 [P] [US3] 新建 `server/modules/auth/schema.ts`：登录、注册、`wxLogin`、`wxBind`、`wxRegister`、刷新令牌、修改资料、改密的 Schema；口令字段不 trim、不清洗；`PUT /profile` 非字符串昵称降级为空串
- [x] T029 [US3] 改造 `server/modules/auth/router.ts`：在 `readSourceWindow` 之后、滑块校验之前的原位置调用 `parseOrFail`；保留「绑定凭证不能为空」「无效参数refreshToken」「请填写旧密码和新密码」；无入参接口与 `GET /avatar/file` 不动（依赖 T028）
- [x] T030 [P] [US3] 新建 `server/modules/ai/schema.ts`：`parse-batch`、`parse-one`、`parse-image` 表单字段、`annual-narrative`、`chat`、`chat/abort`、会话与偏好的 Schema；长度按原口径计算（`chat` 按 Unicode 字符）
- [x] T031 [US3] 改造 `server/modules/ai/router.ts`：在原「① 输入校验」与账本必填位置调用 `parseOrFail`，缺账本审计保持；「请选择账本」「账本不能为空」统一为「账本id不能为空」；`parse-image` 缺文件保留「请选择 1～9 张图片」；偏好非法枚举继续静默忽略（依赖 T030）
- [x] T032 [US3] 改造 `server/modules/ai/chat-service.ts`：`handleChat` 中 `billId`、问题文本、长度、时区校验改用 `ai/schema.ts`，保持其后的成员校验、会话绑定、未配置检测、额度与审计顺序；流式响应与短答 JSON 形态不变（依赖 T030）

**检查点**: `pnpm --dir server typecheck` 通过；auth 频控与 039 登录暂停行为不变；ai 缺账本、超长、非法时区的响应、审计与额度计数与 `before.json` 一致（提示文字按统一文案）；`POST /api/v1/ai/chat` 仍返回 UI Message Stream

---

## 阶段 6：收尾清理与 `/speckit-converge` 对照验收

**目的**: 清理残留手写校验，全量回归，并按规格逐条对照

- [x] T033 检索 `server/modules/*/router.ts` 与 `server/modules/ai/chat-service.ts`，删除已被 Schema 替代的手写判空与重复错误响应；确认没有误删权限、业务与顺序相关判断
- [x] T034 检索确认入口校验提示中不再出现「账本id不能未空」「缺少账本ID」「账本不能为空」「请选择账本」「时间不规范」「参数不完整」；确认 [plan.md](./plan.md) 对照表中「需保留」的提示原文未变
- [x] T035 在 `server/` 执行 `pnpm typecheck`，并执行 `pnpm build` 确认可编译
- [x] T036 重跑 `node specs/046-server-request-validation/baseline/record.mjs --compare specs/046-server-request-validation/baseline/before.json`，逐条核对差异只属于已批准变更（16 条差异：FR-011 1 条、FR-012 11 条、SC-002/FR-001 4 条，0 条非预期差异）；保存为 `specs/046-server-request-validation/baseline/after.json`
- [x] T037 三端手工抽测：PC、移动端 H5、微信小程序的登录、账本、记账、预算、计划、概览、资产、分类、智能解析与助手、管理后台主路径；查看账本详情缺 `id` 时前端按业务错误处理
- [x] T038 执行 `/speckit-converge`：逐条对照 [spec.md](./spec.md) 的 FR-001～FR-012 与 SC-001～SC-005，缺口补任务并实现；确认 `git status --short` 中只有 `server/` 与 `specs/046-server-request-validation/` 的本切片改动

**检查点**: 类型检查与构建通过；基线差异全部为批准项；三端抽测通过；converge 无遗留缺口

---

## 依赖与执行顺序

### 阶段依赖

- **基线（阶段 0）**: 无依赖，必须在任何代码改动前完成
- **公共底座（阶段 1）**: 依赖阶段 0——**阻塞**全部模块接入
- **模块接入（阶段 2～5）**: 均依赖阶段 1；按风险从低到高串行推进，便于每个阶段独立对照
- **收尾（阶段 6）**: 依赖阶段 2～5 全部完成

### 用户故事依赖

- **用户故事 1（P1）**: 底座完成后即可在各模块验证合法请求兼容
- **用户故事 2（P1）**: 与 US1 在同一模块改造中一起交付；FR-011 在 T017，FR-012 分散在 T015、T019、T021、T023、T031、T032
- **用户故事 3（P2）**: 依赖 `parseOrFail`（T007），在阶段 4 的 admin 与阶段 5 的 auth、ai 验证

### 每个阶段内部

- 先写模块 `schema.ts`，再改对应 `router.ts`
- 同一模块的 Schema 与路由由同一人顺序完成
- 每个阶段结束执行类型检查与该模块基线对照

### 并行机会

- T005 可与 T002～T004 并行
- T009 可与 T006～T008 并行
- 阶段 2 中 T012、T014、T016、T018（四个 `schema.ts`）可并行
- 阶段 3 中 T020 与 T022 可并行
- 阶段 4 中 T024 与 T026 可并行
- 阶段 5 中 T028 与 T030 可并行

---

## 并行示例：阶段 2

```bash
# 同时编写四个模块的 Schema（不同文件）：
任务: T012 server/modules/plan/schema.ts
任务: T014 server/modules/budget/schema.ts
任务: T016 server/modules/bill/schema.ts
任务: T018 server/modules/catalog/schema.ts
```

---

## 实施策略

### 先做基础与首批模块

1. 完成阶段 0：录制基线
2. 完成阶段 1：公共底座
3. 完成阶段 2：plan、budget、bill、catalog，验证范式与两处批准修正
4. **停下来验收**：首批模块基线对照与加入账本提示映射

### 增量交付

1. 阶段 3：transaction、overview
2. 阶段 4：asset、admin
3. 阶段 5：auth、ai
4. 阶段 6：清理、全量基线对照、三端抽测、`/speckit-converge`

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- 规格未要求自动化测试门禁，基线脚本只用于改造前后对照
- 错误响应始终为 HTTP 200 + `retCode: 1`，签名文件接口保持 403
- 接口总数按实际路由计为 110（asset 23）
- 每完成一个任务或逻辑组即提交
- 可在任一检查点停下独立验收




