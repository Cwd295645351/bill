---
description: "更换数据访问并保留已有账本的任务列表"
---

# 任务列表：更换数据访问并保留已有账本

**输入**: `/specs/030-replace-data-access/` 下的设计文档

**前置条件**: plan.md（必须）、spec.md（用户故事必须）、research.md、data-model.md、contracts/

**测试**: 规格不新增测试框架。本列表不写自动化测试任务。查询改完后在 `server` 目录执行 `pnpm typecheck`。全部完成后按 `specs/030-replace-data-access/quickstart.md` 对已有库做两次启动核对。

**组织方式**: 按用户故事分组，以便每个故事可独立实现与验收。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1、US2、US3）
- 描述中须含确切文件路径

## 路径约定

- 后端源码在 `server/`，不是 `src/`
- 不改 `frontend/`、`mobile-h5/`、`miniapp/`、`website/`，不恢复 `mobile/`，不改 `docs/用户手册.md`
- 契约：`specs/030-replace-data-access/contracts/http-compatibility.md`、`specs/030-replace-data-access/contracts/schema-versions.md`
- 表与注释：`specs/030-replace-data-access/data-model.md`

## 阶段 1：准备（共享基础设施）

**目的**: 加入 Drizzle，先不卸掉 Sequelize，避免未改完的服务无法编译

- [X] T001 修改 `server/package.json`：依赖加入 `drizzle-orm`，开发依赖加入 `drizzle-kit`，增加 `db:generate` 脚本。本任务不删除 `sequelize`，不改 `server/database/models/`

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 按最终形态声明全部表，并导出可查询的连接。启动仍走现有 Sequelize，直到用户故事 2 切换

**⚠️ 关键**: 本阶段完成前，不得开始用户故事实现

- [X] T002 新建 `server/drizzle.config.ts`。schema 指向 `server/database/schema/index.ts`，输出目录 `server/database/migrations`，方言 MySQL。账号口令只从环境变量读取，不得写进该文件
- [X] T003 [P] 新建 `server/database/schema/auth.ts`。`users` 表注释「用户表」，`user_wechats` 表注释「微信绑定表」，`encryptions` 表注释「登录密钥表」。`users.id`、`user_wechats.id`、`encryptions.id` 为长度 36 的字符主键，插入前由应用生成。`user_wechats.user_id` 与 `openid` 各自唯一。`users.created_at` 与 `user_wechats.created_at` 为非空毫秒整数。金额 `incomes`、`expenses` 为精度 14、小数 2，读出是元。`users` 含账号、口令、昵称、头像、是否留档（依赖 T002）
- [X] T004 [P] 新建 `server/database/schema/bill.ts`。`bills` 表注释「账本表」，`bill_users` 表注释「账本成员表」。主键为长度 36 的字符。`bills` 不含计划购买次数。`bills.created_at` 为非空毫秒整数。字段为名称、创建者、是否留档，以及账本成员的账本、用户、加入时的显示名（依赖 T002）
- [X] T005 [P] 新建 `server/database/schema/catalog.ts`。表注释：`bill_cost_types`「支出类型表」、`bill_income_types`「收入类型表」、`bill_pay_methods`「支付方式表」、`bill_overview_rules`「概览规则表」、`bill_overview_rule_years`「概览年度表」、`catalog_defaults`「默认分类表」。支出类型与收入类型的主键是类型编号加账本，支付方式的主键是方式编号加账本，默认分类的主键是种类加编号。概览年度同一规则同一年一行，另有账本加年份的普通索引。单价和数量为精度 14、小数 2（依赖 T002）
- [X] T006 [P] 新建 `server/database/schema/plan.ts` 与 `server/database/schema/budget.ts`。`bill_plan_buys` 表注释「计划表」。`bill_budgets` 表注释「年度预算表」，同一账本同一年一行，年份是整数。`bill_budget_details` 表注释「预算明细表」，同一年度同一支出类型一行。预算金额为精度 14、小数 2。主键为长度 36 的字符（依赖 T002）
- [X] T007 [P] 新建 `server/database/schema/asset.ts`。表注释：`members`「资产成员表」、`assets`「资产表」、`asset_records`「盘点表」、`bill_exchange_rates`「汇率表」、`asset_retire_plans`「养老计划表」。同一账本同一账号至多一行资产成员，账号可空。汇率主键是账本。盘点时间与资产最近更新是毫秒，最近更新可空。养老月份是长度 7 的 `YYYY-MM`。金额为精度 14、小数 2（依赖 T002）
- [X] T008 [P] 新建 `server/database/schema/transaction.ts` 与 `server/database/schema/ai-audit.ts`。`transactions` 表注释「流水表」，记账时间是非空毫秒，时间列保留普通索引，金额为精度 14、小数 2。`transaction_images` 表注释「流水照片表」，`created_at` 为非空毫秒，流水编号可空。`ai_call_audits` 表注释「解析审计表」，`created_at` 为非空毫秒，并保留创建时间、用户加创建时间、账本加创建时间、结果加创建时间这四组索引（依赖 T002）
- [X] T009 新建 `server/database/schema/index.ts`，导出 T003 至 T008 的全部表。确认 22 张表的注释与 `specs/030-replace-data-access/data-model.md` 的描述表一致（依赖 T003 至 T008）
- [X] T010 修改 `server/database/index.ts`：用现有 `mysql2` 连接池创建 Drizzle 客户端并导出 `db`、全部表，以及事务回调参数的类型。迁移目录用 `server/config/serverRoot.ts` 解析到 `server/database/migrations`，源码运行和 `dist` 运行读同一份。本任务仍保留 Sequelize 的 `connectDB` 与模型导出，未改写的服务继续能编译（依赖 T009）
- [X] T011 在 `server` 目录执行 `db:generate`，生成 `server/database/migrations` 的基线 SQL。核对字符集 `utf8mb4` / `utf8mb4_unicode_ci`、上表全部表注释、五处 `created_at` 为非空毫秒、没有 `plan_buy_count`、预算与成员和概览年度的唯一约束已在建表语句中。不得对已有库执行这份 SQL（依赖 T010）

