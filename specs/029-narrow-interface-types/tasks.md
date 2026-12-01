---
description: "按能力收缩入参与结果的任务列表"
---

# 任务列表：按能力收缩入参与结果

**输入**: `/specs/029-narrow-interface-types/` 下的设计文档

**前置条件**: plan.md（必须）、spec.md（用户故事必须）、research.md、data-model.md、contracts/

**测试**: 规格不新增测试框架。本列表不写自动化测试任务。每批在 `server` 目录执行 `pnpm typecheck`。全部完成后按 quickstart.md 做编译反例和一次手工路径核对。

**组织方式**: 按用户故事分组，以便每个故事可独立实现与验收。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1、US2、US3）
- 描述中须含确切文件路径

## 路径约定

- 后端源码在 `server/`，不是 `src/`
- 不改 `frontend/`、`mobile-h5/`、`miniapp/`、`website/`，不恢复 `mobile/`，不改 `docs/用户手册.md`
- 契约：`specs/029-narrow-interface-types/contracts/http-compatibility.md`、`specs/029-narrow-interface-types/contracts/type-boundary.md`
- 记录形状：`specs/029-narrow-interface-types/data-model.md`

## 阶段 1：准备（共享基础设施）

**目的**: 确认沿用现有严格检查，不新增依赖、不改表

- [X] T001 确认 `server/tsconfig.json` 的 `strict` 仍为 true，`server/package.json` 的 `typecheck` 仍是 `tsc --noEmit`。不新增依赖，不改 `server/database/models/` 的建表，不加列、不加表

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 请求体变为未知，表记录按表现有列分开。全字段口袋暂时保留，未迁移的文件仍能编译

**⚠️ 关键**: 本阶段完成前，不得开始用户故事实现

- [X] T002 [P] 修改 `server/types/koa-extend.d.ts`：`Request.body` 改为 `unknown`；`Request.files.file` 只含 `filepath`、`size`、`mimetype`、`originalFilename`；`Context.session` 只含现在会写的 `bill_userId` 与 `bill_refreshToken`。去掉这三处的 `any`，否则与未知相交后仍是任意类型，写错字段名不会编译失败
- [X] T003 修改 `server/types/domain.ts`：新增上传文件类型（路径、大小、类型、原始文件名）；`readBody` 改为泛型，写出类型参数时返回该入参。未写类型参数时仍返回现有宽类型 `ApiInput`，旧路由继续能编译。`HttpContext.request.body` 本阶段仍为 `ApiInput`，到 T019 再改为 `unknown`。`toPlain` 改为泛型，现有传入 `Row` 的调用仍可编译。保留 `WhereBag`（允许字段名和比较符号）。本阶段仍导出 `Row`、`ApiInput` 和 `asInput`，供未迁移模块使用（依赖 T002）
- [X] T004 [P] 新建 `server/types/entities.ts`。一种表现有一种记录，没有字符串通配，记录之间不能互相赋值。字段只保留代码会读的列，可空列保持可空。至少包括：用户（公开结果不含口令，内部校验仍可读口令）、账本、账本成员、流水（含记账人、归属人、金额、收支类型、分类与支付方式；不含养老或汇率）、流水照片、支出类型、收入类型、支付方式（三者不混用）、概览规则、概览规则年度数量、预算、预算明细、计划、资产成员、资产（含四笔钱、币种、最新金额、险种；不是流水）、盘点、汇率、养老计划。金额在记录上是已经读出的数字；入参里的金额和日期仍可以是数字或文本，该约束写在各领域入参上，不写进表记录
- [X] T005 在 `server` 目录执行 `pnpm typecheck`。未迁移模块仍引用全字段口袋，必须通过（依赖 T003、T004）

**检查点**: 基础就绪——新记录可用，旧口袋仍在，现有接口行为未改

---

## 阶段 3：用户故事 1 - 家人继续按现在的方式记账（优先级：P1）🎯 MVP

**目标**: 各能力改为只接收自己的入参，失败说明、必填规则、响应字段和权限判断与现在一致。93 个地址的路径和方法不变

