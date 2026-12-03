---

description: "年度回顾任务列表"
---

# 任务列表：年度回顾

**输入**: `/specs/032-annual-review/` 下的设计文档

**术语**: 「年报」即规格里的「年度回顾」，接口与目录名用 `annual-report`，菜单名用「年度回顾」。

**前置条件**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**测试**: 规格未要求自动化测试，仓库也无测试门禁。本列表不含测试任务。验收按 [quickstart.md](./quickstart.md) 手工完成，最后阶段统一执行。

**组织方式**: 按用户故事分组。故事 1 是最小可交付切片。故事 2 与故事 1 互不依赖。故事 3 的洞察挂在故事 1 的年报上。故事 4 的文字接口会重算故事 1 的年报。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无依赖）
- **[Story]**: 所属用户故事
- 描述中含确切文件路径。路径均相对仓库根。

## 路径约定

- 后端：`server/modules/overview/`、`server/modules/ai/`、`server/modules/budget/`、`server/utils/`
- 电脑端：`frontend/src/`，页面自带 `api.ts` 与 `router.ts`
- 不改 `mobile-h5/`、`miniapp/`、`website/`，不恢复旧 `mobile/`

---

## 阶段 1：准备（共享基础设施）

**目的**: 把后面会重复用到的小工具先抽出来，行为保持不变

- [X] T001 新建 `server/utils/timezone.ts`：从 `server/modules/ai/parse-service.ts` 抽出 IANA 时区校验。导出 `resolveTimeZone(input)`，空值回落 `Asia/Shanghai`，非字符串、超过 64 个字符、`Intl.DateTimeFormat` 不认识的值返回失败。再导出 `currentYearInTimeZone(timeZone)`，用 `Intl.DateTimeFormat` 取该时区当天的公历年，返回数字
- [X] T002 改 `server/modules/ai/parse-service.ts`：`resolveParseTimeZone` 改为调用 T001，并继续从本文件导出，返回形状 `{ ok: true; timeZone } | { ok: false }` 不变。批量解析的缺省日期与错误说明不变（依赖 T001）
- [X] T003 [P] 在 `server/modules/budget/service.ts` 导出已有的 `loadYearBudget(billId, year)`，同时在 `server/modules/budget/index.ts` 对外导出。只改可见性，查询与返回结构不动，供年报读取该年预算明细的 `budget` 与 `cost`

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 年报与五年趋势共用的按年读数、类型

**⚠️ 关键**: 本阶段完成前，不得开始用户故事实现

- [X] T004 在 `server/modules/overview/types.ts` 增加年报类型，字段与 [data-model.md](./data-model.md) 一致：入参 `AnnualReportInput { billId, year?, timezone? }`。结果 `AnnualReportResult`：`year`、`timezone`、`timezoneNote`、`totalExpense`、`investCost`、`totalConsumption`、`totalIncome`、`surplus`、`yoy`、`categories`、`members`、`months`、`insights`。`yoy` 每项含 `delta` 与 `ratio`，均可为空。分类含 `costTypeId`、`name`、`money`、`share`、`shareDelta`（可空）、`invest`。成员含 `userId`、`name`、`income`、`paid`、`borne`、`net`。月份含 `month`（1 到 12）与四个金额。洞察含 `code`（`consumption_yoy`、`share_shift`、`budget_tight`、`abnormal_month`）、`level`（固定 `warn`）、`text`、`evidence`。金额单位元，保留两位。不放近五年序列
- [X] T005 在 `server/modules/overview/query-service.ts` 抽出按年读数函数 `loadYearRows(billId, year)`：年界用 `dayjs().year(year).startOf('year')` 到 `endOf('year')`，只取 `isDel = false` 的记账，字段与 `getCosts` 现在读的一致。`getCosts` 改为调用它。`getCosts` 的返回值与改动前逐项相同，作为本任务的验收标准（依赖 T004）

**检查点**: 概览近五年表数据与改动前一致，且年报可以复用同一份按年读数

---

## 阶段 3：用户故事 1 - 查看任意一年的年度回顾（优先级：P1）🎯 MVP

