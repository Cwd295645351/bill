---

description: "一句话记账与收入混合解析的任务列表"
---

# 任务列表：一句话记账与收入混合解析

**输入**: `/specs/035-ai-sentence-record/` 下的设计文档

**前置条件**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**测试**: 规格没有要求自动化测试。本列表不含测试任务。验证按 [quickstart.md](./quickstart.md) 手工进行。日期裁定和结果收敛是纯函数，可用临时脚本核对，脚本不入库。

**组织方式**: 按用户故事分组。US1 小程序支出预填（P1）、US2 H5 支出预填（P1）、US3 收入与混合句逐笔确认（P2）、US4 电脑批量解析支持收入行（P2）、US5 批量结果表删除确认（P3）。

**上线约束**: 开发可按故事拆开验收，但成员第一次看到一句话入口时，必须同时具备 US1、US2、US3。不得只发布仅支出的一句话入口。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无依赖）
- **[Story]**: 所属用户故事（US1、US2、US3、US4、US5）
- 描述中含确切文件路径

## 路径约定

- 后端：`server/modules/ai/`
- 小程序：`miniapp/miniprogram/`
- H5：`mobile-h5/src/`
- 电脑网页：`frontend/src/views/record/`
- 不改：`server/utils/ai/` 调用底座、记账保存接口契约、官网、旧 `mobile/`
- 代码注释用中文，标识符用英文

---

## 阶段 1：准备（共享基础设施）

**目的**: 确认现网基线，不新增依赖、不改库表

- [X] T001 记录改动前基线：`server` 目录执行 `pnpm typecheck`，`frontend` 目录执行 `pnpm build`，`mobile-h5` 目录执行 `pnpm build`，均通过，后续对比用
- [X] T002 确认本切片不改 `server/utils/ai/`、不新增 npm 依赖、不新增数据库表；`parse-one` 只复用现有 `chatCompletions`、`acquireDailyQuota`、`writeAiAudit`、`loadTypeLists`、`readBillRole`、`resolveTimeZone`

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 落地 `POST /api/v1/ai/parse-one`。手机故事都依赖它。成员可见上线按第二段规则实现：双类型白名单、原文最长 2000 字、草稿最多 20 条

**⚠️ 关键**: 本阶段完成前，不得开始 US1、US2、US3。US4、US5 不依赖本接口，但仍须等本阶段的类型定义完成后再改 `parse-batch`

- [X] T003 在 `server/modules/ai/types.ts` 增加 `ParseOneInput`（`billId` 必填，`text` 去首尾空白后非空且最长 2000 字，`timezone` 可选 IANA）、`ParseDraftItem`（`type` 为 `1` 或 `2`；支出填 `costTypeId`/`costTypeName` 且收入侧为空字符串；收入填 `incomesTypeId`/`incomesTypeName` 且支出侧为空字符串；`money` 为元，无法解析时为 `0`；`date` 为 `YYYY-MM-DD` 且不留空；`remark` 默认对应原文或片段；不含归属人、不含把握度）和 `ParseOneResult`（`items` 数组，成功时 1 到 20 条）
- [X] T004 在 `server/modules/ai/parse-service.ts` 用提示词约束一句话日期：写入当前日期和时区；每条自己的日期优先；后一条写了「今天」或其他日期时不得套用前一条日期；服务端只接受合法 `YYYY-MM-DD`，不合法时回落请求时区的今天，结果不得留空（依赖 T003）
- [X] T005 在 `server/modules/ai/parse-service.ts` 实现 `parseOne`：提示词注入未隐藏支出类型和收入类型，要求输出 JSON 数组；`timeoutMs` 取 25000；收敛时类型必须命中对应侧未隐藏名单，错侧或未知类型清空；金额非有限数字时为 `0`；备注空则回填对应原文；丢弃归属人、把握度和未声明字段；超过 20 条截到 20 条；0 条视为失败（依赖 T003、T004）
- [X] T006 在 `server/modules/ai/router.ts` 新增 `POST /parse-one`，顺序不得颠倒：① 原文去空白后非空、最长 2000 字、时区可识别，失败不计次；② `billId` 必填与成员校验，失败审计 `forbidden_bill` 且不计次；③ `loadTypeLists` 后过滤未隐藏类型，两类都空则拒绝且不计次，提示「当前账本没有可解析的类型」；仅支出为空但还有收入类型、或仅收入为空但还有支出类型时仍允许；④ 未配置不计次；⑤ `acquireDailyQuota`，Redis 失败则关闭；⑥ 调用 `parseOne`；⑦ `writeAiAudit`，能力名 `parse-one`，不含密钥、提示词和正文。失败文案复用现网 `messageFor`。请求忽略客户端自造类型名单、归属人和金额（依赖 T005）

