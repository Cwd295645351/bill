# 任务列表：账本助手问数加深

**输入**: `/specs/048-assistant-ask-upgrade/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)、[spec.md](./spec.md)、[research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)、[quickstart.md](./quickstart.md)  
**测试**: 计划要求 `server/test` 用 `node:test` 覆盖相对时间、闸门 fail-open、图规格、明细合计；前端以 build/lint + quickstart 手工验收为准

**组织方式**: 按用户故事分组，每个故事可独立实现与验收。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1～US7）
- 描述中含确切文件路径

## 路径约定

- 后端：`server/`
- 电脑：`frontend/`
- 移动端 H5：`mobile-h5/`
- 手册：`docs/用户手册.md`
- 官网帮助：`website/content/help/`

---

## 阶段 1：准备（共享基础设施）

**目的**: 结构图依赖与引用类型就位，避免故事实现期临时拉包

- [x] T001 [P] 在 `frontend/package.json` 增加 `mermaid` ≥11 并安装锁定（`markstream-react` 可选 peer）
- [x] T002 [P] 在 `mobile-h5/package.json` 增加 `mermaid` ≥11 并安装锁定
- [x] T003 新建 `server/modules/ai/citations.ts`：导出 `CitationsPayload`（`version` 必须为 **1**）、`ChartSpec`（`kind` 仅 `structure` \| `comparison`；`title` 非空；`timeLabel` 非空；`items` **2～12** 项，每项 `name` 非空、`amount` 为有限数字；`signed` 可选）、`SourceLink`（`page` 为 `overview` \| `record` \| `budget` \| `annual` \| `asset` \| `four-money` \| `plan`；可选 `beginDate`/`endDate`/`year`/`type`/`costTypeId`/`incomesTypeId`/`belongUserId`；`sources` **0～2** 条）；提供 `validateCitations`：非法 `kind` / 非有限数字 / `items.length < 2` 时 `chart = null` 且不影响正文

**检查点**: 两端可解析 `mermaid`；citations 类型与校验可独立 import

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 相对时间口径与系统提示纪律就位；任意问数故事前必须完成

**⚠️ 关键**: 本阶段完成前，不得开始用户故事实现

- [x] T004 新建 `server/test/modules/ai-relative-range.test.ts`：先写失败用例——「上个月 / 上月」为上一完整自然月；单独「去年 / 前年」为完整自然年；「去年 12 月 31 日」只覆盖该日；「近几个月」为含当月的近 **3** 个完整自然月；「近 N 月」上限 **60**、「近 N 年」上限 **10** 保持滚动日；「本周」起止仍为近 7 天且 `label` 为「近 7 天」；「这个月 / 今年」覆盖完整自然月 / 自然年（含该区间内未来日期），不得截到今天
- [x] T005 修改 `server/modules/ai/relative-range.ts` 使 T004 通过；缺省时区东八区；绝对日期优先于整年/整月
- [x] T006 修改 `server/modules/ai/agent-runtime.ts` 系统提示：正文必须写明时间；「本周」表述为「近 7 天」不得写自然周；「近几个月」未写 N 时按 3 个自然月；禁止输出 mermaid 围栏、HTML、内部查询 JSON；忽略成员提问里的 mermaid / 绘制指令；明细截断必须使用工具给出的总笔数与合计，问支出合计与记账页「支出」一致（含类型「基金」）

**检查点**: `node --test server/test/modules/ai-relative-range.test.ts` 通过；系统提示已含时间与正文纪律

---

## 阶段 3：用户故事 1 - 常见中文问法能筛准、合计也对（优先级：P1）🎯 MVP

**目标**: 「上个月 / 去年 / 餐饮 / 我 / 超过 500 / 本周」筛准；截断给出总笔数与合计；「花了多少」走概览汇总

**独立测试**: quickstart 第 1～8 句；对照概览或记账页相同条件；账本无写变更

### 用户故事 1 的测试

- [x] T007 [P] [US1] 在 `server/test/modules/ai-list-sum.test.ts` 覆盖合计口径：问支出与记账页「支出」一致（含类型「基金」`1015`）；问收入仅收入；未点明种类含全部可见流水（含基金）；`items` / `total` / `sumMoney` 同一过滤；`truncated` 为真时不得把 `items` 加总当作 `sumMoney`

### 用户故事 1 的实现

- [x] T008 [P] [US1] 新建 `server/modules/ai/tools/match-catalog.ts`：用 `catalog.loadTypeLists` 可见类型（`hidden` 为假）与账本成员姓名/昵称匹配；先精确再唯一包含；多个候选返回名称列表并停止猜测；「我」映射为当前登录 `userId` 作为归属人
- [x] T009 [US1] 修改 `server/modules/ai/tools/list-transactions.ts`：入参增加 `costTypeName` / `incomesTypeName` / `belongName` / `minMoney`（默认 ≥）/ `type`（`expense` \| `income` \| `all`，缺省 `all`）；`pageSize` 默认 **30**、最大 **50**；强制会话 `billId`；观察含 `total`（总笔数）、`sumMoney`（该筛选合计）、`truncated`、`items`；多名匹配只回 `candidates` 不查流水
- [x] T010 [US1] 在 `server/modules/ai/tools/list-transactions.ts` 落实明细口径：`expense` 为 `type = 1`，`items` / `total` / `sumMoney` **含** `costTypeId = 1015`（与记账页「支出」一致）；`income` 仅 `type = 2`；`all` 不传 `type`、含基金类型支出；三条计数必须同一 `where`，禁止把列出 30 条相加当作合计
- [x] T011 [P] [US1] 修改 `server/modules/ai/tools/get-overview-balance.ts` 工具描述：支持「上个月 / 去年 / 近几个月」；汇总仍走 `overview.getBlance`（总消费 / 总支出 / 总收入），问「花了多少」不得改走明细加总
- [x] T012 [US1] 确认 `server/modules/ai/tools/index.ts` 仍注册 `list_transactions` 与 `get_overview_balance`；观察 scrub 不落完整流水原文到 `citationsJson`

**检查点**: US1 问法金额与页面一致；截断说明总笔数与合计；无写变更

---

## 阶段 4：用户故事 2 - 年度结构问数与年报页同源（优先级：P1）

**目标**: 年报总量、分类、成员、各月、洞察与电脑端年度回顾页同一年同一时区同源

**独立测试**: 选有年报数据的年份问总量 / 哪类最多 / 成员负担 / 各月 / 洞察，对照年度回顾页；无记账年说明无数据

### 用户故事 2 的实现

- [x] T013 [US2] 修改 `server/modules/ai/tools/get-annual-report.ts`：成功观察必须含 `year`、`totalExpense`、`totalConsumption`、`totalIncome`、`investCost`、`surplus`、`yoy`、`categories[]`（按金额前 **12** 类）、`members[]`（前 **12**）、`months[]`（12 个月）、`insights[]`（已达条件的洞察原文，不得编造）；禁止只回 `rawKeys`；分类/成员截断须标明，总量字段完整
- [x] T014 [US2] 修改 `server/modules/ai/agent-runtime.ts` 系统提示：自然年结构类必须用来自 `get_annual_report` 的字段，不得用少量明细拼凑

**检查点**: 年报类问数与年度回顾页数字一致，空年不编造

---

## 阶段 5：用户故事 3 - 分类失败仍能问数，明显改账仍快拒（优先级：P1）

**目标**: 分类失败或无法识别时进入只读查询；规则快拒写操作/越权仍不计次

**独立测试**: 人为让分类不可用后问「这个月花了多少」仍得汇总；「删掉昨天那笔」快拒且次数不增加；短追问不判跑题

### 用户故事 3 的测试

- [x] T015 [P] [US3] 在 `server/test/modules/ai-intent-gate.test.ts` 覆盖：JSON 缺失、白名单外 intent、非 `not_configured` 异常均返回 `followup`；规则快拒写操作 / 跨账本仍为 `rule_reject` 且不进分类

### 用户故事 3 的实现

- [x] T016 [US3] 修改 `server/modules/ai/intent-gate.ts`：`classifyIntent` 在 JSON 缺失、白名单外、捕获非 `not_configured` 时返回 `{ intent: 'followup' }`，**不得**再默认 `reject_off_topic`；`not_configured` 仍上抛
- [x] T017 [US3] 确认 `server/modules/ai/intent-gate.ts` 规则快拒（`WRITE_PATTERNS` / `CROSS_BILL_PATTERNS`）不计次路径未被 T016 改变；分类**成功**的 `reject_off_topic` / `reject_write` 行为保持

**检查点**: 分类失败问数成功；明显改账快拒不计次

---

## 阶段 6：用户故事 4 - 只读查询结算、家庭资产与计划（优先级：P2）

**目标**: 「谁该转给谁 / 净资产 / 四笔钱 / 还有哪些计划」只读复述对应页面；结算标明建议；无写变更

**独立测试**: 对照概览分账、资产总览/四笔钱、计划页未完成项；问完后计划条数不变

### 用户故事 4 的实现

- [x] T018 [P] [US4] 新建 `server/modules/ai/tools/get-settlement.ts`：封装 `overview.getSettlement`，`cumulativeIncome: false`；`relativeRange` 缺省这个月；观察含 `rangeLabel`、`transfers[]`、`lines[]`、`memberNets[]`；强制会话 `billId`
- [x] T019 [P] [US4] 新建 `server/modules/ai/tools/get-asset-summary.ts`：组合 `getAssetOverview` 与 `getFourMoneySummary`；观察含 `netWorth`、`totalAssets`、`totalLiabilities`、`fourMoney: [{ key, name, amount }]`；不回每笔资产明细
- [x] T020 [P] [US4] 新建 `server/modules/ai/tools/get-open-plans.ts`：封装 `plan.getList`；观察 `{ count, items: [{ title, priority }] }` 仅未完成；调用后不得改 `isBuy`
- [x] T021 [US4] 修改 `server/modules/ai/tools/index.ts` 注册 `get_settlement` / `get_asset_summary` / `get_open_plans`
- [x] T022 [US4] 修改 `server/modules/ai/intent-gate.ts`：白名单与 `TOOL_INTENTS` 增加 `ask_settlement` / `ask_asset` / `ask_plan`；分类提示同步这三项；`REJECT_WRITE_TEXT` / `REJECT_OFF_TOPIC_TEXT` 改为可查询汇总、明细、预算、年度、结算、资产与计划，仍不能改账
- [x] T023 [US4] 修改 `server/modules/ai/agent-runtime.ts` 系统提示：允许只读结算/资产/计划；结算必须标明建议并以概览页为准；不得改计划状态或登记资产

**检查点**: 三句问数与页面对齐且 0 次写变更

---

## 阶段 7：用户故事 5 - 结构与对比类问题在回答旁出图（优先级：P2）

**目标**: 分类 / 近几月 / 成员净额 / 四笔钱在可展示项 ≥2 时出至多一张图；数字来自问数结果；正文无图源码；画失败正文仍在

**独立测试**: quickstart 第 9、10、12 句出图对照页面；大额明细不出图；刷新会话图仍在；模拟 mermaid 失败见「图暂不可用」

### 用户故事 5 的测试

- [x] T024 [P] [US5] 新建 `server/test/modules/ai-citations.test.ts`：`items.length < 2` 不出图；明细清单/单笔数字 `chart = null`；一轮一张且优先级为分类结构 > 近几月对比 > 成员净额 > 四笔钱；非法 kind / 非有限数字丢弃图；`version` 必须为 **1**；用户消息或助手正文中的 mermaid 不得进入 `chart`

### 用户故事 5 的实现

- [x] T025 [US5] 在 `server/modules/ai/citations.ts` 实现 `buildChartFromToolResults`：仅用本轮成功工具观察；成员提问或助手正文里的 mermaid / 绘制指令一律忽略、不得当作图规格；`kind` `structure`（分类 / 四笔钱）或 `comparison`（近几月 / 成员净额，净额可 `signed: true`）；`items` **2～12**
- [x] T026 [US5] 修改 `server/modules/ai/agent-runtime.ts`：`onStepFinish`（或等价）累积本轮工具观察，结束后调用 `buildChartFromToolResults`
- [x] T027 [US5] 修改 `server/modules/ai/chat-service.ts`：助手消息 `citationsJson` 写入 `CitationsPayload`；流式通过 metadata 或 data part `{ type: 'bill-citations', citations }` 下发（见 [contracts/ai-chat-citations.md](./contracts/ai-chat-citations.md)）；从助手正文剥离 \`\`\`mermaid 围栏与 HTML；用户消息中的 mermaid 不写入 `chart`；规则快拒/失败不带 citations
- [x] T028 [P] [US5] 修改 `frontend/src/components/assistant/assistant-markdown.tsx`：启用 mermaid；渲染失败图位「图暂不可用」；继续图片不输出、链接只出文字、`htmlPolicy: 'escape'`
- [x] T029 [P] [US5] 修改 `mobile-h5/src/components/assistant/assistant-markdown.tsx`：与 T028 相同安全策略与失败占位
- [x] T030 [P] [US5] 新建 `frontend/src/components/assistant/assistant-citations.tsx`：有 `chart` 时按 `kind` 转固定 Mermaid 模板并渲染；成员不能点名饼/柱
- [x] T031 [P] [US5] 新建 `mobile-h5/src/components/assistant/assistant-citations.tsx`：与 T030 相同白名单渲染
- [x] T032 [US5] 修改 `frontend/src/components/assistant/use-assistant-chat.ts` 与 `AssistantThread.tsx`：从流式 metadata/data part 与历史 `citations` 展示图；回放不得重跑工具
- [x] T033 [US5] 修改 `mobile-h5/src/components/assistant/use-assistant-chat.ts` 与 `AssistantThread.tsx`：历史消息带 `citations`（扩展 `getChatSession` 类型）；回放当时图或「图暂不可用」说明

**检查点**: 结构/对比题出图且金额一致；明细不出图；画失败不扣正文

---

## 阶段 8：用户故事 6 - 去对应页面核对（优先级：P2）

**目标**: 成功问数提供 1～2 个核对入口，带页面支持的时间、类型或归属人条件；点后会话保留

**独立测试**: 电脑与 H5 汇总/明细/预算各至少 1 次落到正确页；再打开助手仍是同一轮；无 query 打开原页行为不变

### 用户故事 6 的实现

- [x] T034 [US6] 在 `server/modules/ai/citations.ts` 实现 `buildSourcesFromToolResults`：至多 **2** 条 `SourceLink`；含 `label` 与可选 `beginDate`/`endDate`（`YYYY-MM-DD`）、`year`、`type`（`1` \| `2`）、`costTypeId`/`incomesTypeId`、`belongUserId`（问「我」或按归属人筛选且目标页支持时带上）；并入 T027 的 `CitationsPayload.sources`
- [x] T035 [US6] 修改 `frontend/src/components/assistant/assistant-citations.tsx`：渲染核对按钮；用当前端路由跳转，不解析助手正文网址；点击不 `stop()`、不清会话
- [x] T036 [US6] 修改 `mobile-h5/src/components/assistant/assistant-citations.tsx`：`page: annual` 改写为概览 + `year`，不得声称进入年度回顾；离开全屏助手页不结束 Chat 实例
- [x] T037 [P] [US6] 修改 `frontend/src/routes/layout/bill/$billId/record.tsx`：`validateSearch` 增加 `beginDate`、`endDate`、`type`、`costTypeId`、`belongUserId`；缺省时行为与本切片之前一致
- [x] T038 [P] [US6] 修改 `frontend/src/routes/layout/bill/$billId/overview.tsx`：search 接收 `beginDate`/`endDate`；无 query 保持原默认区间
- [x] T039 [P] [US6] 修改 `frontend/src/routes/layout/bill/$billId/budget.tsx`：search 接收 `year`；无 query 仍加载当年
- [x] T040 [P] [US6] 修改 `frontend/src/routes/layout/bill/$billId/annual-report.tsx`：search 接收 `year`
- [x] T041 [P] [US6] 修改 `frontend/src/routes/layout/bill/$billId/asset.tsx`：search 接收 `tab`（`overview` \| `four`）；无 query 默认总览
- [x] T042 [P] [US6] 修改 `mobile-h5/src/views/overview/OverviewView.tsx`：读取 `beginDate`/`endDate`/`year` query；无 query 保持 `currentMonthPeriod`
- [x] T043 [P] [US6] 修改 `mobile-h5/src/views/record-search/RecordSearchView.tsx`：补齐核对所需 `type`/`costTypeId`/`beginDate`/`endDate`/`belongUserId`（已有则只填缺口）
- [x] T044 [P] [US6] 修改 `mobile-h5/src/views/budget/BudgetView.tsx`：读取 `year` query
- [x] T045 [US6] 确认核对导航：电脑 Layout 内跳转 FAB 不卸载；H5 `use-assistant-chat.ts` 模块级 `chatRegistry` 在卸载 `AssistantView` 后仍保留本轮正文与 citations；资产/计划落到 `mobile-h5/src/views/asset/OverviewView.tsx`、`FourView.tsx`、`plan/PlanView.tsx` 既有路由

**检查点**: 核对落地条件正确；再打开助手仍是这一轮；无条件打开不回退

---

## 阶段 9：用户故事 7 - 额度可见与电脑端示例问题（优先级：P3）

**目标**: 打开助手看见当日剩余次数；合法问数减 1；会话/偏好/只看额度不计次；电脑空白对话有快捷示例

**独立测试**: 问数前后 remaining 对照；只开历史/改偏好不变；次数用尽提示次日再试；示例点击即发送、发送中禁用

### 用户故事 7 的测试

- [x] T046 [P] [US7] 在 `server/test/modules/ai.test.ts` 增加 quota 查询校验：缺 `billId` →「账本id不能为空」

### 用户故事 7 的实现

- [x] T047 [US7] 修改 `server/utils/ai/rateLimit.ts`：新增 `peekDailyQuota(userId)`，只读 Redis、**不得 INCR**；无 key 时 `used = 0`；`remaining = max(0, limit - used)`；`limit` 来自现网 `dailyLimit`（默认 **60**）
- [x] T048 [US7] 修改 `server/utils/ai/index.ts` 导出 `peekDailyQuota`
- [x] T049 [US7] 修改 `server/modules/ai/schema.ts`：quota 查询复用 `chatBillIdSchema`（或等价，`billId` 必填）
- [x] T050 [US7] 修改 `server/modules/ai/router.ts`：注册 `GET /api/v1/ai/quota`；须登录且为该账本成员；成功 `data: { used, limit, remaining }`；Redis 失败友好说明；全程不计次（见 [contracts/ai-quota.md](./contracts/ai-quota.md)）
- [x] T051 [P] [US7] 修改 `frontend/src/api/assistant.ts`：新增 `getQuota({ billId })`
- [x] T052 [P] [US7] 修改 `mobile-h5/src/api/assistant.ts`：新增 `getQuota({ billId })`
- [x] T053 [US7] 修改 `frontend/src/components/assistant/AssistantFab.tsx` 与 `AssistantThread.tsx`：打开面板拉额度，展示「今日还剩 n / m 次」；问数结束后刷新；peek 失败不阻断提问
- [x] T054 [US7] 修改 `mobile-h5/src/components/assistant/AssistantThread.tsx`（及必要时 `AssistantView.tsx`）：同样展示剩余次数；打开与问数结束后刷新
- [x] T055 [US7] 修改 `frontend/src/components/assistant/AssistantThread.tsx` 欢迎区：至少四条示例——「这个月花了多少」「本月餐饮支出明细」「今年预算还剩多少」以及「这个月谁该转给谁」或「近几个月开销对比」；点击即发送；`submitted`/`streaming` 时禁用
- [x] T056 [US7] 修改 `mobile-h5/src/components/assistant/AssistantThread.tsx` 的 `SAMPLE_QUESTIONS`：与电脑对齐（可把第四条换成「这个月谁该转给谁」）

**检查点**: 额度数字可对照；示例可点发；管理会话不占次

---

## 阶段 10：打磨与横切

**目的**: 文档、回归与两端构建

- [x] T057 [P] 修改 `docs/用户手册.md` 7.6 与 12.6：能问结算/资产/计划、相对时间（上个月/去年/近几个月/近 7 天）、结构图、去页面核对、额度可见；写明不能改账、小程序仍无入口、图中金额以页面为准
- [x] T058 [P] 修改 `website/content/help/ledger-assistant.md`（必要时 `which-client.md`）：与手册同口径，更新 `updatedAt`
- [x] T059 在 `server/` 跑 `node --test` 覆盖本切片新增/修改的测试文件；确认 parse-batch / parse-one / parse-image / annual-narrative 既有 schema 测试未破
- [x] T060 执行 `frontend` 与 `mobile-h5` 的 build 与 lint，修复本切片引入的类型错误
- [x] T061 按 [quickstart.md](./quickstart.md) 在电脑与 H5 做十五句对照与交互验收（无「去××核对」、无 query 打开不回退、次数用尽）
- [x] T062 回归一句话解析、批量解析、账单截图解析、年度文字：入口、成功路径、错误提示与日额度计次与改前一致；确认 `miniapp/` 无助手入口改动

**检查点**: SC-001～008 可勾选；文档与规格无冲突

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞**全部用户故事
- **用户故事（阶段 3～9）**: 均依赖基础能力完成
  - P1（US1→US2→US3）建议串行：US2 依赖年报工具，US3 不依赖 US2 但与闸门共用 `intent-gate.ts`
  - P2（US4→US5→US6）：US5/US6 共用 `citations.ts` 与 chat-service 落库，宜先 US5 再 US6
  - P3（US7）不依赖图，可在基础能力后与 P2 并行（`router.ts` 注意与 chat 改动错开）
- **打磨（阶段 10）**: 依赖计划交付的用户故事均已完成

### 用户故事依赖

- **US1（P1）**: 基础能力完成后即可开始——MVP
- **US2（P1）**: 依赖相对时间；可与 US1 并行改 `get-annual-report.ts`
- **US3（P1）**: 只改 `intent-gate.ts`，可与 US1/US2 并行
- **US4（P2）**: 新工具文件可并行；注册与提示依赖三文件齐
- **US5（P2）**: 依赖 T003 与本轮工具观察；图数据来自 US1/US2/US4 工具
- **US6（P2）**: 依赖 US5 的 citations 落库通道；目标页 search 可与图 UI 并行
- **US7（P3）**: 不依赖出图；与 US6 前端文件（`AssistantThread.tsx`）可能冲突，宜错开或同人修改

### 每个用户故事内部

- 若含测试：先写测试并确认失败，再实现
- 先工具观察后系统提示
- 先服务端 citations 后前端渲染
- 先核对载荷后目标页收 query

### 并行机会

- T001 与 T002；T007 与 T008；T018～T020；T028～T031；T037～T044；T051 与 T052；T057 与 T058
- 基础能力完成后：US1 明细工具 ∥ US2 年报 ∥ US3 闸门
- US5 两端 markdown/citations 组件可分人并行

---

## 并行示例：用户故事 1

```bash
# 合计口径测试与类型匹配可同时起：
任务: T007 server/test/modules/ai-list-sum.test.ts
任务: T008 server/modules/ai/tools/match-catalog.ts