**检查点**: 表定义和基线 SQL 已就绪。现有服务仍用 Sequelize 启动，行为未改

---

## 阶段 3：用户故事 1 - 家人继续按现在的方式记账（优先级：P1）🎯 MVP

**目标**: 对外地址、字段、失败说明和权限不变，读写改为 Drizzle。响应里的创建时间改为毫秒数字

**独立测试**: 不改三端。用已有账本登录，打开一笔已知明细（金额、记账人、归属人、照片与之前一致），记账人改自己的账再记一笔，电脑端看一次区间汇总和家庭资产。这一次手工路径要等用户故事 2 把已有库的启动接上之后再做；本阶段先以类型检查为完成标准

### 用户故事 1 的实现

- [X] T012 [P] [US1] 改 `server/modules/access/service.ts`。账本身份仍是一次查询，不是成员则拒绝。`lockBill` 改为在调用方传入的事务里对账本行 `FOR UPDATE`。由资产、盘点、资产成员反查账本的结果不变。查询改用 `server/database/index.ts` 的 `db` 与表（依赖 T010）
- [X] T013 [P] [US1] 改 `server/modules/auth/service.ts`、`server/modules/auth/avatar-service.ts`、`server/utils/cryp.ts`。登录、注册、微信登录、绑定、注册即绑定、改资料、改口令的说明与现在相同。微信绑定仍是用户编号和 openid 各自唯一。新用户的 `created_at` 写入当前毫秒，不得写空，不得再写日期对象。身份仍只读登录凭证。不改 `server/database/ensureEncryption.ts`，留给 T026（依赖 T010）
- [X] T014 [P] [US1] 改 `server/modules/bill/service.ts`。前缀仍是 `/api/v1/bill`。创建账本、改名、删除留档、成员加入与退出的说明不变。创建者才能改名。新建账本仍复制 `server/database/initDatas.ts` 的默认分类。账本与账本成员的编号在插入前生成。`bills.created_at` 写入当前毫秒。同一次创建里账本、成员和默认分类要么全部成功，要么全部不生效（依赖 T010）
- [X] T015 [P] [US1] 改 `server/modules/catalog/service.ts`。前缀仍是 `/api/v1/billtype`。支出类型、收入类型、支付方式不混用。非创建者的说明保持原文。改类型名时仍同步流水上的类型名称。概览规则与年度数量的唯一约束冲突时，说明与现在相同（依赖 T010）
- [X] T016 [P] [US1] 改 `server/modules/budget/service.ts` 与 `server/modules/budget/spend.ts`。前缀仍是 `/api/v1/budget`。金额仍是元、两位小数。同年已存在时识别 MySQL 1062，说明保持现在的原文。累加改为列加增量，不先读再写。记一笔引起的预算已用仍与流水放在同一次事务。不得在这里合并或删除预算行（依赖 T010）
- [X] T017 [P] [US1] 改 `server/modules/plan/service.ts`。前缀仍是 `/api/v1/plan`。非成员说明保持原文。删除仍是留档（依赖 T010）
- [X] T018 [P] [US1] 改 `server/modules/admin/user-service.ts`、`server/modules/admin/bill-admin-service.ts`、`server/modules/admin/audit-list-service.ts`、`server/modules/admin/overview-service.ts`、`server/modules/admin/catalog-defaults-service.ts`。前缀仍是 `/api/v1/admin`。不是管理员时的拒绝不变。列表与详情里的 `createdAt` 改为毫秒数字。概览按创建时间筛选时，用窗口的毫秒与该列比较（依赖 T010）
- [X] T019 [P] [US1] 改 `server/utils/ai/audit.ts` 与 `server/utils/ai/rateLimit.ts`。解析审计的 `created_at` 写入当前毫秒。未确认的解析结果仍不会自动记成一笔账。日额度口径不变（依赖 T010）
- [X] T020 [US1] 在 `server` 目录执行 `pnpm typecheck`（依赖 T012 至 T019）
- [X] T021 [US1] 改 `server/modules/transaction/query-service.ts`、`server/modules/transaction/command-service.ts`、`server/modules/transaction/import-service.ts`、`server/modules/transaction/image-service.ts`、`server/modules/transaction/belong-users.ts`。前缀仍是 `/api/v1/transaction`。金额比较、日期范围、备注模糊、归属人 `FIND_IN_SET` 的命中范围不变。「全部」、一名成员与多名成员的规则不变。记账时间写入前仍用 `server/utils/dateUtil.ts` 的毫秒换算。新增、编辑、删除、导入仍在同一次事务里更新流水、当年预算和累计收支，中途失败则全部不生效。需要编号时在插入前生成。创建者清理已离开成员流水的例外不变。照片排序仍按创建时间。签名打开照片的方式不改（依赖 T012、T016、T020）
- [X] T022 [P] [US1] 改 `server/modules/overview/query-service.ts`、`server/modules/overview/mobile-view.ts`、`server/modules/overview/settlement.ts`、`server/modules/overview/settlement-route.ts`。前缀仍是 `/api/v1/overview`。非成员说明保持「不是该账本成员」。分账与区间汇总的计算方式不改（依赖 T021）
- [X] T023 [P] [US1] 改 `server/modules/asset/member-service.ts`、`server/modules/asset/asset-service.ts`、`server/modules/asset/record-service.ts`、`server/modules/asset/record-flow.ts`、`server/modules/asset/statistics-service.ts`、`server/modules/asset/exchange-service.ts`、`server/modules/asset/ledger-core.ts`、`server/modules/asset/retire-core.ts`、`server/modules/asset/month-end.ts`、`server/modules/asset/fx.ts`。前缀仍是 `/api/v1/asset`。资产带成员名称改为左连接，不使用关联加载。盘点时间仍是毫秒。行锁仍在传入的事务里。只有资源编号时仍先反查账本（依赖 T012、T020）
- [X] T024 [US1] 在 `server` 目录执行 `pnpm typecheck`。`/api/v1` 的路径不得在本故事中增删（依赖 T021 至 T023）