**目标**: 电脑上选定任意公历年，看到该年的总量、结余、同比、分类、成员负担和十二个月

**独立测试**: 准备有两年以上记账的账本，查看今年、上一年和近五年以外的一年，对照整年概览和近五年表的总消费。非成员被拒绝。手机、小程序和官网没有入口

### 用户故事 1 的实现

- [X] T006 [US1] 新建 `server/modules/overview/annual-report.ts`：对所选年和上一年各调用 `loadYearRows`，用 `countsAsExpense` 判断总支出、`isInvestCost` 判断总投资，总消费为 `fixMoney(总支出 - 总投资)`，总收入为 `type !== 1` 的未删除记账合计，`surplus` 为 `fixMoney(总收入 - 总消费)`。上一年没有任何未删除记账时，各项 `yoy.delta` 与 `yoy.ratio` 为空。上一年有记账但该项为 0 时，只给 `delta`，`ratio` 为空。上一年该项大于 0 时，`delta` 为今年减去年，`ratio` 为差额除以去年，保留四位小数（依赖 T005）
- [X] T007 [US1] 在 `server/modules/overview/annual-report.ts` 补分类与月份：分类按金额从高到低，`share` 是占当年总支出的百分数，保留两位，总支出为 0 时为 0。`shareDelta` 为当年占比减去年占比的百分点差，上一年整体不可比或当年总支出为 0 时为空，去年没有的分类按占比 0 相减。上年出现而当年为 0 的分类保留。编号 `1015` 的 `invest` 为真。`months` 固定 12 项，没有记账的月份四项均为 0，月份边界用同一套东八区 dayjs，并保留该年计入总支出的记账行供后续异常月取样（依赖 T006）
- [X] T008 [US1] 在 `server/modules/overview/annual-report.ts` 补成员负担：只对所选自然年调用现有 `buildSettlement`，数量只用 `billOverviewRuleYears` 里该年已保存配置，不接收临时数量，不打开累计收入。成员按 `userId` 列出 `income`、`paid`、`borne`、`net`，显示名相同也不合并。不返回转账句子（依赖 T007）
- [X] T009 [US1] 在 `server/modules/overview/router.ts` 增加 `GET /annual-report` 并在 `annual-report.ts` 导出入口函数。先 `readBillRole`，非成员 `message` 为「不是该账本成员」。`billId` 为空为「账本id不能为空」。`year` 不是四位整数或不在 1900 至 2100 之间，为「年份不正确」，不得改用今年。`timezone` 用 T001 校验，无法识别为「时区不正确」。未传 `year` 时用 `currentYearInTimeZone`。响应回显 `timezone` 与固定的 `timezoneNote`：该时区不改变已记账的归属年（依赖 T008、T001）
- [X] T010 [P] [US1] 新建 `frontend/src/views/annual-report/router.ts`（路径 `bill/:billId/annual-report`，名称 `AnnualReport`，懒加载）与 `frontend/src/views/annual-report/api.ts`（`OVERVIEW.get('/annual-report')`），写法对齐 `frontend/src/views/budget/`
- [X] T011 [US1] 在 `frontend/src/router/helpers.ts` 的 `BillTab` 与 `BILL_TABS` 增加 `annual-report`。在 `frontend/src/components/layout/hooks/use-layout.ts` 的 `NAME_TO_TAB` 增加 `AnnualReport: 'annual-report'`，并在 `buildRecordMenus` 的「概览」后增加 `{ label: '年度回顾', value: 'annual-report', route: billTabPath(id, 'annual-report') }`。只改电脑端导航
- [X] T012 [US1] 新建 `frontend/src/views/annual-report/hooks/use-annual-report.ts`：打开时用浏览器的 `Intl.DateTimeFormat().resolvedOptions().timeZone` 请求，不传 `year`。改选年份后请求时带 `year`。年份选择范围限定在 1900 至 2100。用递增序号丢掉过期响应。不调用文字接口（依赖 T010）
- [X] T013 [US1] 新建 `frontend/src/views/annual-report/AnnualReport.vue`：年份选择、总支出 / 总投资 / 总消费 / 总收入四张卡、粗算结余、同比（差额与比率都为空写「上年不可比」，只有差额不显示百分比）、分类表（含占比与占比差，`1015` 标明投资）、成员负担表、十二个月柱状图（用已有 `echarts`）。名称与金额分行。粗算结余旁注明不是家庭资产变化。页面不列近五年对照，不提供「近 N 年」「近 N 个月」（依赖 T011、T012）

