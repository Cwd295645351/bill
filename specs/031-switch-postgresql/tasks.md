---
description: "把账本库换成 PostgreSQL 的任务列表"
---

# 任务列表：把账本库换成 PostgreSQL

**输入**: `/specs/031-switch-postgresql/` 下的设计文档

**前置条件**: plan.md（必须）、spec.md（用户故事必须）、research.md、data-model.md、contracts/

**测试**: 规格不新增测试框架。本列表不写自动化测试任务。基础能力和用户故事 1 改完后在 `server` 目录执行 `pnpm typecheck`。复制、两次启动和空库按 `specs/031-switch-postgresql/quickstart.md` 验收。

**组织方式**: 按用户故事分组，以便每个故事可独立实现与验收。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1、US2、US3）
- 描述中须含确切文件路径

## 路径约定

- 后端源码在 `server/`，不是 `src/`
- 不改 `frontend/`、`mobile-h5/`、`miniapp/`、`website/`，不恢复 `mobile/`，不改 `docs/用户手册.md`
- 不改 `specs/030-replace-data-access/` 及更早规格
- 契约：`specs/031-switch-postgresql/contracts/http-compatibility.md`、`specs/031-switch-postgresql/contracts/schema-versions.md`、`specs/031-switch-postgresql/contracts/data-copy.md`
- 表与注释：`specs/031-switch-postgresql/data-model.md`

## 阶段 1：准备（共享基础设施）

**目的**: 加上 PostgreSQL 驱动。复制完成前暂留 `mysql2`，避免复制脚本无法编译

- [x] T001 修改 `server/package.json`：依赖加入 `pg`。保留 `drizzle-orm`、`drizzle-kit` 和现有 `db:generate`。本任务不删除 `mysql2`，留给复制脚本，直到 T032

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 表定义、迁移和启动改为 PostgreSQL。是否执行迁移只看迁移记录，不看 `users` 表是否存在

**⚠️ 关键**: 本阶段完成前，不得开始用户故事实现