**检查点**: 用登录成员调用 `parse-one` 能拿到 `{ items }` 草稿；非成员、空原文、非法时区被拒绝且不计次；接口不写库

---

## 阶段 3：用户故事 1 - 小程序用一句话预填一笔支出（优先级：P1）🎯 MVP

**目标**: 小程序底部「记一笔」和账本内「+」都能用一句话预填一笔支出，确认后才保存

**独立测试**: 在小程序两处入口各解析「今天午饭 35」，核对预填、归属说明、确认前流水无新记录，保存后字段与手工录入一致。再核「12.07 午饭 35」为今年 12 月 7 日，以及先改表单日期再解析「午饭 35」后日期回到今天

### 用户故事 1 的实现

- [X] T007 [P] [US1] 在 `miniapp/miniprogram/apis/index.ts` 增加 `parseOne({ billId, text, timezone })`，请求 `POST /api/v1/ai/parse-one`；`timezone` 取客户端 IANA 时区
- [X] T008 [US1] 在 `miniapp/miniprogram/components/record-form/index.ts` 新增预填方法：不走编辑 `initial.id`；写入收支、金额、日期、分类、备注；不改 `belongUserIds`；设置防覆盖标记，避免 `bill` 观察逻辑用上次偏好分类盖掉草稿分类（依赖 T007）
- [X] T009 [P] [US1] 在 `miniapp/miniprogram/pages/record-add/index.wxml`、`index.ts`、`index.wxss` 增加一句话输入和解析操作；解析中显示进行中且不可重复提交；成功且仅一条支出草稿时调用表单预填，并提示「已预填，请确认后保存；归属沿用默认，请手改」；开发演示若收到收入草稿或多条草稿，不预填、不建队列，提示本阶段只验收支出单条，表单保持可手填；失败、次数用完、未配置、两类都空时提示且表单可手填；空原文不发请求（依赖 T007、T008）
- [X] T010 [US1] 在 `miniapp/miniprogram/packageDetail/pages/record-create/index.wxml`、`index.ts`、`index.wxss` 复用与 T009 相同的解析条和预填调用，两处体验一致（依赖 T008、T009）
- [X] T011 [US1] 确认 `miniapp/miniprogram/pages/record-add/index.ts` 与 `miniapp/miniprogram/packageDetail/pages/record-create/index.ts` 保存仍走现有 `miniapp/miniprogram/apis/index.ts` 的 `addTransaction`；解析成功但未点完成或再记一笔时流水不新增；保存校验仍是金额大于 0、须选分类

**检查点**: 小程序支出一句话可独立验收。对成员发布前还必须完成 US2、US3

---

## 阶段 4：用户故事 2 - 移动端 H5 用同一套一句话预填（优先级：P1）

**目标**: H5 记一笔获得与小程序相同的支出预填、确认和保存体验

**独立测试**: 在 `/mobile/` 底部「记一笔」和账本内新建各完成一次「今天午饭 35」的解析、预填、确认保存，对照小程序字段与归属说明；再记一笔成功后一句话输入被清空

### 用户故事 2 的实现

- [X] T012 [P] [US2] 新建 `mobile-h5/src/api/ai.ts`，封装 `parseOne({ billId, text, timezone })`，`timezone` 取客户端 IANA 时区，走现有 `mobile-h5/src/api/http.ts`；不引入 `parse-batch`
- [X] T013 [US2] 在 `mobile-h5/src/components/RecordForm.vue` 的 `defineExpose` 增加预填方法：写入 `type`、金额、日期、分类、备注；不覆盖 `belongUserIds`；先切收支再写备注，避免现有切类型清空备注；防止随后的 `syncFromProps` 用偏好分类盖掉草稿（依赖 T012）
- [X] T014 [P] [US2] 在 `mobile-h5/src/views/record-add/RecordAddView.vue` 于 `RecordForm` 上方增加一句话输入和解析；成功且仅一条支出草稿时预填，并显示与小程序相同的确认和归属说明；开发演示若收到收入草稿或多条草稿，处理与 T009 相同；失败可手填；「再记一笔」成功并 `resetForAgain` 后清空一句话输入（依赖 T012、T013）
- [X] T015 [US2] 在 `mobile-h5/src/views/record-create/RecordCreateView.vue` 做与 T014 相同的解析条、预填和清空输入；登录、账本、照片、保存后跳转保持不变；保存仍走 `mobile-h5/src/api/transaction.ts` 的 `addTransaction`（依赖 T013、T014）

