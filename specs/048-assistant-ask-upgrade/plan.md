# 实现计划：账本助手问数加深

**功能分支**: `048-assistant-ask-upgrade` | **日期**: 2026-12-29 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/048-assistant-ask-upgrade/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

在现有只读助手上加深问数，一次交付：常见中文问法答准、年报结构同源、分类失败 fail-open、结算/资产/计划只读、结构图、额度可见与电脑端示例。不做小程序入口、可写助手与去页面核对。

技术路径：

1. **相对时间**：补「上个月 / 去年 / 前年」完整自然月年；「近几个月」默认含当月的近 3 个完整自然月；「本周」计算仍为近 7 天，**对外标签改为「近 7 天」**。
2. **明细工具**：`list_transactions` 接类型名 / 归属人名 / 金额阈值；观察同时给总笔数与合计；`items` / `total` / `sumMoney` 同一过滤并与记账页同样筛选一致（问支出含类型「基金」）；未点明种类则与记账页默认列表一致。问「花了多少」走概览汇总。
3. **年报工具**：回传分类、成员、各月、洞察摘要，禁止只用 `rawKeys` 截断。
4. **闸门**：分类失败或 JSON 无法识别时按 `followup` 进入只读问数，不得默认 `reject_off_topic`。
5. **三只新只读工具**：结算（`getSettlement`，非累计收入）、资产总览 + 四笔钱、未完成计划。
6. **结构图**：服务端由本轮问数结果生成白名单 `citationsJson`（仅图规格，`sources` 为空），前端按规格画 Mermaid；**不得**让模型在正文里写图源码，**不得**提供去页面核对。
7. **额度 peek**：新增 `GET /api/v1/ai/quota`，不计次；电脑欢迎区补齐与 H5 同类示例。

