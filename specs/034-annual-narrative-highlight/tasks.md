---

## description: "年度文字重点标记与响应精简的任务列表"

# 任务列表：年度文字重点标记与响应精简

**输入**: `/specs/034-annual-narrative-highlight/` 下的设计文档

**前置条件**: plan.md、spec.md、research.md、data-model.md、contracts/ai-annual-narrative.md、quickstart.md

**测试**: 规格没有要求自动化测试，仓库 `server/` 下也没有测试文件，`package.json` 的 `test` 是占位。本列表不含测试任务，验证按 [quickstart.md](./quickstart.md) 手工进行；服务端去标记是纯函数，用临时 `tsx` 脚本核对，脚本不入库。

**组织方式**: 按用户故事分组。三个故事依次是：US1 看到重点（P1）、US2 金额核对不被标记干扰且页面安全降级（P1）、US3 响应只带三项总额（P2）。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无依赖）
- **[Story]**: 所属用户故事（US1、US2、US3）
- 描述中含确切文件路径

## 路径约定

- 后端：`server/modules/ai/`（CommonJS，Koa）
- 电脑网页：`frontend/src/`（Vue 3.5 + Vite 4，pnpm）
- 不改：`server/utils/ai/`、`server/modules/overview/`、年报查询接口、`docs/`、032 与 033 已归档的规格与契约、H5、小程序、官网（FR-013、FR-014）
- 代码注释与文档字符串用中文，标识符用英文

---

## 阶段 1：准备（共享基础设施）

**目的**: 引入渲染依赖与全局样式，并记录改动前的构建基线

- [x] T001 在 `frontend` 目录执行 `pnpm add markstream-vue@^2.0.33`，使 `frontend/package.json` 新增依赖 `markstream-vue`（`^2.0.33`）并更新 `frontend/pnpm-lock.yaml`。
- [x] T002 在 `frontend/src/main.ts` 的全局样式引入处新增 `import 'markstream-vue/index.css'`，放在 `import 'element-plus/dist/index.css'` 之后、`import './styles/ledger.scss'` 之前，让项目自己的样式仍可覆盖。不引入 `index.px.css`、`index.tailwind.css`（依赖 T001）
- [x] T003 记录改动前基线：`server` 目录 `pnpm typecheck`、`frontend` 目录 `pnpm build`（含 `vue-tsc`）均通过，后续对比用

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 渲染层的安全覆盖。服务端不再校验格式，页面是唯一的渲染防线（FR-005a），所以这些覆盖必须先于任何用户故事存在

**⚠️ 关键**: 本阶段完成前，不得开始用户故事实现

- [x] T004 [P] 新建 `frontend/src/views/annual-report/narrative-render.ts`，集中放渲染接入（依赖 T001）：
  - 导出专属 `custom-id` 常量。
  - 用 `defineComponent` 写四个覆盖组件，均声明 `props: ['node']` 并设置 `inheritAttrs: false`：`expense`、`income` 输出带类名 `narrative-expense`、`narrative-income` 的 `span`，文字取自 `node.content`，不使用 `v-html`；`image` 输出空内容；`link` 只输出链接文字，不可点击、不跳转。
  - 导出注册函数，用 `setCustomComponents(customId, { expense, income, image, link })` 注册，只注册一次。
  - 导出归一函数：把成对的 `<mark>…</mark>` 换成 `==…==`，其余文字不动，使两种高亮写法都走内置 HighlightNode（plan 摘要）。
  - 渲染参数在文件内以常量给出：`final` 为真、`html-policy="escape"`、关闭打字机效果。
  - 文件内注释与文档字符串用中文

**检查点**: 渲染接入文件就绪，页面接入后即可安全显示不可信文字

---

## 阶段 3：用户故事 1 - 一眼看到年度文字里的重点（优先级：P1）🎯 MVP

**目标**: 生成成功后，每段的判断和关键金额加粗，方向词带收支色，需要底色的结论短语高亮，页面上看不到原始标记符号