**检查点**: H5 支出一句话可独立验收，行为与 US1 对齐

---

## 阶段 5：用户故事 3 - 收入句与混合句逐笔确认（优先级：P2）

**目标**: 小程序和 H5 的一句话入口同时支持收入和混合句；多条草稿逐笔确认，不一次落库

**独立测试**: 两端各解析「工资到账 12000」「午饭 35，收到报销 200」。核对单条切到收入态、混合句出现两条草稿、关闭未点选等于放弃、点选后其余进队列、再记一笔预填下一条、可跳过当前条、完成离开丢弃剩余草稿

### 用户故事 3 的实现

- [X] T016 [US3] 确认 `server/modules/ai/parse-service.ts` 与 `router.ts` 的 `parse-one` 已按收入和混合句返回 `type`、收入类型和多条 `items`；若 T005/T006 只做了支出单条，在此补齐双白名单、最多 20 条、类型错侧清空（依赖 T006）
- [X] T017 [P] [US3] 改 `miniapp/miniprogram/pages/record-add/` 与 `miniapp/miniprogram/packageDetail/pages/record-create/`：输入提示可描述花费、收入或混合内容；仅一条时按 `type` 预填并切收支；多于一条时弹出草稿列表（收支、类型名、金额、日期）；未点选就关闭则放弃，表单保持解析前内容，不建队列；点选一条后其余进入页面内队列，不入库（依赖 T009、T010、T016）
- [X] T018 [US3] 在上述小程序两页实现队列：当前条「再记一笔」保存成功且队列非空时自动预填下一条并提示剩余条数；提供跳过，跳过不保存并丢弃当前条，有后续则预填下一条，无后续则回到可手填；「完成」只保存当前条并丢弃剩余草稿；不提供全部连记；离开页面未保存草稿不落库（依赖 T017）
- [X] T019 [P] [US3] 改 `mobile-h5/src/views/record-add/RecordAddView.vue` 与 `mobile-h5/src/views/record-create/RecordCreateView.vue`，队列状态放在父页，预填仍调用 `RecordForm` 预填方法；交互与 T017、T018 相同（依赖 T014、T015、T016）
- [X] T020 [US3] 收入预填时若当前归属不是单人，走现有「收入只能选一名归属人」规则；类型对不上则留空由成员手选；支出主路径「今天午饭 35」仍按支出预填（依赖 T008、T013、T017、T019）

**检查点**: 小程序和 H5 都能解析收入与混合句，未确认草稿写入次数为 0。此时才允许对成员开放一句话入口

---

## 阶段 6：用户故事 4 - 电脑批量解析支持收入行（优先级：P2）

**目标**: 电脑支出页和收入页共用同一个「批量解析」按钮，一行可以是支出或收入，按行保存

**独立测试**: 在电脑当前账本粘贴含支出行和「工资到账 12000」的多行文本，解析后分别改类型、金额、日期、归属人并批量保存；再回归一组纯支出行

### 用户故事 4 的实现

