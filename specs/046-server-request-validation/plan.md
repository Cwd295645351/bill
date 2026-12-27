# 实现计划：后端全模块请求参数统一校验

**功能分支**: `046-server-request-validation` | **日期**: 2026-12-27 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/046-server-request-validation/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

把后端 10 个对外路由模块（共 110 个接口）的入口参数校验，从各接口分散的手写 `if` 判断，统一改为基于 **Zod 4.6.7**（`server/package.json` 已安装，无需新增依赖）的结构化校验：

1. **公共校验底座**：新增 `server/http/validate/`，提供常规路由中间件 `validate`、顺序敏感接口原位调用的 `parseOrFail`、公共原子 Schema 与上传字段提取。
2. **两种接入方式**：`bill`、`transaction`、`budget`、`plan`、`overview`、`asset`、`catalog` 在路由上挂 `validate`；`auth`、`ai`、`admin` 因频控、审计、管理员鉴权有先后顺序，在原检查点调用 `parseOrFail`。
3. **两处批准的行为修正**：`GET /api/v1/bill` 缺 `id` 由 `retCode: 0` 改为 `retCode: 1`；入口校验的同义缺参/格式提示统一文案并修正错别字，客户端按关键词匹配的提示保留原文。
4. **其余行为等价**：错误仍为 HTTP 200 + `ResModel(..., 'error')`；保留额外字段、既有默认值与归一化、清洗时机、权限与业务校验。

只改 `server/`。官网、PC、移动端 H5、微信小程序不改。文档编写期间保持 `dev` 分支，不切换分支，不改 `.specify/feature.json`。

## 技术上下文

**语言/版本**: TypeScript ~6.0.2（strict），后端 Node.js ≥24（`server/package.json` `engines`）。

**主要依赖**: Koa 2（`koa@^2.16.4`）、`koa-router@^7.4.0`、`koa-body@^5.0.0`（仅 4 个上传路径解析 multipart）、`zod@^4.6.7`、`xss`（现有 `xssData`）。不新增依赖。

**存储**: 不涉及。PostgreSQL、Redis 表结构与键不变。

**测试**: 仓库无测试框架（`pnpm test` 为占位脚本）。用 Node ≥24 原生 `node:test` + `fetch` 编写轻量接口基线脚本，放在 `specs/046-server-request-validation/baseline/`，改造前后对照；配合 `pnpm --dir server typecheck` 与三端手工抽测。不引入测试依赖，不设覆盖率指标。

**目标平台**: API `/api/v1`，由 Nginx 反代 `/api`；PC `/pc/`、H5 `/mobile/`、小程序共用。

**项目类型**: monorepo 增量，仅后端。

**性能目标**: 单次请求多一次 Schema 解析，对家庭记账场景不可感知；不改变 AI 超时与额度逻辑。

**约束**: 错误响应保持 HTTP 200 + `retCode: 1`（PC/H5 的 `ky` 请求层与小程序请求封装按 `retCode` 判断业务结果）；签名文件接口保持 403；顺序敏感模块的执行顺序不变；标识符英文、注释与文档中文；密钥不进 Git。

**规模/范围**: 新增 5 个公共文件 + 10 个模块 `schema.ts`（`asset` 可按子域拆分），改造 10 个路由文件与 `ai/chat-service.ts` 中的入参校验。单人约 3～4 日。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.14.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只改入口参数校验，规格写清两处批准的行为修正与不能动的行为；未编造覆盖率等标准。 | 通过。变更面限于 `server/http/validate/` 与各模块路由、Schema；用户手册无对应可见流程需要同步，仅错误提示文字统一。 |
| II. 多端边界不可混用 | 通过。只点名后端 API；官网、PC、H5、小程序不改。 | 通过。无新工程，无跨端代码。 |
| III. 账本隔离与记账权限 | 通过。不改成员校验、记账人与归属人规则。 | 通过。`readBillRole`、`guard`、`billIdOf*` 反查与业务层权限判断全部保留。 |
| IV. 公开契约向后兼容 | 通过。路径、方法、成功响应不变；错误仍为 HTTP 200 + `retCode: 1`。 | 通过。唯一状态码语义变化（`GET /bill` 缺 `id`）与文案统一均由规格 FR-011、FR-012 显式批准；无数据库变更。 |
| V. 密钥与部署约束 | 通过。不新增环境变量与密钥。 | 通过。文档中文、标识符英文；需求用语与验收场景用语符合中文规范。 |
| 技术栈落点 | 通过。模块 Schema 放在 `server/modules/<领域>/schema.ts`，与路由同居。 | 通过。跨模块公共校验放 `server/http/`，与现有 `res-model.ts`、`current-user.ts` 同层。 |