**检查点**: 此时故事 1 应可独立运行与验收

---

## 阶段 4：用户故事 2 - 概览总消费与近五年趋势跟年报对齐（优先级：P1）

**目标**: 电脑概览左侧总消费改读服务端结果，近五年趋势改走 `fiveYearCost`

**独立测试**: 电脑概览查询任意区间，左侧总消费等于总支出减总投资的服务端结果。近五年表列和数字与改动前一致。旧的 `threeYearCost` 取不到数据。手机概览金额不变

### 用户故事 2 的实现

- [X] T014 [US2] 在 `server/modules/overview/types.ts` 把「近三年」的类型与注释改为「近五年」：`ThreeYearCostInput`、`ThreeYearCostMember`、`ThreeYearCostPoint`、`ThreeYearCostResult` 改为 `FiveYearCost*`，并同步更新 `server/modules/overview/settlement-route.ts`、`server/modules/overview/query-service.ts`、`server/modules/overview/router.ts` 里的引用。字段不改。同时给 `BalanceRangeResult` 增加 `consumptionCost: number`（依赖 T005，二者都改 `query-service.ts`）
- [X] T015 [US2] 在 `server/modules/overview/query-service.ts` 的 `getBlance` 返回 `consumptionCost: fixMoney(totalCost - investCost)`，使用同一个已舍入的 `totalCost` 与 `investCost`，不另写投资判断。其余原有字段不变（依赖 T014）
- [X] T016 [US2] 在 `server/modules/overview/router.ts` 把 `GET /threeYearCost` 替换为 `GET /fiveYearCost`，处理函数仍是 `getCosts`，成功体不变。不保留旧路径、不做跳转，注释改为「近五年支出」（依赖 T014）
- [X] T017 [US2] 在 `server/modules/overview/mobile-view.ts` 把 `consumptionCost` 改为读取 `balance.consumptionCost`，不再就地相减。手机概览的请求和 H5、小程序页面不改，金额与改动前一致（依赖 T015）
- [X] T018 [P] [US2] 在 `frontend/src/views/overview/api.ts` 把 `getThreeYearCost` 改为 `getFiveYearCost = service.get('/fiveYearCost')`，同时改 `frontend/src/views/overview/hooks/use-overview.ts` 里的引用和 `getThreeYearCostData` 名称。近五年表的请求参数与展示不变
- [X] T019 [US2] 在 `frontend/src/views/overview/hooks/use-type-chart.ts` 把 `belongUsers.value.consumptionCost` 改为 `res.data.consumptionCost`，删除 `totalCost - investCost` 的本地相减。两个区间不同时，总消费仍取支出区间那次查询的结果（依赖 T015）

**检查点**: 此时故事 1 与 2 均应可独立工作

---

## 阶段 5：用户故事 3 - 按固定规则看到洞察（优先级：P1）

**目标**: 年报下方列出达到阈值的四类洞察，未达到的一条也不出现

**独立测试**: 构造同比达到与未达到 15%、占比变化达到与未达到 5 个百分点、预算超过与未超过 90%、有消费月份不足 3 个与达到 1.5 倍的账本，只出现符合条件的条目

### 用户故事 3 的实现