- [x] T002 修改 `server/config/db.ts` 与 `server/.env.example`。运行配置改为 `PG_HOST`、`PG_PORT`（默认 5432）、`PG_USER`、`PG_PASSWORD`、`PG_DATABASE`（默认 `bill`）。`PG_USER` 与 `PG_PASSWORD` 缺失时拒绝启动。口令不得写进源码。服务启动不得再要求 `MYSQL_*`。`.env.example` 里可以暂时注明旧库账号只给复制脚本使用（依赖 T001）
- [x] T003 修改 `server/database/schema/define-table.ts` 与 `server/database/schema/columns.ts`。表声明改为 `pgTable`，中文说明仍记在 `tableComments`。金额仍是精度 14、小数 2，读出是元。创建时间仍是非空毫秒整数。是否类字段仍是布尔，不得改回整数（依赖 T001）
- [x] T004 [P] 修改 `server/database/schema/auth.ts`。`users` 表注释「用户表」，`user_wechats` 表注释「微信绑定表」，`encryptions` 表注释「登录密钥表」。三表主键为长度 36 的字符，插入前由应用生成。`user_wechats.user_id` 与 `openid` 各自唯一。`users.created_at` 与 `user_wechats.created_at` 为非空毫秒整数。`incomes`、`expenses` 为精度 14、小数 2。`users` 含账号、口令、昵称、头像、是否留档（依赖 T003）
- [x] T005 [P] 修改 `server/database/schema/bill.ts`。`bills` 表注释「账本表」，`bill_users` 表注释「账本成员表」。主键为长度 36 的字符。`bills` 不含计划购买次数。`bills.created_at` 为非空毫秒整数。字段为名称、创建者、是否留档，以及账本成员的账本、用户、加入时的显示名（依赖 T003）
- [x] T006 [P] 修改 `server/database/schema/catalog.ts` 与 `server/database/schema/catalog-defaults.ts`。表注释：`bill_cost_types`「支出类型表」、`bill_income_types`「收入类型表」、`bill_pay_methods`「支付方式表」、`bill_overview_rules`「概览规则表」、`bill_overview_rule_years`「概览年度表」、`catalog_defaults`「默认分类表」。支出类型与收入类型的主键是类型编号加账本，支付方式的主键是方式编号加账本，默认分类的主键是种类加编号。概览年度同一规则同一年一行，另有账本加年份的普通索引。单价和数量为精度 14、小数 2（依赖 T003）
- [x] T007 [P] 修改 `server/database/schema/plan.ts` 与 `server/database/schema/budget.ts`。`bill_plan_buys` 表注释「计划表」。`bill_budgets` 表注释「年度预算表」，同一账本同一年一行，年份是整数。`bill_budget_details` 表注释「预算明细表」，同一年度同一支出类型一行。预算金额为精度 14、小数 2。主键为长度 36 的字符。不在列上另加 1971 到 9999 的检查；未对齐的旧库由复制脚本拒绝（依赖 T003）
- [x] T008 [P] 修改 `server/database/schema/asset.ts`。表注释：`members`「资产成员表」、`assets`「资产表」、`asset_records`「盘点表」、`bill_exchange_rates`「汇率表」、`asset_retire_plans`「养老计划表」。同一账本同一账号至多一行资产成员，账号可空，多个空账号互不冲突。汇率主键是账本。盘点时间与资产最近更新是毫秒，最近更新可空。养老月份是长度 7 的 `YYYY-MM`。金额为精度 14、小数 2（依赖 T003）
- [x] T009 [P] 修改 `server/database/schema/transaction.ts` 与 `server/database/schema/ai-audit.ts`。`transactions` 表注释「流水表」，记账时间是非空毫秒，时间列保留普通索引，金额为精度 14、小数 2，归属人编号仍是逗号分隔字符串。`transaction_images` 表注释「流水照片表」，`created_at` 为非空毫秒，流水编号可空，是否可查看是布尔。`ai_call_audits` 表注释「解析审计表」，`created_at` 为非空毫秒，并保留创建时间、用户加创建时间、账本加创建时间、结果加创建时间这四组索引（依赖 T003）
- [x] T010 核对 `server/database/schema/index.ts` 仍导出全部表。22 张表的中文说明必须与 `specs/031-switch-postgresql/data-model.md` 的描述表一致，不新增表，不加数据库外键（依赖 T004 至 T009）
- [x] T011 修改 `server/drizzle.config.ts`。方言改为 `postgresql`，凭证只读 `PG_*`，不得把口令写进该文件。schema 仍指向 `server/database/schema/index.ts`，输出目录仍是 `server/database/migrations`（依赖 T002、T010）
- [x] T012 删除 `server/database/migrations` 里的 MySQL 基线、反向 SQL 和 `meta/`。在 `server` 目录执行 `db:generate`，生成 PostgreSQL 基线。核对：没有 `ENGINE=InnoDB`，五处 `created_at` 为非空毫秒，没有 `plan_buy_count`，预算、预算明细、资产成员、概览年度的唯一约束仍在，金额为精度 14、小数 2。为该基线写反向 SQL，只按相反顺序 `DROP TABLE`。不得对正在使用的旧库执行这份 SQL（依赖 T011）
- [x] T013 [P] 修改 `server/database/migrate.ts`。改用 `pg` 的查询结果（`rows`）和 `$1` 占位符。查表使用 `information_schema`，条件为当前 schema。已应用的迁移不得再执行。回滚挂起与 `MIGRATE_FORWARD` 的现有语义保留（依赖 T001、T012）
- [x] T014 [P] 修改 `server/database/rollback-latest.ts`。连接、占位符和结果形状与 T013 相同。执行迁移目录里的反向 SQL 并删除对应的一条迁移记录。基线反向只删除空表，不得把创建时间改回日历时间（依赖 T001、T012）
- [x] T015 修改 `server/database/index.ts`，并删除 `server/database/adopt-legacy.ts`。用 `pg` 连接池创建 Drizzle 客户端，会话时区固定 `Asia/Shanghai`。库不存在时先连维护库 `postgres` 再建库，编码 UTF8；库名只允许字母、数字和下划线。启动顺序按 `specs/031-switch-postgresql/contracts/schema-versions.md`：只根据迁移记录执行尚未应用的迁移，不得查询 `users` 是否存在来选择路径；然后按 `tableComments` 写表注释；密钥或默认分类为空才补；再重算累计。不得补列、不得改创建时间、不得删除计划购买次数、不得按旧库规则补资产成员。事务类型改为 PostgreSQL 的事务回调（依赖 T012、T013）
- [x] T016 在 `server` 目录执行 `pnpm typecheck`（依赖 T014、T015）