**独立测试**: 用一份有两年数据的账本生成一次年度文字，核对每段至少有一处加粗，方向词颜色与页面其余变化数字一致，页面上看不到 `*`*、`<expense>`、`<income>`、`==`、`<mark>` 字样

### 用户故事 1 的实现

- [x] T005 [P] [US1] 改写 `server/modules/ai/narrative-service.ts` 里的 `SYSTEM_PROMPT`：把「写作要求」里的「不使用标题、列表、编号和 Markdown」改为允许加粗、方向色和高亮，并写明以下规则（服务端不校验，提示词是格式约束的唯一手段，要具体可执行）：
  - 每段用 `**…**` 标出一句判断和关键金额；金额写成「数字加元」，加粗整个「数字和单位」，不拆开数字和单位，也不把 `%` 留在加粗之外。
  - 需要底色高亮的结论短语用 `==…==`，提示词只示范 `==`。
  - 方向词颜色按 data-model 的分组：支出侧（总支出、总消费、分类支出）增加、吃紧、缺口用 `<expense>…</expense>`，减少用 `<income>…</income>`；收入与结余侧（总收入、总投资、粗算结余、结余率）增加、宽裕用 `<income>…</income>`，减少用 `<expense>…</expense>`；持平、「上年不可比」不加颜色标记。
  - 标记必须成对闭合，不嵌套，一个词不同时加粗、着色和高亮，金额不放进颜色标签或高亮，不使用带属性的标签；写完一段先自查每个开头的标记都有结尾。
  - 不使用标题、列表、引用、表格、链接、图片、代码和其他标签，正文里不出现孤立的 `*`、`=` 和反引号。
  - 风格示例改成带标记的两段，覆盖加粗金额、方向色和高亮各一次；占位符继续用全角尖括号「〈 〉」。输出格式仍是 `{"paragraphs":[…]}`，温度、超时等调用参数不变。
- [x] T006 [US1] 改 `frontend/src/views/annual-report/AnnualReport.vue` 的模板与脚本（依赖 T004）：
  - 把 `.narrative` 里逐段输出 `<p>` 的 `v-for`（原 176 至 178 行）换成 `MarkdownRender`，内容为 `narrative` 经归一函数处理后的字符串，参数用 T004 导出的常量，`custom-id` 用专属常量。
  - 外层条件由 `narrativeParagraphs.length` 改为 `narrative` 非空。
  - 脚本里引入 `MarkdownRender` 和 T004 的注册函数并在组件初始化时注册，从 `useAnnualReport` 的解构里去掉 `narrativeParagraphs`。
- [x] T007 [US1] 改 `frontend/src/views/annual-report/AnnualReport.vue` 的 `<style>` 里 `.narrative` 区块（依赖 T006，同一文件）：用 `:deep` 给 `.narrative-expense` 设 `color: var(--ledger-expense)`，给 `.narrative-income` 设 `color: var(--ledger-income)`，不写死色值；段落间距沿用原 `10px` 并去掉不再需要的 `p` 规则或改为 `:deep`。覆盖组件输出的 `span` 不带本页面的作用域属性，必须用 `:deep`
- [x] T008 [US1] 改 `frontend/src/views/annual-report/hooks/use-annual-report.ts`：删除不再使用的 `narrativeParagraphs` 计算属性（原 108 至 112 行）及其返回项（原 185 行）；`computed` 若在该文件别处仍使用则保留导入；其余取数与过期对照逻辑不变（依赖 T006）

**检查点**: 此时用户故事 1 应可独立运行：生成后文字有加粗、方向色和高亮，且页面不出现原始标记

---

## 阶段 4：用户故事 2 - 带标记的文字仍然金额可信（优先级：P1）

**目标**: 加了标记后金额核对结果与去标记后完全一致，不因标记误拒或误放；服务端不因格式拒绝；页面对不守格式的输出安全降级

**独立测试**: 构造金额被加粗、数字与单位间夹着标记的正文，核对金额核对结果与去标记后一致；把含图片、链接、脚本、不成对标记的字符串直接交给页面渲染，页面不外联、不跳转、不报错

### 用户故事 2 的实现