**独立测试**: 用收缩前已有的账本，在不改三端的前提下登录，打开一笔已知支出（金额、记账人、归属人、照片与之前一致），记账人改自己的账再记一笔，电脑端看一次区间汇总和家庭资产。说明文字与收缩前相同

### 用户故事 1 的实现

- [X] T006 [P] [US1] 新建 `server/modules/auth/types.ts`，并改 `server/modules/auth/router.ts`、`server/modules/auth/service.ts`、`server/modules/auth/avatar-service.ts` 的入参。前缀仍是 `/api/v1/common`。登录、注册、微信登录、微信绑定、微信注册、改资料、改口令、刷新凭证、头像各自一份入参，只含该路由会读的字段。会把内容放进响应 `data` 的能力（滑块、登录、刷新凭证、资料、登录配置）在同一文件声明结果类型，只含现在就会返回的字段；登录结果仍含访问凭证、刷新凭证、有效时长和用户资料，资料不含口令。`data` 为空的能力不另造结果类型。去掉这两处文件里把用户或头像参数标成 `any` 的写法。滑块、会话和未登录放行名单不改。失败说明字符串不改。不改 `server/database/ensureEncryption.ts`，留给 T027
- [X] T007 [P] [US1] 新建 `server/modules/bill/types.ts`，并改 `server/modules/bill/router.ts`、`server/modules/bill/service.ts` 的入参。前缀仍是 `/api/v1/bill`。列表、新建、改名、删除、详情、邀请、加入、退出各自一份。改名入参只有账本编号、名称和操作者，不得包含口令、验证码、汇率或资产金额。退出与移出仍是 `POST /quit`：校验后退出只带操作者与账本，移出只带操作者、被移出的人和账本。说明保持「账本名称不符合规范」「id不能为空」「邀请码不能为空」等原文。账本列表和详情在 `server/modules/bill/types.ts` 声明结果类型，只含现在就会返回的字段；`data` 为空的能力不另造结果类型。新建账本仍写入 `server/database/initDatas.ts` 的默认分类，本任务不改该文件里的记录形状
- [X] T008 [P] [US1] 新建 `server/modules/catalog/types.ts`，并改 `server/modules/catalog/router.ts`、`server/modules/catalog/service.ts` 的入参。前缀仍是 `/api/v1/billtype`。支出类型、收入类型、显隐、概览规则、年度数量各自一份，支出类型与收入类型不混用。非创建者说明保持「只有账本创建者才能管理类型」和「只有账本创建者才能管理概览规则」。改类型名时仍同步流水上的类型名称。会把内容放进响应 `data` 的能力在 `server/modules/catalog/types.ts` 声明结果类型，只含现在就会返回的字段；`data` 为空的能力不另造结果类型
- [X] T009 [P] [US1] 新建 `server/modules/budget/types.ts`，并改 `server/modules/budget/router.ts`、`server/modules/budget/service.ts` 的入参。前缀仍是 `/api/v1/budget`。列表、新增、编辑、删除各自一份。查询串用 `queryString` 逐项取出，不得把整个查询对象断言成入参。金额入参仍接受数字或文本。说明保持「账本id不能为空」「时间不规范」「金额不能为空」等原文。预算列表在 `server/modules/budget/types.ts` 声明结果类型，只含现在就会返回的字段。重算算法不改
- [X] T010 [P] [US1] 新建 `server/modules/plan/types.ts`，并改 `server/modules/plan/router.ts`、`server/modules/plan/service.ts` 的入参。前缀仍是 `/api/v1/plan`。列表、新增、编辑、删除各自一份。计划列表在 `server/modules/plan/types.ts` 声明结果类型，只含现在就会返回的字段。非成员说明保持现有原文
- [X] T011 [P] [US1] 新建 `server/modules/admin/types.ts`，并改 `server/modules/admin/router.ts` 及 `server/modules/admin/` 下各服务的入参。前缀仍是 `/api/v1/admin`。概览、用户列表、用户详情、账本列表、账本详情、解析记录、默认分类的查看、新增、改名、删除各自一份入参。会把内容放进响应 `data` 的能力在 `server/modules/admin/types.ts` 声明结果类型，只含现在就会返回的字段。不是管理员时的拒绝说明不改
- [X] T012 [P] [US1] 新建 `server/modules/ai/types.ts`，并改 `server/modules/ai/router.ts` 的入参为解析文本、账本编号和时区。前缀仍是 `/api/v1/ai`。顺序保持：输入校验、成员校验、未配置、日额度、上游调用、审计。说明保持「解析内容不能为空」「时区不正确」「请选择账本」以及未配置、超过当日次数的现有句子。未确认的解析结果仍不会自动记成一笔账。解析成功的结果在 `server/modules/ai/types.ts` 声明，只含现在就会返回的字段
- [X] T013 [US1] 在 `server` 目录执行 `pnpm typecheck`（依赖 T006 至 T012）
- [X] T014 [US1] 新建 `server/modules/transaction/types.ts`，并改 `server/modules/transaction/router.ts`、`server/modules/transaction/query-service.ts`、`server/modules/transaction/command-service.ts`、`server/modules/transaction/import-service.ts`、`server/modules/transaction/image-service.ts` 的入参。前缀仍是 `/api/v1/transaction`。列表与导出共用一份筛选入参（账本、收支类型、日期、金额比较、备注、分类、支付方式、记账人、归属人），筛选入参不是流水记录。新增、编辑、批量各自一份，只含日期、金额、收支类型、账本、分类、支付方式、归属人、备注和照片。金额和日期仍接受数字或文本。查询串逐项取出。归属人仍支持「全部」、一名成员或多名成员，勾选全部成员不等于「全部」。新增、编辑、删除仍在同一次保存里更新流水、当年预算和累计收支，中途失败则全部不生效。说明保持「账本id不能为空」「金额不能为空」「只能编辑自己记的账单」「只能删除自己记的账单」「无权查看」等原文。创建者可以修改、删除记账人已经不在该账本的流水；仍在账本中的其他成员所记流水，创建者不得改、不得删。判断只看记账人是否还在账本，不看归属人。列表、本月收支和导入结果在 `server/modules/transaction/types.ts` 声明结果类型，只含现在就会返回的字段；`data` 为空的新增、编辑、删除不另造结果类型。签名打开照片的方式不改（依赖 T013）
- [X] T015 [US1] 在 `server` 目录执行 `pnpm typecheck`（依赖 T014）
- [X] T016 [US1] 新建 `server/modules/overview/types.ts`，并改 `server/modules/overview/router.ts`、`server/modules/overview/query-service.ts`、`server/modules/overview/settlement-route.ts`、`server/modules/overview/mobile-view.ts` 的查询入参。前缀仍是 `/api/v1/overview`。区间收支、分账、分类明细、移动端概览、近三年支出各自一份。非成员说明保持「不是该账本成员」。计算方式不改。区间收支、分账、分类明细、移动端概览、近三年支出在 `server/modules/overview/types.ts` 各声明结果类型，只含现在就会返回的字段。分摊行和转账行若仍用 `Row`，留到 T025（依赖 T015）
- [X] T017 [US1] 新建 `server/modules/asset/types.ts`，并改 `server/modules/asset/router.ts`、`server/modules/asset/member-service.ts`、`server/modules/asset/asset-service.ts`、`server/modules/asset/record-flow.ts`、`server/modules/asset/record-service.ts`、`server/modules/asset/statistics-service.ts`、`server/modules/asset/exchange-service.ts`、`server/modules/asset/ledger-core.ts`、`server/modules/asset/retire-core.ts` 的入参。前缀仍是 `/api/v1/asset`。成员、资产、盘点、总览、桑基、四笔钱、月报、趋势、汇率、对账、养老计划各自一份。查询串逐项取出，禁止把整个 `ctx.query` 断言成入参。成员失败说明保持「无权查看该账本」。只有资源编号时仍先反查账本。资产名单不得代替账本成员。会把内容放进响应 `data` 的能力在 `server/modules/asset/types.ts` 声明结果类型，只含现在就会返回的字段；`data` 为空的能力不另造结果类型（依赖 T016）
- [X] T018 [US1] 在 `server` 目录执行 `pnpm typecheck`（依赖 T017）