无未通过的门禁。宪章不必升版。

### 设计后复核

- 校验失败一律 `ctx.body = new ResModel(null, 中文提示, 'error')`，HTTP 状态保持 200；不得使用 Zod 默认英文错误。
- 请求体对象一律用 `z.looseObject`，保留未声明字段；校验结果只用于读取已声明字段，传给 service 的对象仍是清洗后的原对象（或按原代码展开的副本）。
- 不使用 `z.coerce.number()` 处理可能为空字符串的字段，避免 `""` 变成 `0`。
- `admin` 的 `parseOrFail` 放在 `requireAdmin` 之后；`auth` 放在 `readSourceWindow` 之后；`ai` 在原「① 输入校验」「② billId 必填」位置调用，缺账本审计保持。
- 客户端依赖的提示原文：「邀请码不能为空」「邀请码已失效」「密钥不正确」「绑定凭证不能为空」「绑定凭证无效或已过期，请重新进入小程序」「账号已创建但绑定失败，请使用该账号完成绑定」。

## 项目结构

### 文档（本功能）

```text
specs/046-server-request-validation/
├── spec.md
├── plan.md
├── tasks.md
└── baseline/                # 实现阶段产出：接口基线脚本与改造前录制结果（非业务代码）
```

### 源码（仓库根）

```text
server/http/validate/
├── index.ts          # 统一导出 validate、validated、parseOrFail、公共 Schema、上传字段提取
├── middleware.ts     # validate({ body?, query?, params?, xss? }) 路由中间件；validated(ctx, schemas) 读取带类型的结果
├── parse.ts          # parseOrFail(ctx, schema, input)：顺序敏感接口在原检查点调用，失败写 ctx.body 并返回 null
├── common.ts         # 公共原子 Schema 与统一文案常量
└── upload.ts         # multipart 文件字段提取（同名多份取首项），只做存在性读取，细校验留在 service

server/modules/auth/schema.ts          # 新增
server/modules/auth/router.ts          # parseOrFail 替换手写判断
server/modules/bill/schema.ts          # 新增
server/modules/bill/router.ts          # validate 中间件
server/modules/transaction/schema.ts   # 新增
server/modules/transaction/router.ts
server/modules/budget/schema.ts        # 新增
server/modules/budget/router.ts
server/modules/plan/schema.ts          # 新增
server/modules/plan/router.ts
server/modules/overview/schema.ts      # 新增
server/modules/overview/router.ts
server/modules/asset/schema.ts         # 新增（接口多时可拆 schema/*.ts 后由 schema.ts 汇总导出）
server/modules/asset/router.ts
server/modules/catalog/schema.ts       # 新增
server/modules/catalog/router.ts
server/modules/ai/schema.ts            # 新增
server/modules/ai/router.ts            # parseOrFail
server/modules/ai/chat-service.ts      # handleChat 内入参校验改用 parseOrFail 同等逻辑
server/modules/admin/schema.ts         # 新增
server/modules/admin/router.ts         # requireAdmin 之后 parseOrFail
```

**结构决策**: 公共校验能力属于 HTTP 层，放 `server/http/validate/`，与 `server/http/res-model.ts` 并列；各领域的入参规则跟领域路由放在同一模块目录，符合宪章「后端按业务领域放在 `server/modules/<领域>`」。`access` 无路由，不新增 Schema。AI 工具的 `inputSchema` 是给模型的参数约束，不属于对外请求校验，不改。