- [x] T009 [US2] 在 `server/modules/ai/narrative-service.ts` 新增并导出纯函数 `stripNarrativeMarks`（依赖 T005，同一文件）：对整段文字做一次全局替换，删掉 `**`、`==`，以及 `<expense>`、`</expense>`、`<income>`、`</income>`、`<mark>`、`</mark>`。不配对、不判断、不拒绝，不改动返回给页面的文字。使用中文文档字符串，说明参数、返回值
- [x] T010 [US2] 改 `checkNarrative`（依赖 T009）：在 `paragraphs.join('\n').replace(/,/g, '')` 之前先经 `stripNarrativeMarks` 去标记，再走现有的两条金额正则与名单比对。「任一段为空」「段数不在 3 到 5 之间」「容差 `AMOUNT_TOLERANCE`」口径不变；`generateAnnualNarrative` 仍用原始 `paragraphs` 拼成 `narrative`，不用去标记后的文字。不新增任何格式拒绝（FR-007）
- [x] T011 [US2] 用临时 `tsx` 脚本核对去标记与金额核对（依赖 T010），按 quickstart「服务端去标记与金额核对」逐行：`**12.50**%` 与 `**12.50%**` 都按比率、`**1,234.56**元` 与 `**1,234.56 元**` 都按金额；有标记与无标记结果一致；年报没有的金额不通过；段数为 2 或 6、有空段仍不合格；`**未闭合`、`<expense>上升了`、落单的 `==`、`<script>`、图片写法在金额都在年报里时通过，且返回文字与输入逐字相同。脚本核对后删除，不入库
- [X] T012 [US2] 按 quickstart「页面对异常输出的降级」逐项核对页面（依赖 T007）：用开发者工具本地替换响应，或临时在页面写死字符串，验收后还原。核对图片地址无请求、链接只显示文字不可点、脚本与原生 HTML 不弹窗不成元素、不成对标记只影响所在段落、嵌套与标题列表表格代码块页面不报错，并记录显示效果作为提示词调整依据

**检查点**: 此时用户故事 1 与 2 均应可独立工作，标记不再干扰金额核对

---

## 阶段 5：用户故事 3 - 响应只带页面对照用的数据（优先级：P2）

**目标**: 成功响应只带年份、文字，以及总支出、总消费、总收入三项；其余年报字段不再返回；过期提示逻辑与改动前一致

**独立测试**: 在账目未变与生成期间新增一笔记账两种情形下读取响应并核对页面是否出现「生成**期**间账目有变化」

### 用户故事 3 的实现

- [x] T013 [P] [US3] 改 `server/modules/ai/router.ts` 的成功分支（原 287 行）：`ctx.body = new ResModel({ year, narrative: outcome.narrative, report }, '生成成功')` 中的 `report` 换成只含 `totalExpense`、`totalConsumption`、`totalIncome` 的对象，取自本次重算的年报，不采用请求体。契约原文：「只含下面三项，原先的其余年报字段不再返回」。重算、事实清单、金额核对仍使用完整年报
- [x] T014 [P] [US3] 改 `frontend/src/views/annual-report/type.d.ts`：把 `AnnualNarrativeResult` 的 `report: AnnualReport` 收窄为只含 `totalExpense`、`totalConsumption`、`totalIncome` 三项（可用 `Pick<AnnualReport, 'totalExpense' | 'totalConsumption' | 'totalIncome'>`）。`use-annual-report.ts` 里的过期对照只读 `year` 和这三项，应无需改动，以 `vue-tsc` 通过为准
- [X] T015 [US3] 按 quickstart「响应与过期提示」核对（依赖 T013、T014、T006）：网络面板里 `annual-narrative` 响应顶层有 `year`、`narrative`、`report`，`report` 只有三项；账目未变时没有过期提示；点击生成后、结果返回前在另一个窗口新增一笔该年记账，页面出现提示且卡片数字不被响应里的数字替换

**检查点**: 全部用户故事均应可独立运行

---

## 阶段 6：打磨与横切

**目的**: 构建验证、全量验收与范围核对