- [X] T020 [US3] 新建 `server/modules/overview/insights.ts`，阈值写成命名常量，页面和请求都不能传入：`consumption_yoy`（总消费 `yoy.ratio` 的绝对值达到或超过 0.15，且比率存在）、`share_shift`（分类 `shareDelta` 的绝对值达到或超过 5 个百分点；编号 `1015` 的句子必须写明这是投资；上一年整体不可比时不出）。每条含稳定 `code`、`level: 'warn'`、一句中文 `text` 和原始数字 `evidence`（依赖 T007）
- [X] T021 [US3] 在 `server/modules/overview/insights.ts` 增加 `budget_tight`：调用 T003 导出的 `loadYearBudget`，对 `budget > 0` 且 `cost / budget > 0.9` 的每个分类各出一条，数字直接取预算明细的 `budget` 与 `cost`，与预算页相同。没有预算行或没有大于 0 的预算时不出这条，也不写成执行良好（依赖 T020、T003）
- [X] T022 [US3] 在 `server/modules/overview/insights.ts` 增加 `abnormal_month`：总消费大于 0 的月份不少于 3 个，且某月总消费达到这些月份平均值的 1.5 倍时出条。`evidence` 附该月计入总支出的金额最大的记账最多 3 笔，每笔含日期、类型名称、金额，取自 T007 保留的已读出支出，不另查库。有消费的月份不足 3 个时不出（依赖 T021）
- [X] T023 [US3] 在 `server/modules/overview/annual-report.ts` 汇总四类洞察到 `insights`，没有达到阈值时为空数组，不写「正常」。年报结果仍不含近五年序列（依赖 T008、T022）
- [X] T024 [US3] 在 `frontend/src/views/annual-report/AnnualReport.vue` 的十二个月柱状图下方列出洞察：中文结论、警示标记、原始数字。异常月展示最多 3 笔样本。没有洞察时列表为空，不显示一切正常（依赖 T013、T023）

**检查点**: 故事 1 至 3 均可独立使用，不依赖文字生成

---

## 阶段 6：用户故事 4 - 按需生成年度文字（优先级：P2）

**目标**: 成员点击后生成 3 到 5 段中文，失败时数字仍在

**独立测试**: 先不点击，确认年报完整且不占次数。点击成功，确认文字在数字旁边、记账不变。再在未配置、次数用尽、生成失败三种情况下确认数字区仍在。非成员不占次数

### 用户故事 4 的实现

- [X] T025 [US4] 新建 `server/modules/ai/narrative-service.ts`：用 T009 的入口重算该年年报。送给模型的输入只含总量、同比、分类前 8、成员负担、十二个月合计和洞察，不含备注原文。提示词要求只依据这些数字写 3 到 5 段中文，缺上年写明不可比，不得编造金额、重算分摊或建议改账、删账、改预算。经 `chatCompletions` 单次补全，`timeoutMs` 为 60000，不走工具循环。返回正文和 `usage`（依赖 T023）
- [X] T026 [US4] 在 `server/modules/ai/narrative-service.ts` 增加正文检查：必须能分成 3 到 5 段（按空行分段，段不能为空）。带小数点的数字和紧挨「元」的数字，必须能在重算后年报的金额里找到，允许一分以内的差。四位年份和 1 到 12 的月份不当成金额。不合格返回 `年度文字与年报不一致`（依赖 T025）
- [X] T027 [US4] 在 `server/modules/ai/router.ts` 增加 `POST /annual-narrative`，顺序不得颠倒：输入校验（`billId` 为空为「账本id不能为空」、`year` 不是四位整数或不在 1900 至 2100 之间为「年份不正确」、`timezone` 非法为「时区不正确」）→ `readBillRole`（非成员 `message` 为「不是该账本成员」，不占次数）→ 未配置检测 → `acquireDailyQuota`（Redis 不可用则失败关闭）→ 上游调用 → 正文检查 → 审计。未配置与超过每日次数的说明文字以 [contracts/ai-annual-narrative.md](./contracts/ai-annual-narrative.md) 为准，并与批量解析一致；上述调用前被拒绝的情形不占次数。请求体里的金额、分类、洞察一律忽略。能力名 `annual-narrative`，经 `writeAiAudit` 写入，不含提示词、正文和密钥。正文检查失败时已占用次数，不返回 `narrative`。成功 `data` 为 `year`、`narrative`、`report`（依赖 T026）
- [X] T028 [US4] 在 `frontend/src/views/annual-report/api.ts` 增加 `generateAnnualNarrative = AI.post('annual-narrative')`（`AI` 从 `@/utils/api-services` 引入，写法对齐 `frontend/src/views/record/api.ts`）（依赖 T010）
- [X] T029 [US4] 在 `frontend/src/views/annual-report/hooks/use-annual-report.ts` 增加生成动作：只有用户点击才请求，带 `billId`、`year` 与浏览器时区。失败只提示说明，不清空已有年报。生成成功后用接口返回的 `report` 与页面数字并排对照，卡片数字仍以年报为准（依赖 T028、T012）
- [X] T030 [US4] 在 `frontend/src/views/annual-report/AnnualReport.vue` 增加「生成年度回顾」按钮与文字区。未点击不请求。生成中禁用按钮。失败只显示说明。文字区注明这不是权威数字（依赖 T029、T024）