## 设计

### 1. 分层与接入方式

| 接入方式 | 适用模块 | 执行位置 | 失败行为 |
|----------|----------|----------|----------|
| `validate({ body, query, params, xss })` 中间件 | bill、transaction、budget、plan、overview、asset、catalog | 路由定义处，handler 之前 | 写入 HTTP 200 + `ResModel(null, 首条中文提示, 'error')`，不调用 `next` |
| `parseOrFail(ctx, schema, input)` | auth、ai、admin | handler 内原有校验位置，位于频控、管理员鉴权或审计编排要求的位置之后/之间 | 写入同样的错误响应并返回 `null`，调用方 `return` |

- `validate` 内部顺序：按选项决定是否先执行 `xssData`（只对原本调用 `xssData` 的入参开启）→ `safeParse` → 失败取**按原判断顺序排列的第一条**错误 → 成功把解析结果存入本次请求的内部存储，handler 通过 `validated(ctx, schemas)` 读取，得到 `z.output` 推导类型，不修改全局 `ctx.state` 类型。
- 错误顺序：Zod 默认收集全部问题；为保持「多个字段同时缺失时返回与改造前相同的那一条」，Schema 按原 `if / else if` 顺序声明字段，并在公共层按字段声明顺序挑选首条错误；需要跨字段先后判断的（如 catalog「参数不完整」）用 `superRefine` 显式按原顺序给出提示。
- 文案兜底：公共层若发现错误信息不是 Schema 显式给出的中文（例如 Zod 默认英文），替换为该字段的统一中文提示，保证不向客户端暴露英文。
- Zod v4 写法：对象用 `z.looseObject`；错误文案用 v4 的 `error` 参数；归一化用 `.transform` / `.default`。

### 2. 公共原子 Schema（`common.ts`）

| 名称 | 规则 | 说明 |
|------|------|------|
| `idSchema(message)` | 非空字符串，或有限数字并转为字符串 | 兼容数字形态编号；`queryString` 只接受字符串的旧行为不再把数字编号当缺失 |
| `billIdSchema` | 同 `idSchema('账本id不能为空')` | 统一账本编号缺失提示 |
| `requiredTextSchema(message)` | 非空字符串 | 不 trim，除非原逻辑 trim |
| `yearSchema` | 4 位数字文本或数字 | 预算年份、年度回顾年份 |
| `timestampSchema` | 复用 `toTimestamp`，兼容秒/毫秒/数字串/日期串 | 概览时间范围 |
| `moneyLikeSchema(message)` | 接受数字或文本；`0` 与 `''` 的判定复刻原 `if (!money)` | 不把 `0` 当空，也不把 `''` 转 `0` |
| `pageSchema` / `pageSizeSchema` | 按模块复刻默认值与上下限 | 记账列表、资产盘点列表、后台列表 |
| `boolStringSchema` | `'true'` / `'false'`；后台另兼容 `true` / `'1'` | 概览累计收入、后台 includeDeleted |
| `timezoneSchema` | 包装 `resolveTimeZone` / `resolveParseTimeZone` | 失败提示「时区不正确」 |
| `commaIdsSchema` | 复用 `parseExactBelongIds` 规则 | 概览分类明细归属人 |

### 3. 统一错误文案对照表

范围：只改入口参数校验产生的提示。业务层（service）提示不改。「客户端依赖」列来自 2026-12-27 对 `frontend/src`、`mobile-h5/src`、`miniapp/miniprogram` 的扫描。