- [x] T016 与基线对比：`server` 目录 `pnpm typecheck`、`frontend` 目录 `pnpm build`（含 `vue-tsc`）通过。`frontend` 的 `pnpm build` 已由用户确认通过；
- [X] T017 按 [quickstart.md](./quickstart.md) 全量验收：页面渲染、样式（`main.ts` 全局引入后在记账、预算、计划、概览各页确认布局与改动前一致，年度回顾页上方卡片、分类表、成员负担、柱状图、洞察无变化）、不变量（点击才生成、成功占 1 次、段数或金额不过同样占 1 次、仅格式不合规不触发失败）、质量抽查（连续生成 20 次，统计每段至少一处加粗的占比不低于 90%（SC-001）、格式遵从度不低于 95%（SC-008）；偏低时先改提示词与示例，不加服务端校验）
- [X] T018 范围核对：确认改动没有触及 `docs/`、032 与 033 的规格与契约、H5、小程序、官网，没有新增服务端依赖，没有残留的临时 `tsx` 脚本

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: T001 先行，T002 依赖 T001，T003 可与 T001 并行
- **基础能力（阶段 2）**: T004 依赖 T001，阻塞全部页面侧用户故事任务
- **用户故事（阶段 3 至 5）**: 页面侧任务依赖 T004，服务端任务不依赖
- **打磨（阶段 6）**: 依赖所需用户故事均已完成

### 用户故事依赖

- **US1（P1）**: 基础能力完成后即可开始，不依赖其他故事
- **US2（P1）**: 页面安全覆盖已在基础能力（T004）中就绪；服务端任务与 US1 的提示词改写落在同一文件，须在 T005 之后
- **US3（P2）**: 基础能力完成后即可开始，T013 与 T014 不依赖 US1、US2；T015 的页面核对依赖 US1 的页面接入

### 同一文件的串行约束

- `server/modules/ai/narrative-service.ts`：T005 → T009 → T010
- `frontend/src/views/annual-report/AnnualReport.vue`：T006 → T007

### 并行机会

- T003 可与 T001 并行
- T005（服务端提示词）与 T004、T006 可并行，文件不同
- T013 与 T014 可并行，文件不同
- 服务端任务（T005、T009、T010、T013）与页面任务（T004、T006、T007、T008、T014）互不依赖，可由两人分头推进

---

## 并行示例：用户故事 1

```bash
# 服务端与页面同时开始（文件不同）：
任务: "改写 SYSTEM_PROMPT，路径 server/modules/ai/narrative-service.ts"
任务: "新建渲染接入文件，路径 frontend/src/views/annual-report/narrative-render.ts"

# 渲染接入文件完成后，再接入页面：
任务: "AnnualReport.vue 改用 MarkdownRender，路径 frontend/src/views/annual-report/AnnualReport.vue"
```

---

## 实施策略

### 先做 MVP（用户故事 1 与 2）

1. 完成阶段 1：准备
2. 完成阶段 2：基础能力（页面安全覆盖，关键）
3. 完成阶段 3：用户故事 1
4. 完成阶段 4：用户故事 2。US1 与 US2 都是 P1，建议一起交付：只做 US1 时，模型若把标记写进数字和 `%` 或「元」之间，金额核对会误拒
5. **停下来验收**：按 quickstart 的页面渲染、降级和去标记表核对

### 增量交付

1. 准备 + 基础能力 → 渲染接入就绪
2. 加入 US1 与 US2 → 独立验收 → 可上线（含页面安全降级）
3. 加入 US3 → 独立验收。该项是破坏性契约变更（FR-009 已批准），电脑页面与服务端须同批发布
4. 每个增量不破坏前一个

---

## 备注

- [P] 任务 = 不同文件、无依赖
- [Story] 标签将任务映射到具体用户故事，便于追溯
- 服务端不校验格式，也不因格式拒绝；格式质量靠提示词和抽查，安全靠页面渲染。两处都不能省
- 每完成一个任务或逻辑组即提交，提交信息用中文，如 `feat: 年度文字支持加粗与方向色`
- 避免：含糊任务、同文件冲突、破坏独立性的跨故事强耦合
