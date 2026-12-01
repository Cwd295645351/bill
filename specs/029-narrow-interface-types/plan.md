# 实现计划：按能力收缩入参与结果

**功能分支**: `029-narrow-interface-types` | **日期**: 2026-12-01 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/029-narrow-interface-types/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

93 个现有地址共用一只约 170 个可选字段的口袋，账本改名也能读到口令和汇率。本次为每项能力单独声明入参和结果，表记录按表现有列分开，并在全部替换后删除这只口袋。家人看到的成功结果、失败说明和权限不变。

技术路径：请求体改为未知，读取时按该项入参断言一次；Koa 补充声明里的任意请求体、文件和会话一并收窄，否则相交后仍是任意类型，写错字段不会编译失败。不新增校验库，不改表。电脑网页只把金额输入改成数字；手机网页、小程序和官网不改。详见 [research.md](./research.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js + Koa 2（`server/`）。`server/tsconfig.json` 已开启严格检查。

**主要依赖**: 现有 `koa-router`、Sequelize 动态模型、现有金额与日期读取。不新增库。

**存储**: MySQL 与 Redis 保持现状。不改表、不加列、不加表。

**测试**: 无新测试框架。每批以 `server` 严格类型检查为交付检查，全部完成后按 [quickstart.md](./quickstart.md) 做编译反例和一次手工路径核对。

**目标平台**: 服务端 `/api/v1`。电脑网页只改金额输入。手机网页、微信小程序和官网不改。

**项目类型**: monorepo 增量。主要动 `server/` 的类型与各领域已经存在的路由、服务签名；电脑网页只改记账和预算的金额输入。

**性能目标**: 无运行时路径变化。类型只在编译期收窄，不增加查询或往返。

**约束**: 记账、预算、分账和资产盘点入参里的金额和日期是数字。查询串里的日期文本由路由转成数字。类型字段带中文注释，注释不改变契约。多传字段忽略，不产生新的失败说明。动态模型不改成生成类型。对象存储补充声明不在本次范围。不得恢复旧 `mobile/`，不得把记账写入官网。

**规模/范围**: 10 个路由分组、93 个现有地址。引用全字段口袋的约 25 个文件，分四批替换。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.8.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。规格只收紧维护者能看见的字段，并写明成功结果和失败说明不能变。 | 通过。无新接口、无新表。分批交付，每批仍要编译并通过该批的用户结果核对。 |
| II. 多端边界不可混用 | 通过。不改官网、电脑网页、H5、小程序，不恢复旧 `mobile/`。 | 通过。源码树只有 `server/`。 |
| III. 账本隔离与记账权限 | 通过。不放宽成员、创建者、记账人规则，也不改归属人规则。创建者清理已离开成员流水的例外保持。 | 通过。身份仍只读登录凭证。退出与移出在分支后使用各自的窄参数，权限判断仍是现有函数。 |
| IV. 公开契约向后兼容 | 通过。路径、方法、`retCode` / `message` / `data` 和已有字段名不变。 | 通过。见 [contracts/http-compatibility.md](./contracts/http-compatibility.md)。多传字段继续忽略。 |
| V. 密钥与部署约束 | 通过。无新密钥、无新静态路径。文档用中文。 | 通过。登录结果的公开用户资料不含口令。会话只保留现在会写的两个凭证字段。 |
| 技术栈落点 | 通过。仍在 `server/modules/<领域>`，数据存放只继续负责表和启动数据。 | 通过。入参放在各领域目录，表记录放在 `server/types`。不重做 `sequelize.define`。 |

无门禁违规。

### 设计后复核

请求体若只在路由上下文里改成未知，而 Koa 补充声明仍是任意类型，相交结果仍是任意类型，交付检查不会失败。因此 [contracts/type-boundary.md](./contracts/type-boundary.md) 要求同时改补充声明。

筛选用的比较符号留在独立条件袋，不放进流水记录，这样金额「大于 / 介于」的查询结果不变，流水也不能再接受任意字段名。

实现顺序：边界与表记录 → 账号、账本、分类、预算、计划、管理后台、智能解析 → 记账 → 概览与分账 → 家庭资产 → 删除全字段口袋 → 按快速验收做反例和手工路径。未轮到的领域允许暂时使用旧口袋。

## 项目结构

### 文档（本功能）

```text
specs/029-narrow-interface-types/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── http-compatibility.md
│   └── type-boundary.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 再创建
```

### 源码（仓库根）

```text
server/types/domain.ts              # 请求体改为未知；删除全字段口袋；保留筛选条件袋
server/types/entities.ts            # 按表分开的业务记录
server/types/koa-extend.d.ts        # 去掉请求体、文件、会话上的任意类型

server/modules/auth/types.ts        # 登录、注册、资料、口令
server/modules/bill/types.ts
server/modules/catalog/types.ts
server/modules/budget/types.ts
server/modules/plan/types.ts
server/modules/admin/types.ts
server/modules/ai/types.ts
server/modules/transaction/types.ts # 筛选、新增、编辑、批量
server/modules/overview/types.ts
server/modules/asset/types.ts

server/modules/auth/service.ts      # 登录用户转公开资料，去掉任意类型断言
server/database/initDatas.ts        # 默认分类改用分类记录
server/database/ensureEncryption.ts # 密钥行改用自己的字段
```

各领域现有的 `router.ts` 与 `*service.ts` 只改参数和返回标注，不改业务判断。概览的分摊行、转账行和资产统计的中间点，在现有文件内就地定义。

**结构决策**: 沿用 `server/modules/<领域>`。入参跟领域走，避免再堆一个跨业务的大文件。表记录因被多个领域读取，放在 `server/types/entities.ts`。存储模型仍由 `server/database/models` 在运行时定义。

## 复杂度跟踪

> **仅当宪章检查存在必须正当化的违规时填写**

无。本次不放宽账本权限，不新增工程，不改表，不增加对用户生效的校验。
