# 实现计划：PC 运营后台信息架构升级

**功能分支**: `040-pc-admin-ops` | **日期**: 2026-12-16 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/040-pc-admin-ops/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

在既有 PC 运营后台（023）上增量交付可排查的运营面：安全事件列表 + 总览「今日失败 / 今日暂停 / 在跑 AI 流」；AI 审计按能力、错误分类、账本、日期筛选，「已停止」与助手 intent、CSV 导出；管理操作记录默认类型与密钥轮换；账本详情成员时间线（含新建时的「创建」）；用户详情「最近安全事件」与跨 Tab 跳转。

各端登录/成员/默认类型主流程只增加可检索写入，文案与暂停规则不变。不改 H5 / 小程序 / 官网管理入口；不做用户侧最近登录、手工解锁、访问日志页。

技术路径见 [research.md](./research.md)；表与实体见 [data-model.md](./data-model.md)；HTTP 见 [contracts/admin-ops-api.md](./contracts/admin-ops-api.md)；验收见 [quickstart.md](./quickstart.md)。

## 技术上下文

**语言/版本**: TypeScript；后端 Node.js + Koa 2（`server/`）；PC Vue 3 + Vite（`frontend/`）。

**主要依赖**: 既有 Drizzle + PostgreSQL、Redis（仅继续服务登录防护与 AI 日额度，不承担安全事件历史）、koa-router、`ResModel`、PC Element Plus 与现有 `views/admin` 约定。

**存储**: PostgreSQL 新表 `security_events`、`action_logs`；`ai_call_audits` 增加可空 `intent`。启动走既有 `runMigrations`。Redis 不存安全事件历史。在跑流仍用进程内 `activeStreamCount()`。

**测试**: 无新测试框架；`server` 执行 `pnpm typecheck`；按 [quickstart.md](./quickstart.md) 手工验收。

**目标平台**: 后端 `/api/v1/admin/*` 扩展；PC `/pc/` 运营页。写入钩子挂在既有 `/api/v1/common/*` 与账本/默认类型路径，三端登录行为不变。

**项目类型**: monorepo 增量；主改 `server/modules/admin`、`server/modules/auth`、`server/modules/bill`、`server/utils/ai/audit.ts`、`frontend/src/views/admin`、`docs/用户手册.md` 第 17 节。

**性能目标**: 家庭规模；列表分页默认 20、上限 100；审计导出上限 5000 行；总览聚合按东八区今日窗口，打开总览应在可接受交互时间内完成（对齐 SC-001）。

**约束**: 管理接口继续 `requireAdmin`（`ADMIN_USER_ID`）；公开登录契约形状不变；审计/安全事件不得含密码、openid、token、prompt、密钥；写入失败不得改变主流程；总览趋势窗口仍仅 7/30 日；规格中文。

**规模/范围**: 单管理员；两个新侧栏；安全事件从本功能上线起记；导出截断须提示。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.10.1）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只扩展运营后台与可检索摘要，clarify 边界清晰。 | 通过。见 research/contracts；不回灌历史、不建日志中心、不改暂停算法。 |
| II. 多端边界不可混用 | 通过。改 PC + API；H5/小程序/官网不加管理面。 | 通过。源码树仅 `server/` + `frontend/src/views/admin` + 手册；登录写入对三端透明。 |
| III. 账本隔离与记账权限 | 通过。后台仍不下钻流水；不提供解绑；成员时间线只记录前台既有加入/退出/移除/创建。 | 通过。契约禁止管理员移除成员按钮；不新增解绑事件与入口。 |
| IV. 公开契约向后兼容 | 通过。管理接口只增字段与新路径；登录成功体不改形状。 | 通过。`overview`/`users/:id`/`bills/:id`/`ai-audits` 只追加可选查询与响应字段；迁移可回滚。 |
| V. 密钥与部署约束 | 通过。`ADMIN_USER_ID` 仍环境变量；规格中文；来源地址仅管理员可见。 | 通过。data-model 与契约写明禁止字段；导出不得含 prompt/密钥。 |
| 技术栈落点 | 通过。管理 API 仍 `server/modules/admin`；PC `views/admin`。 | 通过。写入辅助放 `server/utils/ops-record.ts`，对齐 `utils/ai/audit.ts`。 |

无未通过的门禁。

### 设计后复核

选定方案与 research 一致：两张新表 + `intent` 列；`writeSecurityEvent` / `writeActionLog` 失败只打日志；现网全部来源过频拒绝都记（`pwd`/`cap`/`wx`）；总览失败/暂停从 `security_events` 按东八区今日计数；在跑流读 `activeStreamCount()`；账本详情一次返回该账本全部成员变更；AI 审计筛选与导出扩现有列表服务；PC 侧栏加两项并用 provide/inject 跳转。实现顺序：迁移与写入钩子 → 安全事件 API + 总览数字 → AI 审计增强 → 管理操作页 → 成员时间线与详情跳转 → 手册。

## 项目结构

### 文档（本功能）

```text
specs/040-pc-admin-ops/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── admin-ops-api.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 再创建
```

### 源码（仓库根）

```text
server/
  database/
    schema/security-event.ts     # 新建 security_events
    schema/action-log.ts         # 新建 action_logs
    schema/ai-audit.ts           # 增 intent 可空列
    schema/index.ts              # 导出
    migrations/0002_admin_ops.sql
    migrations/0002_admin_ops.down.sql
    migrations/meta/_journal.json
  utils/ops-record.ts            # 新建：writeSecurityEvent / writeActionLog（失败不抛）
  utils/ai/audit.ts              # 可选 intent 入库
  http/client-channel.ts         # 新建：尽力推断 pc/h5/miniapp/unknown
  modules/
    admin/
      router.ts                  # 扩 overview、ai-audits；增 security-events、action-logs、export
      overview-service.ts
      audit-list-service.ts
      security-event-service.ts  # 新建
      action-log-service.ts      # 新建
      user-service.ts            # recentSecurity、recentAi.billName
      bill-admin-service.ts      # memberEvents
      catalog-defaults-service.ts
      types.ts
    auth/router.ts               # 登录/绑定/暂停拒绝/过频/登出写入
    auth/limit.ts                # 暂停开始时写 login_paused
    auth/service.ts              # 改密吊销、密钥轮换成功写入
    bill/service.ts              # 创建/加入/退出/移除写入
    ai/chat-service.ts           # intent 传入 writeAiAudit

frontend/src/views/admin/
  Admin.vue                      # 侧栏两项；provide 跳转
  OverviewPanel.vue
  AiAuditsPanel.vue
  UsersPanel.vue
  BillsPanel.vue
  SecurityEventsPanel.vue        # 新建
  ActionLogsPanel.vue            # 新建
  api.ts

docs/用户手册.md                  # §17
```

**结构决策**: 查询与鉴权仍在 `modules/admin`；跨领域写入抽到 `utils/ops-record.ts`，避免 `bill` 反向依赖 `admin`。不把 access.log 做成产品页。不改 `mobile-h5/`、`miniapp/`、`website/`。

## 复杂度跟踪

无宪章违规，不填本表。