**检查点**: 全部用户故事均可独立运行

---

## 阶段 7：打磨与横切

**目的**: 同步文档并按快速验收走一遍

- [X] T031 [P] 更新 `docs/用户手册.md`：第 3.5 节说明总消费由系统算好，电脑概览左侧不再在页面相减，近五年趋势沿用同一口径；第 7 节增加「年度回顾」用法，写明按自然年整年、不读取「按累计收入分」、近五年趋势仍在概览、不提供「近 N 年」「近 N 个月」，文字要点击后生成、不是权威数字、占用每日智能解析次数，并写明总投资只含类型编号 1015
- [X] T032 核对历史规格不回写：确认没有改动 `specs/` 下除 `032-annual-review` 之外的目录。检查 `server/`、`frontend/` 源码里不再残留 `threeYearCost`、`getThreeYearCost` 与 `ThreeYearCost` 名称。不改动 `docs/AI.md`（该文件不落库）
- [X] T033 在 `server/`、`frontend/` 执行项目现有的构建与类型检查，修复本次改动引入的错误
- [X] T034 按 [quickstart.md](./quickstart.md) 在电脑网页从头到尾走一遍：年报、概览与 `fiveYearCost`、四类洞察、文字生成与失败路径、非成员拒绝，以及手机与小程序没有年度回顾入口。同时记录年报首次打开和切换年份的耗时，须在 2 秒内（SC-002）；确认 H5 与小程序概览页没有年度回顾和近五年入口（SC-006）

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始。T003 可与 T001、T002 并行
- **基础能力（阶段 2）**: 依赖 T001、T002 完成。**阻塞**全部用户故事
- **用户故事 1（阶段 3）**: 依赖阶段 2。T010 可与 T006 到 T009 并行
- **用户故事 2（阶段 4）**: 依赖阶段 2。后端任务与故事 1 同改 `query-service.ts` 和 `router.ts`，先后顺序执行，不要并行。T018 前端可与后端任务并行
- **用户故事 3（阶段 5）**: 依赖故事 1 的 T007、T008，以及 T003
- **用户故事 4（阶段 6）**: 依赖故事 3 完成，因为文字输入含洞察
- **打磨（阶段 7）**: 依赖所需故事均已完成

### 用户故事依赖

- **用户故事 1（P1）**: 阶段 2 完成后开始，不依赖其他故事
- **用户故事 2（P1）**: 阶段 2 完成后开始，与故事 1 无功能依赖，可独立验收
- **用户故事 3（P1）**: 依赖故事 1 的年报结构，页面上挂在年报下方
- **用户故事 4（P2）**: 依赖故事 1 与 3 的后端结果，页面上并排展示

### 每个用户故事内部

- 先类型后聚合，先聚合后接口，先接口后页面
- 同一文件上的任务按编号顺序执行：`annual-report.ts`（T006 到 T008、T023）、`insights.ts`（T020 到 T022）、`query-service.ts`（T005、T014、T015）、`router.ts`（T009、T016）、`AnnualReport.vue`（T013、T024、T030）、`use-annual-report.ts`（T012、T029）

### 并行机会

- T003 可与 T001、T002 并行
- T010 可与 T006 到 T009 并行
- T018 可与 T014 到 T017 并行
- T031 可与其他打磨任务并行（不与代码任务同时改同一文件）

---

## 并行示例：用户故事 1

```bash
# 后端聚合与前端骨架可同时进行：
任务: "在 server/modules/overview/annual-report.ts 汇总所选年与上一年（T006 到 T008）"
任务: "新建 frontend/src/views/annual-report/router.ts 与 api.ts（T010）"
```

