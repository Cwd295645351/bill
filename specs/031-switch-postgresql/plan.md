# 实现计划：把账本库换成 PostgreSQL

**功能分支**: `031-switch-postgresql` | **日期**: 2026-12-02 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/031-switch-postgresql/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

服务端继续用 Drizzle，驱动和方言改为 PostgreSQL。已有账本从已经对齐的 MySQL 一次性复制过去，条数和金额必须一致。启动只根据迁移记录执行尚未应用的迁移，不查询 `users` 是否存在，也不再对齐旧表。核对通过后删除复制脚本和 `mysql2`。电脑网页、手机网页、微信小程序和官网不改。现行说明改为 PostgreSQL。详见 [research.md](./research.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js + Koa 2（`server/`）。编译目标仍是 CommonJS。

**主要依赖**: 新增 `pg`。继续用现有 `drizzle-orm` 与 `drizzle-kit`，方言改为 PostgreSQL。复制期间临时使用 `mysql2`，核对通过后从依赖和锁文件中删除。

**存储**: PostgreSQL 为账本正本。Redis 不动。表结构见 [data-model.md](./data-model.md)。迁移文件仍放在 `server/database/migrations/`，由服务根目录解析，不依赖 `dist/`。会话时区固定东八区。

**测试**: 无新测试框架。交付检查是 `server` 类型检查，加上核对通过后源码不再依赖 `mysql2`。行为按 [quickstart.md](./quickstart.md) 做一次复制、两次启动，并另测一个空库。

**目标平台**: 服务端 `/api/v1`。三端和官网不发版。部署说明覆盖 Linux 与 Windows。

**项目类型**: monorepo 增量。只改 `server/` 的连接、表定义、少量手写 SQL，以及仍在指导当前系统的文档。

**性能目标**: 不增加一次业务请求里的往返次数。列表、筛选和汇总仍是现在的查询次数。启动时的累计重算保持现在的全表重算。复制是一次性离线动作，不进入请求路径。

**约束**: 旧库未对齐则拒绝复制，不改旧库。新库已有业务行时拒绝写入，除非明确覆盖。金额按十进制字符串搬运。布尔值从 `0`/`1` 转为假与真。时刻不平移。密钥不进源码。不得恢复旧 `mobile/`，不得把记账写入官网。历史规格 030 及更早不改写。

**规模/范围**: 22 张业务表原样复制。手写方言差异集中在归属人筛选、按毫秒取年份、照片可查看标记和三处重复键判断。文档 6 处现行说明改为 PostgreSQL。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.9.0）。原则 II、V 已改为 PostgreSQL 与 `PG_USER`、`PG_PASSWORD`。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。规格写明已有账本整份保留，用户可见结果不变。范围是这一次换库，不是重写产品。 | 通过。不新增对外地址。验收用旧库的笔数和金额对照。 |
| II. 多端边界不可混用 | 通过。宪章已改为 PostgreSQL + Redis。只改 `server/` 和现行说明。不改四端，不引入第二套后端。 | 通过。源码树只有 `server/` 与列出的文档。核对通过后不与 MySQL 驱动并行。 |
| III. 账本隔离与记账权限 | 通过。不改成员、创建者、记账人和归属人规则。 | 通过。身份仍只读登录凭证。归属人仍按逗号整段匹配。 |
| IV. 公开契约向后兼容 | 通过。路径和字段不变。结构变更有版本。空结构可以删表撤销；有账本之后退回靠保留的旧库，规格已写明。 | 通过。见 [contracts/http-compatibility.md](./contracts/http-compatibility.md)、[contracts/schema-versions.md](./contracts/schema-versions.md) 与 [contracts/data-copy.md](./contracts/data-copy.md)。 |
| V. 密钥与部署约束 | 通过。新库账号只放环境变量。宪章已改为 `PG_USER`、`PG_PASSWORD`，配置文件为 `server/config/db.ts`。文档用中文。 | 通过。登录密钥仍只在表空时生成，不写入源码。部署说明改为 PostgreSQL 的安装与备份。 |
| 技术栈落点 | 通过。领域仍在 `server/modules/<领域>`。连接、表和启动数据仍在 `server/database`。 | 通过。不另做仓储层。复制脚本用完即删，不成为新的长期模块。 |

无未说明的门禁违规。临时保留 `mysql2` 只为完成复制，理由写在复杂度跟踪。

### 设计后复核

复制与启动分开。启动路径不再识别「有用户表但没有迁移记录」的旧 MySQL。承接旧账时，先只建表，再复制，再启动；启动发现密钥和默认分类已在，就不再插入。

新库基线的反向 SQL 只删除空表。它不承担「把 PostgreSQL 变回 MySQL」的职责。

实现顺序：表定义与连接改为 PostgreSQL 并重新生成基线 → 改三处方言和重复键 → 启动改为建库、迁移、表注释、补空表、重算 → 编写并执行复制，核对条数和金额 → 删除复制脚本与 `mysql2` → 改其余现行文档。宪章已先行修订。对外仍是一次切换。

## 项目结构

### 文档（本功能）

```text
specs/031-switch-postgresql/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── http-compatibility.md
│   ├── schema-versions.md
│   └── data-copy.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 再创建
```

### 源码（仓库根）

```text
server/database/
├── schema/                  # 改为 pg-core；列含义不变
├── migrations/              # 删除 MySQL 基线后按 PostgreSQL 重新生成
├── index.ts                 # pg 连接池、东八区、建库与启动顺序
├── migrate.ts               # 结果行与 $1 占位符
├── rollback-latest.ts      # 同上；基线反向 SQL 为删空表
├── copy-from-mysql.ts      # 仅复制期间存在，核对通过后删除
├── ensureEncryption.ts      # 保持表空才写密钥
├── seed-catalog.ts          # 保持表空才写默认分类
└── rebuildTotals.ts         # 保持每次启动重算

server/config/db.ts          # MYSQL_CONF 改为 PG_CONF
server/drizzle.config.ts     # 方言 postgresql
server/modules/transaction/belong-users.ts
server/modules/asset/ledger-core.ts
server/modules/transaction/image-service.ts
server/modules/auth/service.ts
server/modules/budget/service.ts
server/modules/catalog/service.ts
server/package.json          # 增加 pg；核对后移除 mysql2

readme.md
deploy/linux.md
deploy/windows.md
docs/后端分层方案.md
.specify/memory/constitution.md
.specify/templates/plan-template.md
server/.env.example
```

删除 `server/database/adopt-legacy.ts`。三端和官网不在本次源码树里。编号 030 及更早的规格不在修改范围内。

**结构决策**: 沿用 `server/database` 负责连接、表、迁移和一次性复制，`server/modules/<领域>` 只改方言差异。不新建仓储目录。复制不进入 `connectDB`。

## 复杂度跟踪

| 违规项 | 为何需要 | 更简单方案及否决原因 |
|--------|----------|----------------------|
| 复制期间临时依赖 `mysql2` | 旧账仍在 MySQL，核对前必须能读取 | 长期保留该驱动会让交付物继续依赖旧库。外部装载工具不在仓库里，布尔和金额核对难以和表清单放在一起 |
| 宪章原则 II、V 改写数据库名称 | 规格要求现行宪章与当前运行时一致。已修订为 3.9.0 | 不改宪章则后续规划仍会把 MySQL 当成现行存储 |
| 有数据之后不以删表作为业务回滚 | 删表会毁掉已核对的账本 | 把创建时间改回日历时间只适用于旧 MySQL 对齐，新库没有那种列。退回以保留的旧库为准 |