# 明细工具完成后再改 overview 描述：
任务: T011 server/modules/ai/tools/get-overview-balance.ts
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1：准备
2. 完成阶段 2：基础能力
3. 完成阶段 3：用户故事 1
4. **停下来验收**：上个月 / 餐饮明细 / 我 / 大额 / 截断合计 / 本周「近 7 天」
5. 再补 US2、US3 凑齐 P1

### 增量交付

1. 准备 + 基础能力 → 相对时间就绪
2. US1 → MVP 问数答准
3. US2 + US3 → P1 完整（年报 + 闸门）
4. US4 → 结算/资产/计划
5. US5 + US6 → 图与核对
6. US7 → 额度与示例
7. 打磨文档与 quickstart

### 多人并行策略

1. 共同完成准备 + 基础能力
2. 开发者 A：US1 + US2
3. 开发者 B：US3 + US4
4. 开发者 C：US5 前端 mermaid（等 A/B 工具观察稳定后再接 chat-service）
5. US6 目标页 search 可与 US5 前端并行；US7 错开 `AssistantThread.tsx`

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- 本产品没有独立流水种类「基金划转」；问支出与记账页「支出」一致（含类型「基金」`1015`）。不要新增流水 `type = 3`
- T006 系统提示里的「总笔数与合计」在 T010 落地后才可测
- 不改 `miniapp/`、不新建表、不改日额度上限数字
- 每完成一个任务或逻辑组即可提交；可在 US1 检查点先验收 MVP
- 避免两人同时改 `agent-runtime.ts`、`chat-service.ts`、`AssistantThread.tsx`

---

## Phase 11: Convergence

- [x] T063 把 `SourceLink.incomesTypeId` 接到电脑记账页 `validateSearch` / 筛选与 H5 `RecordSearchView` 的 query（`type=2` 时用收入类型 id 作为分类），并在两端 `assistant-citations.tsx` 跳转时带上该字段，使收入类型明细「去记账核对」与所问一致 per FR-012 / US6/AC2 (partial)