**检查点**: 领域服务已改用 Drizzle，类型检查通过。已有库的启动仍可能走 Sequelize，完整手工路径留到用户故事 2 之后

---

## 阶段 4：用户故事 2 - 已有账本不重建，新装仍能使用（优先级：P1）

**目标**: 第一次启动不重建已有表。补缺列、改创建时间、改表注释、检查预算。空库执行基线建表

**独立测试**: 对已有流水的库记下笔数、金额合计和预算行数后启动一次。这三项不变，最早和最晚一笔仍是原来的日期。管理端里已有创建时间仍是同一时刻，原来的空创建时间变为这次启动附近的毫秒且不再为空。不要插入非法年份或重复预算来做这项验收

### 用户故事 2 的实现

- [X] T025 [US2] 新建 `server/database/adopt-legacy.ts`，只在已有 `users` 且还没有迁移记录时由启动调用。缺资产币种、渠道、周转周期或成员账号列时补上，不改已有金额，也不改已有记账时间和盘点时间的时刻。`users`、`bills`、`user_wechats`、`transaction_images`、`ai_call_audits` 的 `created_at` 改为非空毫秒：已有日期时间按东八区墙上时间换成同一时刻，不读取数据库会话时区，原本为空的写成这次对齐当时的毫秒。若 `bills` 仍有计划购买次数则删列，不删账本行。表注释与 `specs/030-replace-data-access/data-model.md` 不一致时改成对应描述，不重建表。尚未对应账号的账本成员：已有同一账本、同一账号的不插；没有账号、未停用且姓名相同的只有一名时把账号写上；否则新增一名。预算年份小于 1971 或大于 9999、同一账本同一年多行、同一预算同一支出类型多行、或年度总额与明细之和不一致时，抛出含账本、年份和编号的错误，不合并、不删除预算行，不加会失败的唯一约束。检查通过且唯一约束还不存在时，补上预算、预算明细、成员账号、概览年度的唯一约束（依赖 T011）
- [X] T026 [US2] 改 `server/database/ensureEncryption.ts` 与新建 `server/database/seed-catalog.ts`。登录密钥已有公私钥则不更换；为空才生成。`catalog_defaults` 已有行则不重复插入；为空才写入 `server/database/initDatas.ts` 的现有名单。这两步每次启动都可以跑，因为为空才写（依赖 T010）
- [X] T027 [US2] 改 `server/database/rebuildTotals.ts`。每次启动在一次事务里按未删除流水重算每人累计收入、累计支出，以及各年预算已计入的支出。口径与 `server/modules/budget/spend.ts` 的「是否计入支出」一致。不改预算总额，不增删预算行（依赖 T010、T016）
- [X] T028 [US2] 改 `server/database/index.ts` 的 `connectDB`，按 `specs/030-replace-data-access/contracts/schema-versions.md`：数据库不存在则创建，字符集 `utf8mb4`，排序 `utf8mb4_unicode_ci`。没有 `users` 时执行迁移基线建表。已有 `users` 且没有迁移记录时调用 `server/database/adopt-legacy.ts`，不执行基线 `CREATE TABLE`。然后跑 T026 的补密钥和默认分类，再跑 T027。本任务先不要把基线写入迁移记录，留给 T029。失败时进程退出（依赖 T025、T026、T027）