**检查点**: 空的 PostgreSQL 可以建表并启动。迁移不再根据 `users` 表是否存在走另一条路径。旧库对齐脚本已删除

---

## 阶段 3：用户故事 1 - 家人换库后仍按现在的方式记账（优先级：P1）🎯 MVP

**目标**: 对外地址、字段、失败说明和权限不变。归属人筛选、按毫秒取年份、照片可查看和重复键在 PostgreSQL 上得到与现在相同的结果

**独立测试**: 不改三端。本阶段以类型检查和手写 SQL 的口径为完成标准。用已有账本登录、改账、按归属人筛选的完整路径，等用户故事 2 把旧账写入新库后再按 `specs/031-switch-postgresql/quickstart.md` 做

### 用户故事 1 的实现

- [x] T017 [P] [US1] 修改 `server/modules/transaction/belong-users.ts`。去掉 `FIND_IN_SET`。按逗号把归属人编号拆成整段再判断包含，单人、多人和「全部」的命中范围与 `specs/031-switch-postgresql/contracts/http-compatibility.md` 一致。空名单仍表示不限归属人（依赖 T015）
- [x] T018 [P] [US1] 修改 `server/modules/asset/ledger-core.ts`。去掉 `FROM_UNIXTIME`。在东八区会话中把记账毫秒换成秒后再取年份。同一笔在年末、年初所属的年份必须与换库前一致（依赖 T015）
- [x] T019 [P] [US1] 修改 `server/modules/transaction/image-service.ts`。照片是否可查看写成布尔真值，不得再写整数 `1`。排序更新仍按调用方给出的下标，编号仍走参数绑定（依赖 T015）
- [x] T020 [P] [US1] 修改 `server/modules/auth/service.ts`。重复键沿错误本身或 `cause` 识别 SQLSTATE `23505`，不再看 MySQL `1062`。账号或微信重复时用户看到的说明与现在相同（依赖 T015）
- [x] T021 [P] [US1] 修改 `server/modules/budget/service.ts`。同年预算已存在时同样识别 `23505`，说明保持现在的原文。金额仍是元、两位小数。累加仍是列加增量（依赖 T015）
- [x] T022 [P] [US1] 修改 `server/modules/catalog/service.ts`。唯一约束冲突时识别 `23505`，说明与现在相同。支出类型、收入类型、支付方式仍不混用（依赖 T015）
- [x] T023 [US1] 在 `server` 目录执行 `pnpm typecheck`。`/api/v1` 的路径不得增删，响应字段名不得改。不得改 `server/modules/transaction/command-service.ts`、`server/modules/transaction/import-service.ts`、`server/modules/budget/spend.ts` 的事务边界：记一笔、导入和预算累加仍是同一次完成，失败则全部不生效（依赖 T017 至 T022）

**检查点**: 方言差异已去掉，类型检查通过。已有账本还在旧库，尚未复制

---

## 阶段 4：用户故事 2 - 已有账本完整搬入新库，空库仍能使用（优先级：P1）

**目标**: 把已经对齐的旧账一次性写入新库，条数和金额一致。空库不经复制也能注册并记一笔

**独立测试**: 按 `specs/031-switch-postgresql/contracts/data-copy.md`，对一份已对齐旧库复制后比对行数、流水金额合计、用户累计收支合计、最早和最晚毫秒。另用一个没有业务表的 PostgreSQL 只启动一次，完成注册、创建账本并记一笔