**检查点**: 登录、记账、预算、概览、资产和智能解析的成功结果与失败说明应与收缩前一致。全字段口袋可以仍被内部转换使用，不得在本检查点删除

---

## 阶段 4：用户故事 2 - 改一项能力时碰不到另一项的字段（优先级：P1）

**目标**: 交付检查能指出「这个字段不属于该项」。多传的内容仍被忽略，不新增失败说明

**独立测试**: 不打开三端。修改账本名称的入参不含口令、验证码、汇率。记一笔的入参不含验证码和养老计划。临时读取口令时 `pnpm typecheck` 失败，撤销后通过。已有权用户再走一次故事 1 的成功路径，结果不变

### 用户故事 2 的实现

- [X] T019 [US2] 在 `server/types/domain.ts` 删除 `asInput`。`HttpContext.request.body` 改为 `unknown`，并去掉 `readBody` 未写类型参数时返回 `ApiInput` 的默认。此后不写类型参数就读取 `.name` 必须编译失败。`Row` 仍保留到 T028。全仓库不得再把查询对象整包断言成入参。`server/modules/asset/router.ts`、`server/modules/budget/router.ts`、`server/modules/transaction/router.ts` 的查询只保留逐项 `queryString`（依赖 T018）
- [X] T020 [P] [US2] 核对 `server/modules/bill/types.ts`：改名入参只有账本编号、名称和操作者。若还含口令、验证码、汇率、资产金额或其他能力的字段，删掉。路由完成现有必填判断后，交给 `server/modules/bill/service.ts` 的名称和编号是必填字符串，不是可选
- [X] T021 [P] [US2] 核对 `server/modules/transaction/types.ts`：新增、编辑、批量的入参不得含验证码、预算年份、养老计划。列表与导出的筛选入参不是流水记录。交给 `server/modules/transaction/command-service.ts` 的已检查字段（账本、日期、金额、收支类型、操作者）在通过判断后为必填
- [X] T022 [P] [US2] 核对 `server/modules/auth/types.ts`、`server/modules/catalog/types.ts`、`server/modules/budget/types.ts`、`server/modules/plan/types.ts`、`server/modules/admin/types.ts`、`server/modules/ai/types.ts`、`server/modules/overview/types.ts`、`server/modules/asset/types.ts`。每一份入参只保留对应路由实际读取的字段。结果类型只含现在就会放进响应 `data` 的字段，不得夹带其他能力的字段。支出类型与收入类型的入参不混用。金额、日期、页码在入参里仍接受数字或文本
- [X] T023 [US2] 临时在 `server/modules/bill/types.ts` 的改名入参上让 `server/modules/bill/router.ts` 读取登录口令，执行 `pnpm typecheck`，必须失败并指向该字段。然后撤销这处临时改动，再次 `pnpm typecheck` 通过。不得把失败的改动留在工作区（依赖 T019、T020）