- [X] T021 [US4] 在 `server/modules/ai/types.ts` 为批量解析行增加 `type`、`incomesTypeId`、`incomesTypeName`；保留 `index`、`costTypeId`、`costTypeName`、`money`、`date`，不删不改名
- [X] T022 [US4] 改 `server/modules/ai/parse-service.ts` 的批量提示词与收敛：加载未隐藏支出类型和收入类型；每行判断收支；支出行填支出类型，收入行填收入类型，另一侧为空；类型错侧清空；日期规则保持现网按行解析，不套用一句话开头日期裁定（依赖 T021）
- [X] T023 [US4] 改 `server/modules/ai/router.ts` 的 `POST /parse-batch`：加载收入类型；两类都空才因无类型拒绝，提示「当前账本没有可解析的类型」；仅支出为空但有收入类型、或仅收入为空但有支出类型时仍允许；请求字段、行数上限、成员校验、日额度、能力名 `parse-batch` 不变（依赖 T022）
- [X] T024 [P] [US4] 改 `frontend/src/views/record/hooks/use-parse.ts`：读取每行 `type`、`incomesTypeId`、`incomesTypeName`；支出行仍映射 `costTypeId`；备注继续用对应原文行填充；日期为空时仍用当天
- [X] T025 [US4] 改 `frontend/src/views/record/Record.vue`：去掉 `v-show="type === 1"`，支出页和收入页显示同一个「批量解析」按钮；结果表按行切换支出或收入类型下拉；收入行归属人不能选「全部」；不新增一句话入口（依赖 T024）
- [X] T026 [US4] 改 `frontend/src/views/record/hooks/use-add-edit.ts` 的 `batchAdd`：按行提交 `type`；支出行传 `costTypeId`，收入行传 `incomesTypeId`；收入行 `belongUserIds` 只能一名成员；不再把整批写成当前页的 `type`（依赖 T025）

**检查点**: 电脑混合批量解析可保存为对应收支明细；纯支出批量解析回归通过；缺少账本仍提示且不计次

---

## 阶段 7：用户故事 5 - 电脑批量解析结果表删除须确认（优先级：P3）

**目标**: 删除批量解析结果表中的草稿行前必须二次确认

**独立测试**: 解析出至少两行，点其中一行删除，分别走取消和确认；取消后行仍在，确认后只少这一行，账本流水不变。按取消、确认各抽查不少于 5 次

### 用户故事 5 的实现

- [X] T027 [US5] 改 `frontend/src/views/record/Record.vue` 结果表删除：点击后先 `ElMessageBox.confirm`，文案表达确定删除该行解析结果；确认前不得 `splice`；取消后该行及已改字段保留；确认后只从 `batchResults` 去掉该行，不调用删除已保存明细的接口；表格为空时批量保存仍不可用。取消、确认各抽查不少于 5 次（可与 T025 同文件，若 US4 未完成也可先改现网删除按钮）

**检查点**: 删除草稿必须确认；已保存明细删除流程不变

---

## 阶段 8：打磨与横切

**目的**: 手册、构建和三端验收

- [X] T028 更新 `docs/用户手册.md`：6.7 改为支出页和收入页共用批量解析、支持收入行、删除须确认；11.4 与 12.3 增加小程序和 H5 一句话流程、确认后才保存、失败可手改、归属须手改；同步对照表中「批量解析仅支出」的表述
- [X] T029 按 [quickstart.md](./quickstart.md) 做构建：`server` 的 `pnpm typecheck`，`frontend` 与 `mobile-h5` 的 `pnpm build`，小程序开发者工具编译，均通过
- [X] T030 按 [quickstart.md](./quickstart.md) 验收小程序、H5、电脑批量解析和回归：两端各跑规格 20 句，类型可用率与金额可手改比例均不低于 80%，日期规则违规次数为 0；小程序与 H5 各连续成功解析「今天午饭 35」20 次，每端至少 19 次在 8 秒内完成；确认前成功解析各至少 10 次流水不新增；非成员拒绝且不计次抽查不少于 5 次；删除确认的取消与确认各不少于 5 次；确认官网和旧 `mobile/` 无改动

**检查点**: 三端行为与规格、手册一致，可进入实现后的对照收敛

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成；阻塞 US1、US2、US3；US4 改 `parse-batch` 前须完成 T003 的类型文件约定
- **用户故事**: 均依赖对应前置。US1 与 US2 在阶段 2 之后可并行。US3 依赖 US1、US2 的预填方法。US4 可与手机故事并行。US5 可独立先做，也可在 US4 改同一 `Record.vue` 时一并完成
- **打磨**: 依赖拟发布的故事完成。对成员发布必须包含 US1、US2、US3

### 用户故事依赖

- **US1**: 依赖 `parse-one`，不依赖 H5 或电脑
- **US2**: 依赖 `parse-one`，可与 US1 并行，但须对照 US1 的预填规则
- **US3**: 依赖 US1、US2 的入口和预填，以及 `parse-one` 的收入与多笔
- **US4**: 依赖 `parse-batch` 扩展，不依赖一句话入口
- **US5**: 只改电脑结果表删除，可独立于收入行先交付

### 每个用户故事内部

