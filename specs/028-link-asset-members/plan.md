# 实现计划：账本成员并入家庭资产成员

**功能分支**: `028-link-asset-members` | **日期**: 2026-11-30 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/028-link-asset-members/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

账本成员自动成为家庭资产成员，没有账号的家人仍是自定义成员。退出或被移出时只停用这名资产成员，资产、盘点和养老计划留在原处，家庭资产各页先不显示；再次加入恢复同一人及其原数据。年度对账和养老月均按账号对照，不再比名字。创建者可以改、删记账人已离开本账本的流水，不能改仍在籍的其他成员记的账。

技术路径：不新建表、不新增接口。资产成员增加可空账号编号，启动时补列并回填。创建、加入、退出、移出和改昵称同步这一行。资产读取排除已停用成员，直接按资产编号写入时拒绝。记账编辑和删除放宽创建者对已离开记账人的例外。三端成员页按「是否已对应账本账号」关掉改名和隐藏，流水页按同一例外显示入口。详见 [research.md](./research.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js + Koa 2（`server/`）；电脑端 Vue 3 + Vite（`frontend/`）；H5 Vue 3（`mobile-h5/`）；小程序原生 + TypeScript（`miniapp/`）。

**主要依赖**: 现有资产成员、账本创建/加入/退出、昵称更新、资产统计与对账、记账编辑和删除。不新增库。

**存储**: MySQL。`members` 增加可空 `user_id`。沿用 `is_del` 表示隐藏和停用。无新表。补列与回填放在现有启动补表里，可重复执行。

**测试**: 无新测试框架。按 [quickstart.md](./quickstart.md) 手工验收，对照两份契约。

**目标平台**: 电脑网页 `/pc/`、移动端 H5 `/mobile/`、微信小程序。后端前缀仍是 `/api/v1`。官网不改。

**项目类型**: monorepo 增量。改账本、账号、资产、记账四个现有领域，以及三端资产成员页和流水改删入口。同步用户手册。

**性能目标**: 回填只在启动时按现有账本成员走一遍。日常打开资产仍是原来的按账本查询，只是关联未停用成员。家庭账本的数据量下不增加往返。

**约束**: 不恢复旧 `mobile/`。不把记账放进官网。不新增「已隐藏名单」或自定义成员恢复。不改收入只能一人、支出可多人的归属规则。不在退出时删除流水或改挂资产。宪章原则 III 的例外已写入 3.8.0。

**规模/范围**: 一名账本成员在一个账本里对应一名资产成员。三端文案和入口一起改。历史规格里的旧句子不回改。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.8.0）。原则 III 已写明创建者可以改、删记账人已离开本账本的流水。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只改名单对应、停用恢复和一类流水权限。自定义成员、创建者不能退出、流水保留仍在。 | 通过。无新表、无新路径。手册冲突已列入交付，不得只改界面。 |
| II. 多端边界不可混用 | 通过。电脑、H5、小程序都已有家庭资产和记账。官网与旧 `mobile/` 不碰。资产组成仍只在电脑端，但数字排除停用成员。 | 通过。三端只改现有成员页和流水入口。 |
| III. 账本隔离与记账权限 | 通过。账本隔离不变。创建者改、删已离开成员的流水是 3.8.0 写明的唯一例外。在籍他人的账仍然只有本人能改。 | 通过。例外只看记账人是否还在 `bill_users`，不看归属人。 |
| IV. 公开契约向后兼容 | 通过。成员列表只追加 `linked`。不改路径和原有字段名。停用后资产从合计消失是规格要求的结果变化。 | 通过。见两份契约。旧客户端对已对应成员发改名或隐藏会失败，数据不变。 |
| V. 密钥与部署约束 | 通过。无新密钥、无新静态路径。文档用中文。 | 通过。无环境变量。 |
| 技术栈落点 | 通过。仍在 `server/modules/asset`、`bill`、`auth`、`transaction`，以及三端现有页面。 | 通过。见下方源码树。 |

### 设计后复核

停用不用新状态，资产和盘点行不改。列表、合计、趋势、四笔钱、月历、桑基、对账和养老共用「成员未删除」这一条件。按资产编号进入的编辑和盘点单独拒绝，避免知道编号的人在停用期间改盘点。

对账和养老在资产成员已有账号编号时按编号找账本成员。自定义成员固定为未匹配，文案不再提同名。

创建者例外放在现有编辑和删除函数内。三端按钮与这两处使用同一条件，避免一端能点、接口拒绝。

实现顺序：宪章 3.8.0 已完成 → 补列与回填 → 创建/加入/退出/昵称同步 → 资产读取排除与写入拒绝，并在选中成员消失时回到「全部」 → 对账和养老按账号 → 记账权限 → 三端成员页与流水入口 → 用户手册 → 按快速验收对三端。

## 项目结构

### 文档（本功能）

```text
specs/028-link-asset-members/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── asset-member.md
│   └── departed-transaction.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 再创建
```

### 源码（仓库根）

```text
server/database/
├── models/asset.ts                 # members.user_id
└── ensureAssetSchema.ts            # 补列与可重复回填

server/modules/bill/service.ts      # 创建、加入、退出、移出时同步资产成员
server/modules/auth/service.ts      # 昵称同步到已对应资产成员，含已停用
server/modules/asset/
├── member-service.ts               # linked、同名拒绝、账本成员不可改名和隐藏
├── asset-service.ts                # 列表与写入排除已停用成员
├── statistics-service.ts           # 总览、四笔钱、月历、趋势、桑基
├── ledger-core.ts                  # 年度对账按账号
├── retire-core.ts                  # 养老月均按账号
├── month-end.ts                    # 月底余额排除已停用成员
└── record-flow.ts                  # 盘点入口拒绝已停用成员的资产

server/modules/transaction/command-service.ts   # 创建者可改删已离开记账人的流水

frontend/src/views/asset/           # 成员弹窗：账本成员只读，文案
frontend/src/views/record/Record.vue            # 创建者看见已离开成员流水的改、删

mobile-h5/src/views/asset/MembersView.vue
mobile-h5/src/views/bill-detail/BillDetailView.vue
mobile-h5/src/views/record-search/RecordSearchView.vue
mobile-h5/src/views/record-edit/RecordEditView.vue
mobile-h5/src/components/RecordForm.vue

miniapp/miniprogram/packageAsset/pages/members/
miniapp/miniprogram/packageDetail/pages/bill-detail/
miniapp/miniprogram/packageDetail/pages/record-search/
miniapp/miniprogram/packageDetail/pages/record-edit/
miniapp/miniprogram/components/record-form/

docs/用户手册.md                    # 3.2、10.1、权限表与问答
.specify/memory/constitution.md     # 已升到 3.8.0，写明例外
```

**结构决策**: 沿用现有四端落点。资产成员仍是 `members`，用账号编号区分账本成员和自定义成员，不另建对照表。

## 复杂度跟踪

> **仅当宪章检查存在必须正当化的违规时填写**

| 违规项 | 为何需要 | 更简单方案及否决原因 |
|--------|----------|----------------------|
| 原则 III：创建者可以改、删记账人已离开本账本的流水 | 流水留下后，若仍只有本人能改，离开者自己记的账没有人能清理。规格把清理权只给创建者，且人一回来例外即消失 | 退出时删除该成员的全部流水会毁掉家庭历史。允许创建者改所有人的流水会碰到仍在籍成员的账，规格明确禁止。该例外已写入宪章 3.8.0 |