## 并行示例：用户故事 2

```bash
# 后端字段与前端路径改名可同时进行：
任务: "在 server/modules/overview/query-service.ts 返回 consumptionCost（T015）"
任务: "在 frontend/src/views/overview/api.ts 改走 fiveYearCost（T018）"
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1：准备
2. 完成阶段 2：基础能力（阻塞全部故事）
3. 完成阶段 3：用户故事 1
4. **停下来验收**：按 quickstart 的「年报」一节核对总量、同比和非成员拒绝
5. 若就绪则演示

### 增量交付

1. 准备 + 基础能力 → 基础就绪
2. 加入故事 1 → 独立验收（年报可用）
3. 加入故事 2 → 独立验收（概览左侧与五年趋势对齐，旧地址不可用）
4. 加入故事 3 → 独立验收（四类洞察）
5. 加入故事 4 → 独立验收（文字生成与失败路径）
6. 打磨：用户手册、构建与完整快速验收

### 备注

- 故事 2 里删除 `threeYearCost` 是规格 FR-008 批准的不兼容变更。电脑概览前端与后端必须在同一次交付里一起改，不要分批上线
- 不新增表、不加缓存、不解析「近两年」「近两个月」
- 每完成一个任务或逻辑组即提交，提交信息用中文
- 可在任一检查点停下独立验收

## 阶段 8：收敛（Convergence）

- [X] T035 HIGH：文字里的金额口径与规格不一致。`server/modules/ai/narrative-service.ts` 的事实清单会写出月均、前三类合计等由年报推导出的金额，其中前三类合计和未触发异常月时的月均不在 `report` 里，正文检查也把它们当作已知金额放行，而 spec.md FR-011、用户故事 4 验收 4 和 SC-004 要求文字金额不得超出页面与年报。按已确认的做法在 `spec.md`（FR-011、用户故事 4 验收 4、SC-004）与 `contracts/ai-annual-narrative.md` 里写明“允许直接由年报金额算出的派生金额，且这些金额须在事实清单中列出”，并在 `quickstart.md` 的文字验收里同步这一口径。若决定不放行派生金额，则改为删去清单中的这两类金额并去掉 `checkNarrative` 里的 `buildNarrativeFacts(report).amounts`。二选一落实后两处必须一致，per FR-011 / SC-004 (contradicts)
- [X] T036 MEDIUM：`frontend/src/views/annual-report/AnnualReport.vue` 已按用户要求去掉“所用时区与不改变已记账归属年”的说明，但 spec.md FR-001、用户故事 1 验收 2 与 plan.md、T013 仍要求页面展示这段说明。把上述要求改为“接口回显 `timezone` 与 `timezoneNote`，页面不展示”，并同步 `quickstart.md` 的对应验收项，使规格与已验收的页面一致，per FR-001 / US1/AC2 (contradicts)
- [X] T037 LOW：`server/utils/ai/client.ts` 为 `ChatCompletionsOptions` 新增了可选 `temperature`，plan.md 的源码树与 `contracts/` 都没有登记。在 plan.md 的源码树补上这一项并说明默认不传、只有年度文字用 0.4，批量解析等其他调用行为不变，per plan: 源码树 (unrequested)

## 阶段 9：收敛（Convergence）

- [X] T038 MEDIUM：`docs/用户手册.md` 第 7.4 节「年度回顾」开头仍写“页面会写出所用时区，并说明它只用来判断今年，不会改变已经记下的账落在哪一年”，与已去掉该说明的页面不符。改为只说明今年按这台电脑当前的时区判断，不改变已经记下的账落在哪一年，不再说页面会写出时区，per FR-014 / US1/AC2 (contradicts)
- [X] T039 LOW：`plan.md` 复杂度跟踪表的“不得出现年报之外的金额”和 `research.md` 备选方案里的“没有年报之外的金额”，与 FR-011 已允许月均、前三类合计等派生金额的口径不一致。把两处改为“不得出现年报及其派生金额之外的金额”，per FR-011 / SC-004 (partial)