### 用户故事 2 的实现

- [x] T024 [US2] 新建 `server/database/copy-from-mysql.ts`，并在 `server/package.json` 增加只手动执行的复制脚本。它不得被 `server/database/index.ts` 的 `connectDB` 调用。旧库 `users.created_at` 不是整数时刻，或账本仍有计划购买次数时，拒绝复制且不改旧库。新库任一业务表已有行时拒绝；仅当 `COPY_REPLACE=1` 时先清空 `specs/031-switch-postgresql/data-model.md` 列出的业务表，不得清空迁移记录。复制这 22 张表，不复制旧库的迁移记录。金额以十进制字符串写入。布尔列把旧库的 `0` 写成假、`1` 写成真。毫秒原样写入。表不存在时只执行迁移，不得顺带生成登录密钥或默认分类。结束后比对每张表行数、流水金额合计、用户累计收入合计、累计支出合计、流水最早和最晚毫秒；任一项不一致则非零退出并写明项目（依赖 T015、T023）
- [x] T025 [US2] 在 `server` 目录执行 `pnpm typecheck`。另备一个没有业务表的 PostgreSQL，不要写入旧账，启动一次：必须能注册、创建账本并记一笔，再次查询能看到这笔账。新账本的默认支出类型、收入类型和支付方式与现在新建账本时一致。不得清空正在使用的旧库。确认复制脚本不在启动路径上（依赖 T024）

**检查点**: 旧账可以进入新库且合计一致。未对齐的旧库会被拒绝。空库可以独立记账

---

## 阶段 5：用户故事 3 - 核对通过后不再需要旧库（优先级：P2）

**目标**: 核对通过后，安装和启动不再要求 MySQL。再次启动不重复密钥、默认分类和资产成员。现行说明改为 PostgreSQL

**独立测试**: 在已核对的新库上再启动一次，默认分类条数、登录密钥条数、资产成员条数不增加。交付说明不再要求安装 MySQL。依赖声明不再包含 `mysql2`

### 用户故事 3 的实现

- [x] T026 [P] [US3] 修改 `readme.md`。启动所需的数据库账号改为 `PG_USER`、`PG_PASSWORD`，主机、端口、库名改为 `PG_HOST`、`PG_PORT`、`PG_DATABASE`。不得再把 MySQL 写成当前账本库（依赖 T002）
- [x] T027 [P] [US3] 修改 `deploy/linux.md` 与 `deploy/windows.md`。安装、账号、备份和排障改为 PostgreSQL。备份不得再写 `mysqldump`。默认端口 5432。连接失败的说明改为新库账号或服务未启动（依赖 T002）
- [x] T028 [P] [US3] 修改 `docs/后端分层方案.md`。存储和连接描述改为 PostgreSQL，去掉把当前实现写成 MySQL 或 `mysql2` 的句子（依赖 T015）
- [x] T029 [P] [US3] 已修订 `.specify/memory/constitution.md` 至 3.9.0。原则 II 的后端运行时为 Node.js + Koa 2 + PostgreSQL + Redis。原则 V 的数据库账号为 `PG_USER`、`PG_PASSWORD`，配置文件为 `server/config/db.ts`。其他原则未改。实施时若被改回 MySQL，必须改回上述表述
- [x] T030 [P] [US3] 修改 `.specify/templates/plan-template.md` 的存储举例，默认例子改为 PostgreSQL，避免以后的计划继续把 MySQL 当成当前库（依赖 T002）
- [x] T031 [US3] 按 `specs/031-switch-postgresql/quickstart.md` 做完「搬迁」和「第二次启动」。搬迁必须包含：用原密码登录、改自己的一笔再删掉验收新增、按归属人筛选、打开当年预算、看一段日期的收支汇总和家庭资产、打开一张原有照片、跨年前后那一笔的年份与搬迁前一致。第二次启动后，默认分类条数、登录密钥条数、资产成员条数、预算行数都不增加，基线不得再执行一次。空库注册记账已在 T025 完成，本任务不重复。确认换库前不得丢弃旧库（依赖 T024、T025）
- [x] T032 [US3] 仅在 T031 核对通过后，删除 `server/database/copy-from-mysql.ts`，从 `server/package.json` 和锁文件移除 `mysql2`，并删掉 `server/.env.example`、`server/config/db.ts` 里为复制暂时留下的 `MYSQL_*`。若源库当时连不上、核对未做，本任务停住并说明，不得把 `mysql2` 留成长期依赖的最终状态（依赖 T031）