- 先服务端契约，再客户端预填，再页面入口
- 同一文件的后续任务等前一任务完成，例如 T009 完成后再改同一页做 T017
- 本故事检查点通过后再进入依赖它的下一故事

### 并行机会

- T007 与 T012 可并行
- T009 与 T014 在各自预填方法完成后可并行
- T017 与 T019 可并行
- T024 可与手机页面任务并行
- US5 可与 US1/US2 并行

---

## 并行示例：用户故事 1 与用户故事 2

```bash
# 阶段 2 完成后可同时开始两端客户端：
任务: "在 miniapp/miniprogram/apis/index.ts 增加 parseOne"
任务: "新建 mobile-h5/src/api/ai.ts 封装 parseOne"

# 预填方法完成后可同时做两处入口中的第一处：
任务: "在 miniapp/miniprogram/pages/record-add/ 增加解析条"
任务: "在 mobile-h5/src/views/record-add/RecordAddView.vue 增加解析条"
```

---

## 实施策略

### 先做可演示的支出预填（US1）

1. 完成阶段 1、阶段 2
2. 完成 US1
3. 用小程序验收支出一句话
4. 这只是开发演示，不能对成员只开放这一入口

### 增量交付

1. 准备 + 基础能力：`parse-one` 可用
2. US1 + US2：两端支出预填可演示
3. US3：收入与混合句队列完成，此时才对成员开放一句话入口
4. US4 + US5：电脑批量解析收入行和删除确认
5. 手册与 quickstart 验收

### 多人并行

1. 共同完成阶段 1、阶段 2
2. 之后可分工：一人 US1，一人 US2，一人 US4/US5
3. US3 等两端预填完成后再合入

---

## 备注

- 共 30 项任务
- US1：T007–T011（5）；US2：T012–T015（4）；US3：T016–T020（5）；US4：T021–T026（6）；US5：T027（1）
- 准备 2 项，基础 4 项，打磨 3 项
- 建议 MVP 演示范围是 US1；成员可见最小发布范围是 US1+US2+US3
- 所有任务均为 `- [ ] Txxx` 清单格式，故事阶段带 `[USn]`，并写明文件路径

---

## Phase 9: Convergence

- [X] T031 让小程序跳过最后一条草稿时真正丢掉预填：`miniapp/miniprogram/components/record-form/index.ts` 的 `discardAiDraft` 须清空金额、备注、收支、分类和已选照片，回到可手填的新增态；底部「记一笔」与账本内新建共用该表单，两处都要生效，避免点完成把已跳过的草稿写入账本。对照 H5 已清空金额和备注的行为 per FR-014 / US3/AC7 (partial)

---

## Phase 10: Convergence

- [X] T032 CRITICAL 按宪章对齐规格与用户手册：成员确认需要「默认手工记账，按钮切换一句话解析」。已更新 `spec.md` 用户故事 1、用户故事 2、FR-001、FR-017、SC-009，使 `docs/用户手册.md` 11.4、12.3 与规格验收场景一致 per Constitution I (contradicts)
- [X] T033 保持小程序与 H5 打开记一笔的新验收：底部「记一笔」和账本内新建打开后默认手工记账，上方有「手工记账」「一句话解析」按钮；点「一句话解析」后看到一句话输入和解析操作；解析成功切回手工记账并预填。`miniapp/miniprogram/pages/record-add/`、`miniapp/miniprogram/packageDetail/pages/record-create/`、`mobile-h5/src/views/record-add/RecordAddView.vue`、`mobile-h5/src/views/record-create/RecordCreateView.vue` 已按该交互实现 per US1/AC1 / US2/AC1 (contradicts)
- [X] T034 保留记一笔页「手工记账 / 一句话解析」两页切换：规格、计划、界面契约和快速验收已写入该交互，不恢复为打开即在表单上方展示解析条 per US1/AC1 / plan: record-add parse bar (unrequested)

---

## Phase 11: Convergence

- [X] T035 让小程序底部「记一笔」再次打开时回到手工记账：`miniapp/miniprogram/pages/record-add/index.ts` 是 tab 页，当前 `onShow` 只在账本变化时重置 `entryMode`。成员切到「一句话解析」后离开再从底部进入，仍停在解析页。须在再次打开该页时把 `entryMode` 设回手工记账，并与账本内新建入口的默认手工保持一致 per FR-001 / US1/AC1 (partial)