**检查点**: 故事 2 的反例成立。用户可见说明仍未增加。内部把查询结果收成全字段口袋的写法留给故事 3

---

## 阶段 5：用户故事 3 - 业务记录不再共用一只全字段口袋（优先级：P2）

**目标**: 流水、账本、资产等记录按表分开，全字段口袋从源码中消失。筛选比较仍可用，但不能让流水接受任意字段名

**独立测试**: 查找全字段口袋及其入参别名，结果为空。流水记录与资产记录不能互相赋值。按金额大于指定值筛选流水，结果与现在相同。临时把养老字段写进流水记录时编译失败

### 用户故事 3 的实现

- [X] T024 [P] [US3] 把 `server/modules/transaction/command-service.ts`、`server/modules/transaction/query-service.ts`、`server/modules/transaction/belong-users.ts`、`server/modules/transaction/import-service.ts`、`server/modules/transaction/image-service.ts` 里的全字段口袋换成 `server/types/entities.ts` 的流水或流水照片。落库参数只含流水会写的列。金额比较仍用 `server/types/domain.ts` 的 `WhereBag`，不得给流水记录加字符串通配。`toPlain` 收成流水记录，不收成全字段口袋
- [X] T025 [P] [US3] 把 `server/modules/overview/query-service.ts`、`server/modules/overview/settlement-route.ts`、`server/modules/overview/mobile-view.ts` 里的全字段口袋换成流水、账本成员等记录，或在这些文件内就地定义分摊行、转账行。不得把养老或资产金额字段放进流水记录。区间汇总和分账的计算结果字段保持现在会返回的那些
- [X] T026 [P] [US3] 把 `server/modules/asset/member-service.ts`、`server/modules/asset/asset-service.ts`、`server/modules/asset/record-service.ts`、`server/modules/asset/record-flow.ts`、`server/modules/asset/statistics-service.ts`、`server/modules/asset/exchange-service.ts`、`server/modules/asset/ledger-core.ts`、`server/modules/asset/retire-core.ts`、`server/modules/asset/month-end.ts` 里的全字段口袋换成资产成员、资产、盘点、汇率或养老计划记录。月报点、趋势点、桑基节点在使用它们的文件里就地定义。资产记录不得含流水的报销或支付方式字段
- [X] T027 [P] [US3] 把 `server/modules/auth/service.ts`、`server/modules/bill/service.ts`、`server/modules/catalog/service.ts`、`server/modules/budget/service.ts`、`server/modules/plan/service.ts`、`server/database/initDatas.ts`、`server/database/ensureEncryption.ts` 剩余的全字段口袋换成对应用户、账本、分类、预算、计划或密钥记录。默认分类名单仍由启动数据提供，字段含义不改。密钥仍只从现有环境配置读取，不写入新的源码常量
- [X] T028 [US3] 从 `server/types/domain.ts` 删除 `Row` 和 `ApiInput`。保留 `WhereBag`、`readBody`、`queryString`、泛型 `toPlain` 和上传文件类型。全仓库不再导入这两个名字（依赖 T024 至 T027）
- [X] T029 [US3] 在 `server` 内查找 `Row`、`ApiInput`、`asInput`，结果必须为空。然后执行 `pnpm typecheck`（依赖 T028）
- [X] T030 [US3] 临时在 `server/types/entities.ts` 的使用处把养老计划字段写进流水记录，执行 `pnpm typecheck`，必须失败。撤销后再次通过。不得把失败的改动留在工作区（依赖 T029）