**检查点**: 已有库能启动且预算行数不变。空库能建齐带表注释和非空毫秒创建时间的表。此时再次启动仍可能重复做对齐，由用户故事 3 收口

---

## 阶段 5：用户故事 3 - 以后改结构有版本，第二次启动不再重做（优先级：P2）

**目标**: 基线只记账一次。再次启动不重复补人、不重复改创建时间、不重复删计划购买次数。基线和之后的变更都可以按版本回滚

**独立测试**: 在用户故事 2 已启动过的库上再启动一次。默认分类条数、登录密钥条数、资产成员条数、预算行数都不增加。迁移记录里的基线不会再执行

### 用户故事 3 的实现

- [X] T029 [US3] 修改 `server/database/index.ts` 与 `server/database/adopt-legacy.ts`。已有库在 T025 成功之后，把基线 SQL 的摘要写入 `__drizzle_migrations`，摘要算法与 Drizzle 迁移器读取 `server/database/migrations` 时一致，避免基线被再执行。已有迁移记录的库从「只跑尚未应用的迁移」开始，不得再次调用对齐（依赖 T028）
- [X] T030 [US3] 新建 `server/database/rollback-latest.ts`，并在 `server/database/migrations` 为基线放一份反向 SQL。它不在 `connectDB` 里调用。撤销最近一次已应用的迁移（含基线）：执行该次旁边的反向 SQL，并删掉迁移记录里对应的一条。基线反向 SQL 必须把五处 `created_at` 按东八区从毫秒改回日期时间，时刻不变；对齐时补上的空值留下当时的日期时间，不能变回空。`plan_buy_count` 若已删除则加回为空列，不填历史数字。反向 SQL 不得清空其他账本数据，不得重建已有表。回滚后再次启动不得自动把刚刚撤销的变更再执行一遍（依赖 T029）

**检查点**: 连续两次启动的种子数据和预算行数稳定。最近一次已应用的变更（含基线）有单独的回滚入口

---

## 阶段 6：打磨与横切

**目的**: 去掉 Sequelize，并按快速验收核对