| 语义 | 原提示（模块） | 统一后 | 客户端依赖 |
|------|----------------|--------|------------|
| 缺少账本编号 | 「账本id不能为空」（budget、plan、transaction、asset guard、ai annual-narrative）；「账本id不能未空」（overview balance / settlement / records / mobile / fiveYearCost）；「缺少账本ID」（catalog）；「账本不能为空」（ai chat、会话、偏好）；「请选择账本」（ai parse-batch / parse-one / parse-image）；「未找到账本」（transaction 上传照片缺 billId） | 「账本id不能为空」 | 无。三端未按这些字符串匹配 |
| 缺少通用编号 | 「id不能为空」（bill、budget、transaction） | 「id不能为空」 | 无 |
| 缺少计划编号 | 「计划id不能为空」（plan） | 「计划id不能为空」（已是具体写法，保留） | 无 |
| 年份格式错误 | 「时间不规范」（budget 列表）；「年份不正确」（overview annual-report、ai annual-narrative） | 「年份不正确」 | 无。H5 加入账本页匹配「不正确」，但只作用于加入账本接口的返回 |
| 缺少年份 | 「时间不能为空」（budget 列表，`date` 为 4 位年份） | 「年份不能为空」 | 无 |
| 时区错误 | 「时区不正确」 | 「时区不正确」（不变） | 无 |
| 多个编号同时缺失 | 「参数不完整」（catalog 编辑/删除/切换/年度配置） | 缺账本编号 →「账本id不能为空」；账本编号存在但缺记录编号 →「id不能为空」；年度配置缺 `ruleId` →「规则ID不能为空」（沿用 catalog 业务层已有写法）；缺 `year` →「年份不能为空」 | 无 |
| 缺少邀请码 | 「邀请码不能为空」（bill join） | 保留原文 | **需保留**：本身不含关键词；H5 `views/join/JoinView.tsx` 的 `mapJoinError` 把含「失效」的提示改为「邀请码已失效…」，含「密钥」「不正确」「无效」「不存在」的提示改为「邀请码不正确」；小程序 `pages/join/index.ts`、`pages/mine/index.ts` 把含「失效」的提示改为「邀请已失效…」。统一文案不得让加入账本接口返回含这些关键词的新提示 |
| 邀请码业务失败 | 「邀请码已失效」「密钥不正确」（bill service） | 不在范围内，保留 | **需保留**：同上关键词匹配 |
| 缺少绑定凭证 | 「绑定凭证不能为空」（auth wxBind / wxRegister） | 保留原文 | **需保留**：小程序 `pages/bind/index.ts` 在提示含「凭证」时清除本地绑定凭证 |
| 绑定凭证业务失败 | 「绑定凭证无效或已过期，请重新进入小程序」「账号已创建但绑定失败，请使用该账号完成绑定」（auth service） | 不在范围内，保留 | **需保留**：小程序按「凭证」「账号已创建」匹配 |
| 其他入口提示 | 「账本名称不符合规范」「用户名不符合规范」「密码不符合规范」「标题不能为空」「内容不能为空」「优先级不能为空」「金额不能为空」「类型不能为空」「支出类型不能为空」「记账时间不能为空」「开始/结束时间不能为空」「开始/结束时间不正确」「分类不能为空」「归属人列表无效」「按累计收入分参数不正确」「批量数据不能为空」「一次最多新增 100 条」「类型名称不能为空」「解析内容不能为空」「code不能为空」「请填写旧密码和新密码」「无效参数refreshToken」「账本和会话不能为空」「请至少提供一项偏好」「请输入问题」等 | 保持原文（无同义分歧） | 无 |

扫描结论：PC 端只直接展示服务端 `message`，没有按中文提示做分支；H5 账本列表对「网络异常」「加载账本失败」的判断针对的是客户端自身生成的错误文本，与服务端校验提示无关。需要保留原文的只有上表标注的加入账本与小程序绑定相关提示。

### 4. 各模块改造要点与兼容性细则

接口计数：auth 14、bill 8、transaction 10、budget 4、plan 4、overview 6、asset 23、catalog 15、ai 13、admin 13，合计 **110**（此前口头方案记为 109，系 asset 少计 1 个）。