**检查点**: 全字段口袋已不存在。金额筛选、两位小数和表结构与收缩前一致

---

## 阶段 6：打磨与横切

**目的**: 按快速验收确认用户可见结果没变，且其他端没有被改到

- [X] T031 按 `specs/029-narrow-interface-types/quickstart.md` 的「用户可见结果」用同一账号、同一账本核对登录、一笔已知支出及其照片、记账人修改、再记一笔、当年预算已用、区间汇总、家庭资产、智能解析的现有失败说明、非成员和非管理员拒绝。电脑网页使用数字金额输入；手机网页和小程序不更新
- [X] T032 确认本功能没有修改 `frontend/`、`mobile-h5/`、`miniapp/`、`website/`、`docs/用户手册.md` 和 `server/database/models/`。`specs/029-narrow-interface-types/contracts/http-compatibility.md` 列出的 93 个地址没有增删

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成——阻塞全部用户故事
- **用户故事 1（阶段 3）**: 依赖基础能力。先小模块，再记账，再概览，再家庭资产。未轮到的领域可以继续用全字段口袋
- **用户故事 2（阶段 4）**: 依赖用户故事 1。入参文件必须已经按能力分开
- **用户故事 3（阶段 5）**: 依赖用户故事 2。先替换内部记录，再删除口袋
- **打磨（阶段 6）**: 依赖用户故事 3

### 用户故事依赖

- **用户故事 1（P1）**: 基础能力完成后即可开始。它本身就是行为不变的发布门禁，不依赖故事 2、3 也能在检查点手工抽查已迁移的能力
- **用户故事 2（P1）**: 依赖故事 1 的入参文件。可以独立用编译反例验收，不必等口袋删除
- **用户故事 3（P2）**: 依赖故事 2。只收紧入口、内部仍用口袋，不算本故事完成

