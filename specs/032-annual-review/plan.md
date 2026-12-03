# 实现计划：年度回顾

**功能分支**: `032-annual-review` | **日期**: 2026-12-03 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/032-annual-review/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

文中「年报」即规格里的「年度回顾」，接口与目录名用 `annual-report`，菜单名用「年度回顾」。

电脑网页新增「年度回顾」，一次看清所选自然年的总支出、总投资、总消费、总收入、粗算结余、分类、同比、成员负担、十二个月和规则洞察。未选年份时按本次时区取今年，缺省东八区。文字须点击后才生成，失败时数字仍在。年报不列近五年，也不回答「近两年」「近两个月」。

技术路径：概览模块新增 `GET /api/v1/overview/annual-report`，复用现有支出判定、`1015` 投资判定和已保存年度数量的分账。区间收支补上服务端算好的总消费，电脑概览左侧改读该字段。近五年趋势只改地址为 `GET /api/v1/overview/fiveYearCost`，响应不变，旧地址删除。文字走 `POST /api/v1/ai/annual-narrative`，服务端重算同一份年报后再做单次补全。详见 [research.md](./research.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js + Koa 2（`server/`）。电脑网页 Vue 3 + Vite（`frontend/`）。

**主要依赖**: 现有 `countsAsExpense`、`isInvestCost`、`fixMoney`、`buildSettlement`、`getCosts`、预算年度明细、`chatCompletions`、日额度与 `writeAiAudit`。时区校验用 `Intl.DateTimeFormat`。十二个月柱状复用电脑端已有的 ECharts。不新增图表库，不新增表。

**存储**: 继续使用记账、账本成员、概览规则、年度数量和预算明细。年报与洞察不入库。文字正文不入库；有账本的调用仍写入现有 `ai_call_audits`，不含提示词和正文。无迁移。

**测试**: 仓库无强制自动化测试门禁。按 [quickstart.md](./quickstart.md) 手工验收，对照 [contracts/](./contracts/)。

**目标平台**: 电脑网页 `/pc/` 与后端 `/api/v1`。H5、小程序、官网和已关停的旧 `mobile/` 不改页面。

**项目类型**: monorepo 增量。后端改 `server/modules/overview`、`server/modules/budget`（只导出已有年度读取）、`server/modules/ai`、`server/utils/timezone.ts`。电脑端新增 `frontend/src/views/annual-report/`，并改概览左侧与导航。同步 `docs/用户手册.md`。

**性能目标**: 打开或切换年份后，2 秒内看到该年数字。一次请求只读所选年与上一年的记账，不为近五年再扫一遍。不做缓存。

**约束**: 历史年界用进程东八区的 dayjs，与现有近五年同一套。请求时区只决定「今年」。总投资只认 `1015`。年报不读「按累计收入分」。分摊只复述已保存年度数量。非成员说明为「不是该账本成员」。文字占用与批量解析相同的每人每日次数，查看年报不计次。

**规模/范围**: 一个新年报接口，一个文字接口，一次经规格批准的路径改名，一个电脑新页面。不改记账、预算配置、概览规则和手机页面。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.9.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只加年度回顾和总消费的服务端字段。近五年的列与算法不动。关闭「按累计收入分」的整年概览结果保持为对照基准。 | 通过。不新表。年报复用现有判定和分账，不另写投资规则。 |
| II. 多端边界不可混用 | 通过。新页面只在电脑端。手机继续只看区间概览，不出现年度回顾或近五年。官网与旧 `mobile/` 不改。 | 通过。导航新项只加在电脑账本菜单。H5 与小程序无路由。 |
| III. 账本隔离与记账权限 | 通过。非成员看不到金额。年报不改记账人、归属人或预算。 | 通过。两个新接口都先做成员校验。文字不写账。 |
| IV. 公开契约向后兼容 | 有条件通过。区间收支只追加 `consumptionCost`。近五年路径从 `threeYearCost` 改为 `fiveYearCost` 是规格 FR-008 点名的不兼容变更，旧地址不再返回数据。运行中的调用只有电脑概览。 | 通过。见契约。成功体原有字段保留；新字段可忽略。 |
| V. 密钥与部署约束 | 通过。继续用现有 `AI_API_KEY` 等环境变量。无新密钥，无新静态部署路径。文档用中文。 | 通过。审计不落密钥、提示词和正文。 |
| 技术栈落点 | 通过。年报在 `server/modules/overview`。文字在 `server/modules/ai`。电脑页面自带 `api.ts` 与 `router.ts`。 | 通过。见下方源码树。 |

无未通过的门禁。宪章不必升版。用户手册在交付时更新。

### 设计后复核

所选年与上一年的年界都用进程 `TZ=Asia/Shanghai` 的 `startOf('year')` / `endOf('year')`，与 `getCosts` 相同。`timezone` 只在未传 `year` 时用 `Intl` 取今年，并在响应里回显；非法时区直接拒绝。

总消费在服务端用 `fixMoney(总支出 - 总投资)` 算一次。电脑概览左侧改读区间收支里的新字段。手机概览改为读取这一字段，金额与现在在服务端相减的结果相同，页面不改。

成员负担对该自然年调用现有 `buildSettlement`，数量只用已保存配置，不打开累计收入。同比和洞察都从这两年的汇总推导，不把模型输出当数字。

文字接口在成员校验通过之后自己再算一遍年报，不采用浏览器传来的金额。未配置、超限、超时或正文不合格时只返回错误说明，页面保留上一次年报查询的结果。

实现顺序建议：年度聚合与年报接口 → 区间收支总消费与五年路径改名 → 电脑年报页和概览左侧 → 洞察 → 文字接口与按钮 → 手册 → 按快速验收走电脑页面。

## 项目结构

### 文档（本功能）

```text
specs/032-annual-review/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── overview-annual-report.md
│   ├── overview-five-year-cost.md
│   └── ai-annual-narrative.md
├── checklists/requirements.md
└── tasks.md
```

### 源码（仓库根）

```text
server/utils/timezone.ts                         # 从解析模块抽出的 IANA 校验与「今天」的年
server/modules/ai/parse-service.ts               # 改为调用上述时区工具，解析行为不变
server/modules/overview/
├── router.ts                                    # 年报路由；fiveYearCost 替换 threeYearCost
├── query-service.ts                             # 区间收支增加 consumptionCost；按年取数供年报复用
├── annual-report.ts                             # 所选年汇总、同比、十二个月
├── insights.ts                                  # 四条固定规则
├── types.ts                                     # 年报与五年趋势的类型名改为近五年
└── mobile-view.ts                               # 总消费改读区间收支字段，页面不改
server/modules/budget/service.ts                 # 导出已有的某年预算只读查询
server/modules/ai/router.ts                      # POST /ai/annual-narrative
server/modules/ai/narrative-service.ts           # 派生事实清单、单次补全（JSON 分段）、正文检查
server/utils/ai/client.ts                        # chatCompletions 增加可选 temperature；默认不传，仅年度文字用 0.4，批量解析等其他调用不变

frontend/src/router/helpers.ts                   # 账本页签增加 annual-report
frontend/src/components/layout/hooks/use-layout.ts
frontend/src/views/annual-report/                # 新页面，自带 api.ts、router.ts
frontend/src/views/overview/
├── api.ts                                       # 五年趋势改走 fiveYearCost
└── hooks/use-type-chart.ts                      # 左侧总消费改读 consumptionCost

docs/用户手册.md                                 # 第 3.5 节、第 7 节
```

**结构决策**: 年报放在概览模块，因为口径与区间收支、分账和近五年相同。文字放在现有 AI 模块，复用客户端、额度和审计。电脑端按宪章新建页面目录，不把年报塞进已经分为左右栏的概览页。手机只在服务端改总消费的取值位置。

## 复杂度跟踪

| 违规项 | 为何需要 | 更简单方案及否决原因 |
|--------|----------|----------------------|
| 删除 `GET /overview/threeYearCost` | 规格 FR-008 已批准。路径写成三年，实际是五年 | 两个地址并存会让旧名继续误导。运行中的调用只有电脑概览，同一批改掉 |
| 文字生成后拒绝不合格正文 | 规格要求 3 到 5 段，且不得出现年报及其派生金额之外的金额 | 原样展示模型输出，无法保证卡片数字仍是唯一权威 |