**检查点**: 服务只连 PostgreSQL。现行说明与宪章一致。历史规格未改

---

## 阶段 6：打磨与横切

**目的**: 确认范围没有扩到三端，也没有改写历史规格

- [x] T033 [P] 在 `server` 目录执行 `pnpm typecheck`。T032 完成后，业务源码和 `server/package.json` 不得再出现 `mysql2`。`specs/031-switch-postgresql/` 里把 MySQL 写成搬迁来源的句子除外（依赖 T023、T032）
- [x] T034 核对未修改 `frontend/`、`mobile-h5/`、`miniapp/`、`website/`、`docs/用户手册.md`，以及 `specs/030-replace-data-access/` 和更早规格（依赖 T026 至 T030）

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖 T001。完成前不得开始用户故事
- **用户故事 1（阶段 3）**: 依赖 T015 的 PostgreSQL 连接
- **用户故事 2（阶段 4）**: 依赖用户故事 1 的方言改完，否则复制后的筛选和年份验收会对不上
- **用户故事 3（阶段 5）**: 文档可在连接配置完成后写。删除 `mysql2` 必须等复制核对通过
- **打磨（阶段 6）**: 依赖用户故事 3

### 用户故事依赖

- **用户故事 1（P1）**: 基础能力完成后即可改方言。完整手工记账验收依赖用户故事 2 的复制结果
- **用户故事 2（P1）**: 依赖用户故事 1。空库启动本身在 T015 已具备，本故事补上旧账复制
- **用户故事 3（P2）**: 依赖用户故事 2 的核对。文档任务不依赖复制是否已经跑完

### 每个用户故事内部

- 先连接和表，再改手写 SQL
- 先复制并核对，再删除旧库驱动
- 本故事的类型检查通过后再进入下一故事

### 并行机会

- T004 至 T009 可并行
- T013 与 T014 可并行
- T017 至 T022 可并行
- T026 至 T030 可并行

---

## 并行示例：用户故事 1

```bash
# 基础连接完成后，同时改这几处方言：
任务: "修改 server/modules/transaction/belong-users.ts"
任务: "修改 server/modules/asset/ledger-core.ts"
任务: "修改 server/modules/transaction/image-service.ts"
任务: "修改 server/modules/auth/service.ts"
任务: "修改 server/modules/budget/service.ts"
任务: "修改 server/modules/catalog/service.ts"
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1 和阶段 2
2. 完成阶段 3 的方言与类型检查
3. 用一个空的 PostgreSQL 启动，确认能建表
4. 停在这里时，旧账还没有搬过去，不能当成已经换库完成

### 增量交付

1. 准备与基础能力：服务能连上 PostgreSQL，迁移只看迁移记录
2. 用户故事 1：筛选、年份、照片和重复键的结果与现在相同
3. 用户故事 2：旧账条数和金额一致，空库能记一笔
4. 用户故事 3：删掉 `mysql2`，现行说明改为 PostgreSQL
5. 每一步都不改三端，也不改历史规格

### 多人并行策略

1. 一起完成 T001 至 T003
2. 之后可拆开：一人改各领域表定义（T004 至 T009），另一人准备迁移执行器（T013）
3. T015 完成后再分头改用户故事 1 的六个文件
4. 复制核对由一人执行；文档五份可同时改

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- 启动不得再用 `users` 表是否存在来决定是否迁移
- 复制脚本是临时的。核对未通过时不得删除，也不得把 `mysql2` 留成长期依赖
- 不新增对外地址，不改响应字段名
- 可在阶段 2 或阶段 3 的检查点停下，此时还没有搬旧账