### 每个用户故事内部

- 先入参文件，再改路由和服务签名
- 不改失败说明字符串和响应字段名
- 本批 `pnpm typecheck` 通过后再进入下一批
- 故事 3 先换记录，最后才删除口袋

### 并行机会

- T002 与 T004 可并行
- T006 至 T012 可并行（不同领域目录）
- T020、T021、T022 可并行
- T024、T025、T026、T027 可并行
- 故事 2 不应与故事 1 同时改同一个 `types.ts`

---

## 并行示例：用户故事 1

```bash
# 基础能力完成后，可同时改这些领域的入参（不同目录）：
任务: "新建 server/modules/auth/types.ts，并改登录路由与服务的入参"
任务: "新建 server/modules/bill/types.ts，并改账本路由与服务的入参"
任务: "新建 server/modules/catalog/types.ts，并改分类路由与服务的入参"
任务: "新建 server/modules/budget/types.ts，并改预算路由与服务的入参"
任务: "新建 server/modules/plan/types.ts，并改计划路由与服务的入参"
任务: "新建 server/modules/admin/types.ts，并改管理后台入参"
任务: "新建 server/modules/ai/types.ts，并改解析入参"
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1 和阶段 2
2. 完成阶段 3：用户故事 1
3. **停下来验收**：登录、记一笔、看区间汇总和家庭资产，结果与收缩前一致
4. 此时全字段口袋仍可能留在内部，不得宣称规格全部完成

### 增量交付

1. 准备 + 基础能力 → 旧接口仍能编译
2. 故事 1 按账号与账本、记账、概览、家庭资产四批合并进阶段 3 → 每批 typecheck，并抽查该批的失败说明
3. 故事 2 → 编译反例：改名入参读口令必须失败
4. 故事 3 → 删除口袋，养老字段写进流水必须失败
5. 打磨 → quickstart 的用户可见结果

### 多人并行策略

1. 共同完成阶段 1 和阶段 2
2. 故事 1 中 T006 至 T012 可分给不同人；T014、T016、T017 必须按这个顺序，因为后一批依赖前一批已经通过类型检查
3. 故事 2 的三份核对可并行
4. 故事 3 的四个替换可并行，删除口袋由一人在四份都完成后做

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- 失败说明、路径、方法和 `retCode` / `message` / `data` 的已有字段不得改
- 记账、预算、分账和资产盘点入参里的金额和日期是数字。查询串里的日期文本由路由转成数字。类型字段的中文注释不改变契约
- 多传字段忽略，不新增对用户生效的校验
- 动态模型 `server/types/model.ts` 的宽松返回值不改；只在 `toPlain` 处收成表记录
- 全字段口袋的现有名字是 `Row`，入参别名是 `ApiInput`，整包断言函数是 `asInput`。T003 保留它们，T019 删除 `asInput`，T028 删除 `Row` 和 `ApiInput`
- 每完成一个任务或一批即保持 `pnpm typecheck` 通过
- 临时反例（T023、T030）必须撤销

---

## 阶段 7：收敛

**目的**: 这三项是本功能需要的结果，不再撤回

- [X] T033 电脑网页的记账和预算金额输入使用数字输入框，提交的金额是数字。手机网页、小程序和官网不改 per FR-001
- [X] T034 预算、记账、分账和资产盘点入参里的 `date` 与 `money` 保持为数字。查询串里的日期文本仍由路由转成数字，失败说明不变 per FR-009
- [X] T035 `server/types` 与各领域 `types.ts` 的字段保留中文注释。注释不改变字段类型、失败说明或返回内容 per FR-015

---

## 阶段 8：收敛

**目的**: 补上仍没有中文注释的类型字段

- [X] T036 为 `server/types/koa-extend.d.ts` 的请求体、文件、会话字段，以及 `server/types/domain.ts` 里 `HttpContext` 的 `session`、`request`、`body`、`files` 补上中文注释。不改字段类型 per FR-015 (partial)