详见 [research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)、[quickstart.md](./quickstart.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js + Koa 2（`server/`）。电脑 React 19 + Vite（`frontend/`）。移动端 H5 React 19（`mobile-h5/`）。

**主要依赖**:

- 复用：`ai`、`@ai-sdk/react`、`markstream-react`、既有 Domain（`transaction.getList`、`overview.getBlance` / `getAnnualReport` / `getSettlement`、`budget.getList`、`asset.getAssetOverview` / `getFourMoneySummary`、`plan.getList`、`catalog.loadTypeLists`）。
- 新增前端：`mermaid` ≥11（`markstream-react` 可选 peer，两端显式安装以便结构图渲染）。
- 不新增 AI 供应商、不换 SDK。

**存储**: 不新建表。结构图规格写入既有 `ai_chat_messages.citations_json`（`sources` 为空）。日额度仍 Redis；新增只读 peek，不改 INCR 口径。

**测试**: `server/test` 用 `node:test` 补相对时间、闸门 fail-open、图规格校验、明细合计口径。前端无单测框架，以 build/lint + [quickstart.md](./quickstart.md) 十五句对照手工验收。

**目标平台**: 后端 `/api/v1`；电脑网页 `/pc/`；移动端 H5 `/mobile/`。微信小程序、运营后台、官网登录后记账**不改**；官网仅帮助文案。

**项目类型**: monorepo 增量（`server/modules/ai` + `frontend` 助手组件 + `mobile-h5` 助手组件 + 手册/帮助）。

**性能目标**: 合法问数发出后 **10s 内**感知进度；整轮硬超时约 **60s**；工具循环 `maxSteps ≤ 5`（图由服务端从工具结果派生，不占一步）。额度 peek **200ms 内**返回。明细默认列出 **30** 条。

**约束**: 只读；金额与页面同源；强制会话 `billId`；审计不落聊天正文；图不得写入助手可读正文；不提供去页面核对；旧解析 / 年报对外契约与计次兼容；标识符英文、注释与文档中文。

**规模/范围**: 服务端工具与闸门增量 + citations 契约 + 两端助手 UI（图、额度、电脑示例）+ 文档。单人约 5～8 日（含对照验收）。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.14.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。在既有只读助手上加深问数，不做项已写明。 | 通过。不重做会话骨架；手册 7.6 / 12.6 与官网帮助同步。 |
| II. 多端边界不可混用 | 通过。只改服务端、PC、H5 与官网帮助；小程序不做入口。 | 通过。代码落点见源码树；不跨端引用组件。 |
| III. 账本隔离与记账权限 | 通过。只读；成员校验；工具强制当前 `billId`。 | 通过。额度 peek / 会话 / 偏好仍按成员拒绝。 |
| IV. 公开契约向后兼容 | 通过。chat 流式协议保持；citations 为可选扩展；新增 GET quota。 | 通过。见 [contracts/](./contracts/)。 |
| V. 密钥与部署约束 | 通过。不新增密钥；文档中文。 | 通过。`mermaid` 为前端依赖，不含密钥。 |
| 技术栈落点 | 通过。AI 领域仍在 `server/modules/ai`。 | 通过。PC `frontend/src/components/assistant`；H5 `mobile-h5/src/components/assistant`。 |

无未通过的门禁。宪章不必升版。

### 设计后复核

- 分类失败 fail-open 后，规则快拒与明显跑题（分类**成功**）行为不得回退。
- `citations_json` 只存白名单图规格，`sources` 为空，不得存完整 tool observation。
- 不提供去页面核对；H5 离开全屏助手页后模块级 `chatRegistry` 必须保住本轮，再进助手不得变空白。
- 结构图画不出时正文仍出，图位「图暂不可用」。
- parse-batch / parse-one / parse-image / annual-narrative 对外路径、成功形状与计次不变。

## 项目结构

### 文档（本功能）

```text
specs/048-assistant-ask-upgrade/
├── spec.md
├── plan.md              # 本文件
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── readonly-tools.md
│   ├── ai-chat-citations.md
│   ├── ai-quota.md
│   └── ui-assistant-ask-upgrade.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks 生成；本命令不创建
```

会话 / 偏好 / 流式 chat 基线契约沿用 `specs/038-pc-readonly-assistant/contracts/`，本切片只写增量。

### 源码（仓库根）

```text
server/modules/ai/
├── relative-range.ts              # 改：上个月/去年/前年/近几个月/本周标签
├── intent-gate.ts                 # 改：fail-open；补结算/资产/计划意图
├── agent-runtime.ts               # 改：系统提示；本轮工具结果交给 citations 组装
├── citations.ts                   # 新建：由图接白名单；sources 为空
├── chat-service.ts                # 改：落库 citations；流式 data part
├── chat-store.ts                  # 改：appendTurn 已支持 citations，补历史回放透传
├── router.ts                      # 改：GET /quota
├── schema.ts                      # 改：quota 查询校验
├── tools/
│   ├── index.ts                   # 改：注册新工具
│   ├── list-transactions.ts       # 改：类型/归属人/金额/总笔数与合计
│   ├── get-annual-report.ts       # 改：分类/成员/各月/洞察摘要
│   ├── get-overview-balance.ts    # 可改：描述补上个月/近几个月
│   ├── get-settlement.ts          # 新建
│   ├── get-asset-summary.ts       # 新建（总览 + 四笔钱摘要）
│   └── get-open-plans.ts          # 新建
└── ...                            # parse / narrative 不改对外行为

server/utils/ai/rateLimit.ts       # 改：增加 peekDailyQuota（GET，不 INCR）
server/test/modules/ai.test.ts     # 改：schema
server/test/modules/ai-relative-range.test.ts   # 新建
server/test/modules/ai-citations.test.ts        # 新建

frontend/src/components/assistant/
├── assistant-markdown.tsx         # 改：启用 mermaid；失败占位
├── assistant-citations.tsx        # 新建：结构图；不渲染核对入口
├── AssistantThread.tsx            # 改：示例问题、额度、引用区
├── AssistantFab.tsx               # 改：额度展示
├── use-assistant-chat.ts          # 改：读取 message metadata / 历史 citations
└── api.ts                         # 改：getQuota

frontend/src/routes/layout/bill/$billId/
├── record.tsx                     # 改：search 接收 beginDate/endDate/type
├── overview.tsx                   # 改：search 接收时间范围
├── budget.tsx                     # 改：search 接收 year
└── annual-report.tsx              # 改：search 接收 year（若尚未从 URL 读）

mobile-h5/src/components/assistant/
├── assistant-markdown.tsx         # 改：同 PC mermaid
├── assistant-citations.tsx        # 新建
├── AssistantThread.tsx            # 改：额度、引用区（示例已有）
└── use-assistant-chat.ts          # 改：历史 citations；离开页会话保留（已有 registry）

mobile-h5/src/api/assistant.ts     # 改：getQuota
mobile-h5/src/views/overview/OverviewView.tsx          # 改：读 beginDate/endDate/year
mobile-h5/src/views/record-search/RecordSearchView.tsx # 已有 query；补齐缺口
mobile-h5/src/views/budget/BudgetView.tsx              # 改：读 year
mobile-h5/src/views/asset/OverviewView.tsx / FourView.tsx / plan/PlanView.tsx  # 既有路由不改

frontend/package.json              # 改：mermaid
mobile-h5/package.json             # 改：mermaid

docs/用户手册.md                   # 改：7.6、12.6
website/content/help/ledger-assistant.md
```

**结构决策**: 沿用 `server/modules/ai` 领域落点与两端各自 `components/assistant`；不新建共享包。图走既有 `citations_json`，避免加表。不提供去页面核对。目标页既有查询串（如预算下钻）不改无条件打开时的默认行为。

## 复杂度跟踪

> **仅当宪章检查存在必须正当化的违规时填写**

本切片无宪章违规。下列为**必要复杂度**说明（非违规）：

| 项 | 为何需要 | 更简单方案及否决原因 |
|----|----------|----------------------|
| 服务端派生图规格，前端再画 Mermaid | 规格禁止模型写图源码，金额必须同源 | 模型输出 mermaid 围栏 — 数字易编造，已否决 |
| 三只新工具而非塞进 overview | 结算 / 资产 / 计划各有 Domain 口径 | 一只万能工具 — 观察过大、易串口径 |
| 目标页既有查询串 | 预算下钻等仍用 query，与助手无关 | 为助手核对新开一套路由 — 已取消核对 |
| 额度 peek 独立 GET | 打开面板就要看到剩余，且不得占次 | 复用 chat 占次接口 — 违反 FR-013 |