| 模块 | 前缀 | 接口数 | 接入 | 要点与兼容性 |
|------|------|--------|------|--------------|
| auth | `/common` | 14 | `parseOrFail` | `GET /captcha`、`GET /login_config`、`POST /logout`、`PUT /encryption` 无入参，不挂校验；`GET /avatar/file` 保持 403。登录/注册/绑定在 `readSourceWindow` 之后校验：用户名 `/^\w{3,20}$/` →「用户名不符合规范」，口令须为非空字符串 →「密码不符合规范」，口令不 trim、不清洗；`captchaId` / `captchaX` 继续交给 `consumeCaptcha`。`wxLogin` 的 `code` 须为非空字符串。`wxBind` / `wxRegister` 先判 `bindTicket`，保留「绑定凭证不能为空」。`PUT /refreshToken` 保留「无效参数refreshToken」。`PUT /profile` 非字符串昵称仍降级为空串。`PUT /password` 保留「请填写旧密码和新密码」。`POST /avatar` 缺文件保留「头像没有保存成功」。 |
| bill | `/bill` | 8 | `validate` | `GET /list` 无入参。新建/改名名称 `/^[\u4E00-\u9FA5A-Za-z0-9_]{3,10}$/` →「账本名称不符合规范」。`GET /` 缺 `id` 改为 `retCode: 1` +「id不能为空」（FR-011）。`POST /join` 保留「邀请码不能为空」。`POST /quit` 只把 `id`、`userId` 缺失判断交给 Schema，`operatorId` 缺失「请先登录」与退出/移人分支留在 handler。保持 `xssData`。 |
| transaction | `/transaction` | 10 | `validate` | `POST /list`：`pageIndex` <1 或非数字 → 0，否则减 1；`pageSize` <10 或非数字 → 10，>100 → 100；`type != 2` 归 1；`rangeMoney` 假值归 0；其余筛选字段原样透传。`POST /`、`PUT /` 保持判断顺序与 `money` 的 `0` 判定。`POST /batch`：`list` 非数组或空 →「批量数据不能为空」，>100 →「一次最多新增 100 条」，首项缺 `billId` →「账本id不能为空」；逐项 `xssData` 保留。`DELETE /` 从查询串读 `id`（小程序习惯）。`POST /image` 缺 `billId` 提示统一为「账本id不能为空」，缺文件保留「照片没有保存成功」。`POST /const` 缺文件保留「导入失败」。`GET /image/file` 不动。`POST /export` 只校验入参，xlsx 输出不变。 |
| budget | `/budget` | 4 | `validate` | `GET /list`：`date` 须 4 位数字，「时间不规范」→「年份不正确」，「时间不能为空」→「年份不能为空」。`POST` / `PUT` / `DELETE` 保持原顺序；`money` 为 `0` 仍按原逻辑视为空。年份范围、金额正数、「支出类型不存在」等业务校验留在 service。`DELETE` 查询串 `date` 仍转数字。 |
| plan | `/plan` | 4 | `validate` | `billId`、`id`、`title`、`context`、`priority` 校验。`priority` 三端均以数字 1/2/3 提交（PC 表单默认 1，H5 类型为 `1 \| 2 \| 3`，小程序为 number），原 `if (!priority)` 对数字 `0` 与字符串 `'0'` 结果不同；Schema 接受数字或字符串，并复刻「`0`、`''`、缺失视为空，其余非空值通过」，不新增 1～3 枚举限制。`DELETE` 原本不清洗查询串，保持不清洗。 |
| overview | `/overview` | 6 | `validate` | `GET /balance`、`POST /settlement` 复用 `toTimestamp`；`settlement` 传了 `cumulativeIncome` 且非 boolean →「按累计收入分参数不正确」。`GET /records` 仅 `belongExact === 'true'` 时解析 `belongUserIds`，空段或重复 →「归属人列表无效」。`GET /mobile` 的 `cumulativeIncome` 只接受 `'true'` / `'false'` / 未传。`GET /annual-report` 复用 `isValidReportYear` 与 `resolveTimeZone`。五处「账本id不能未空」统一为「账本id不能为空」。本模块原本不调用 `xssData`，不新增。 |
| asset | `/asset` | 23 | `validate` | 按子域组织：成员 4、资产 5、盘点 4、统计 5、汇率 2、对账 1、养老 2。成员权限 `guard` 的顺序（先登录用户、再账本编号、再成员身份）与 `billIdOfMember` / `billIdOfAsset` / `billIdOfRecord` 反查保持原位；`guard` 中的「账本id不能为空」已是统一写法。请求体编号经 `queryString` 读取，数字形态会被当作缺失，Schema 接受数字或文本编号属于放宽，不影响原本成功的字符串请求。`GET /records` 不传分页返回全量、`trend` 粒度兜底、`retire-plan` 的 `skipIdle` / `incomeYears` 归一化留在 service，不前移、不收紧。 |
| catalog | `/billtype` | 15 | `validate` | 支出/收入类型 8、概览规则 4、年度配置 3。名称 `name.trim()` 在非字符串时会抛异常，改为 Schema 拦截并返回「类型名称不能为空」。`billId` 接受数字或文本（原代码直接透传）。「缺少账本ID」「参数不完整」按对照表统一。本模块原本不清洗，不新增。规则名称、单价、归属人等业务校验留在 service。 |
| ai | `/ai` | 13 | `parseOrFail` | 保持「输入校验 → 账本与成员校验 → 未配置检测 → Redis 日额度 → 上游 → 审计」。`parse-batch`：文本非空、≤20000 字符、≤100 行、每行 ≤500 字符、时区。`parse-one`：trim 后非空且 ≤2000 字符。`parse-image`：缺文件保留「请选择 1～9 张图片」，1～9 张细校验留在 service。`annual-narrative`：`billId`、`year`、`timezone`。`chat` 的校验在 `handleChat` 内，按 Unicode 字符计 ≤2000，保留「账本不能为空」→「账本id不能为空」、「请输入问题」、「问题不能超过 2000 字」、「时区不正确」；流式响应形态不变。`chat/abort` 保留「账本和会话不能为空」。会话与偏好：`PUT /chat/preferences` 至少一项，非法枚举继续静默忽略，备注 ≤100 字由 store 判断。缺账本时的审计写入保持。 |
| admin | `/admin` | 13 | `parseOrFail` | 全部在 `requireAdmin` 之后校验。`overview` 的 `range` 非 `'30'` 归 7。列表分页经 service `pageParams` 归一：`page` 非数字或 <1 归 1，`pageSize` 限制在 1～100、默认 20，保持该归一而不改为报错。`parseMs` 非数字转 `undefined` 保持。`includeDeleted` 兼容 `true` / `'true'` / `'1'`。路径参数 `:id`、`:kind` 纳入校验但不改变「找不到用户」「找不到账本」「类型种类无效」等业务提示。`GET /ai-audits/export` 只校验入参，CSV 输出与截断响应头不变。 |
| access | 无 | 0 | 不涉及 | 只提供权限辅助函数。 |

### 5. 改造前后示例（`PUT /api/v1/bill`）

改造前，handler 自行清洗、判空并拼错误响应：

```ts
const data = readBody<RenameBillBody>(ctx)
xssData(data)
if (!id) { ctx.body = new ResModel(null, 'id不能为空', 'error'); return }
else if (!name || !name_reg.test(name)) { ctx.body = new ResModel(null, '账本名称不符合规范', 'error'); return }
```

改造后，路由挂中间件，handler 只处理业务：

```ts
router.put('/', validate({ body: renameBillSchema, xss: true }), async (ctx: HttpContext) => {
  const { id, name } = validated(ctx, { body: renameBillSchema }).body
  const [err, res] = await BILL.editBill({ name, id, userId: currentUserId(ctx) })
  ctx.body = res ? new ResModel(null, '编辑成功') : new ResModel(null, err, 'error')
})
```

## 复杂度跟踪

无宪章违规，本节不填。未新增依赖、工程或数据表；公共校验目录只承载跨模块共用的校验入口，避免 10 个模块各写一份拦截逻辑。