- [X] T031 删除 `server/database/models/`、`server/database/ensureAssetSchema.ts`、`server/database/ensureAdminSchema.ts`、`server/database/ensureBudgetSchema.ts`。`server/database/index.ts` 不再导出 Sequelize 模型或 `sequelize` 实例
- [X] T032 修改 `server/package.json`，删除 `sequelize`。`server/types/domain.ts` 删除 `WhereBag` 和 `toPlain`。`server/types/entities.ts` 删除只为模型实例准备的 `get` / `toJSON`。删除 `server/types/model.ts`。创建时间字段改为非空毫秒数字（依赖 T031）
- [X] T033 在 `server` 目录执行 `pnpm typecheck`，并确认 `server` 的源码与 `server/package.json` 不再依赖 `sequelize`（依赖 T032）
- [X] T034 按 `specs/030-replace-data-access/quickstart.md` 核对。已有库做第一次和第二次启动。另备一个没有业务表的库完成注册、建账、记一笔，不得清空正在使用的库。抽查归属人筛选、当年预算、一段日期的收支汇总、家庭资产、一张照片，以及智能解析在未配置或成功时的现有说明。不制造重复预算或非法年份（依赖 T030、T033）

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成——阻塞全部用户故事
- **用户故事 1（阶段 3）**: 依赖基础能力。改的是各领域服务，不改启动对齐
- **用户故事 2（阶段 4）**: 依赖基础能力的基线 SQL。与用户故事 1 集成后才能用已有库做手工路径
- **用户故事 3（阶段 5）**: 依赖用户故事 2 的启动顺序
- **打磨（阶段 6）**: 依赖用户故事 1、2、3

### 用户故事依赖

- **用户故事 1（P1）**: 基础能力完成后即可改服务。已有库上的手工验收必须等用户故事 2，因为未记账的已有库不能执行基线建表
- **用户故事 2（P1）**: 不依赖用户故事 1 的业务规则改写才能写对齐脚本，但切换 `connectDB` 前，服务应已改用 `db`，否则启动后仍调用已删除的路径会在打磨阶段才暴露。建议先完成用户故事 1 再切换启动
- **用户故事 3（P2）**: 依赖用户故事 2。没有第一次对齐，就不存在「第二次不再做」

### 每个用户故事内部

- 先表和连接，后服务
- 先服务改写，后切换启动
- 先记账，后删除旧模型
- 规格未要求自动化测试，不先写测试

### 并行机会

- T003 至 T008 可同时写不同表文件
- T012 至 T019 可同时改不同领域，但都依赖 T010
- T022 与 T023 可同时进行，都在 T021 的事务类型稳定之后更稳妥；若访问层的事务类型已在 T012 定下，则可与 T021 并行

---

## 并行示例：用户故事 1

```text
任务: "改 server/modules/access/service.ts"
任务: "改 server/modules/auth/service.ts 与 server/modules/auth/avatar-service.ts"
任务: "改 server/modules/bill/service.ts"
任务: "改 server/modules/catalog/service.ts"
任务: "改 server/modules/budget/service.ts"
任务: "改 server/modules/plan/service.ts"
任务: "改 server/modules/admin/ 下各服务"
任务: "改 server/utils/ai/audit.ts 与 server/utils/ai/rateLimit.ts"
```

---

## 实施策略

### 先做 MVP（用户故事 1 的代码加上用户故事 2 的启动）

1. 完成阶段 1 和阶段 2
2. 完成阶段 3，类型检查通过
3. 完成阶段 4，用已有库启动一次，核对笔数、金额和预算行数
4. **停下来验收**：登录、改自己的一笔账、看创建时间
5. 用户故事 3 与打磨完成前，不要删除 Sequelize，也不要宣称本规格完成

### 增量交付

1. 准备 + 基础能力 → 基线 SQL 可审查，服务仍用旧启动
2. 用户故事 1 → 类型检查通过，接口代码已切换
3. 用户故事 2 → 已有库不重建，空库能建表
4. 用户故事 3 → 第二次启动不再改种子和预算行
5. 打磨 → 删除 Sequelize，按快速验收收口

### 多人并行策略

1. 共同完成阶段 1 和阶段 2
2. 之后按领域分用户故事 1：一人记账，一人资产，一人账号与账本
3. 用户故事 2 和 3 由同一人接启动，避免两个人同时改 `server/database/index.ts`

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- 路径保持 `/api/v1`，不改三端和官网
- 不得合并或删除预算行，不得对已有库执行基线 `CREATE TABLE`
- 创建时间是非空毫秒；已有时刻不变；空值只在第一次对齐时补上
- 每完成一个任务或逻辑组再提交
- 避免两套数据访问同时留在最终启动路径里
