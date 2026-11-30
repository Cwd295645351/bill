---
description: "账本成员并入家庭资产成员的实现任务列表"
---

# 任务列表：账本成员并入家庭资产成员

**输入**: `/specs/028-link-asset-members/` 下的设计文档

**前置条件**: plan.md（必须）、spec.md（用户故事必须）、research.md、data-model.md、contracts/、quickstart.md

**测试**: 规格未要求自动化测试。本列表不写单测或契约测。交付前按 [quickstart.md](./quickstart.md) 在电脑网页、移动端 H5 和微信小程序手工验收。

**组织方式**: 按用户故事分组。不新增表、不新增接口。契约见 [contracts/asset-member.md](./contracts/asset-member.md) 与 [contracts/departed-transaction.md](./contracts/departed-transaction.md)。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1、US2、US3、US4）
- 描述中须含确切文件路径

## 路径约定

- 后端：`server/`
- 电脑网页：`frontend/src/views/`
- 移动端 H5：`mobile-h5/src/`
- 微信小程序：`miniapp/miniprogram/`
- 宪章：`.specify/memory/constitution.md`
- 手册：`docs/用户手册.md`
- 不改 `website/`，不恢复旧 `mobile/`

---

## 阶段 1：准备（共享基础设施）

**目的**: 把创建者清理已离开成员流水的例外写进宪章。未完成前不得改业务代码

- [x] T001 将 `.specify/memory/constitution.md` 从 3.7.0 升为 3.8.0。原则 III 保留「记账人由系统记录，不可改；只有记账人本人可以编辑或删除自己录入的明细」，并写明唯一例外：账本创建者可以修改、删除记账人已经不在该账本的流水；仍在账本中的其他成员所记流水，创建者不得改、不得删。判断只看记账人，不看归属人。同步文首影响说明。本任务完成前不得修改 `server/`、`frontend/`、`mobile-h5/`、`miniapp/`

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 资产成员能记下对应的账本账号，并给已有账本补上对应关系。本阶段完成前不得开始用户故事

**⚠️ 重要**: 本阶段完成前，不得开始用户故事实现

- [x] T002 在 `server/database/models/asset.ts` 的 `members` 增加可空 `userId`，库列 `user_id`，类型 `CHAR(36)`。空表示自定义成员，有值表示对应账本账号。不改资产、盘点、养老计划的字段。注释写明：有账号编号的是账本成员，空的是自定义成员（依赖 T001）
- [x] T003 在 `server/database/ensureAssetSchema.ts` 中，若 `members.user_id` 不存在则追加该可空列，可重复执行。列就绪后按 `specs/028-link-asset-members/data-model.md` 回填当前每一名账本成员：已有未删除的对应行则跳过；只有已删除的对应行则取消删除并把名字改为当前昵称；没有对应行时，未删除、无账号、同名的资产成员恰好一条才写入账号编号；零条或多条则新建一条未删除的对应成员，名字为当前昵称。不改其余自定义成员。回填后再补唯一约束：同一 `bill_id` 与同一非空 `user_id` 最多一行，账号为空可以多行。`server/database/index.ts` 已调用该函数，不要另建启动入口（依赖 T002）

**检查点**: 重启后旧账本里，当前账本成员都有一名未删除的对应资产成员。恰好同名的一条并入原资产，重名的不猜测。接口行为尚未改变

---

## 阶段 3：用户故事 1 - 账本成员直接出现在家庭资产里（优先级：P1）🎯 MVP

**目标**: 创建或加入账本后，此人立即出现在资产名单，名字用当时昵称。自定义成员仍可添加。账本成员不能在资产页改名或隐藏

**独立测试**: 新建账本，不手工添加资产成员，直接登记一笔属于创建者的资产。再添加没有账号的家人。与未隐藏成员同名时不能添加。改昵称后三端资产名字跟着变。不必退出账本

### 用户故事 1 的实现

- [x] T004 [US1] 按 `specs/028-link-asset-members/contracts/asset-member.md` 改 `server/modules/asset/member-service.ts`。列表、创建、改名的成功体只含编号、名字、账本和 `linked`（有账号编号为 `true`），不得返回账号编号。创建时名字去掉首尾空白，空或超过 64 字失败；与任一未删除成员同名失败，不创建。`linked` 为真时改名失败，文案说明名字随昵称变化；隐藏失败，文案说明请使用退出账本。自定义成员名下还有未删除资产时隐藏仍失败。不新增路由，`server/modules/asset/router.ts` 保持原路径（依赖 T003）
- [x] T005 [US1] 在 `server/modules/bill/service.ts` 的创建账本和首次加入中同步资产成员，与账本成员写入同一事务。已有未删除的对应行则不新建。没有已删除的对应行时：未删除、无账号、同名恰好一条则只写账号编号，资产不动；同名零条或多条则新建，名字为当前昵称。本任务不实现「取消删除已停用行」，那是 T011（依赖 T004）
- [x] T006 [US1] 在 `server/modules/auth/service.ts` 更新昵称时，除现有账本成员显示名外，同时更新该账号全部已对应资产成员的名字，包括已删除的行。金额和盘点不改（依赖 T003）
- [x] T007 [P] [US1] 在 `frontend/src/views/asset/type.d.ts` 为资产成员增加 `linked`。`frontend/src/views/asset/components/AssetMemberDialog.vue` 与 `frontend/src/views/asset/hooks/use-members.ts`：`linked` 为真时只显示名字，不提供改名和隐藏。说明改为：账本成员默认在这份名单里；没有账号的家人可以另外添加；名下还有资产时不能隐藏，隐藏后这个人离开名单。删掉「隐藏后资产仍算在全部里」和「资产成员和记账成员不是同一份名单」（依赖 T004）
- [x] T008 [P] [US1] 在 `mobile-h5/src/api/asset.ts` 的资产成员类型增加 `linked`。`mobile-h5/src/views/asset/MembersView.vue` 的只读、隐藏和说明与 T007 相同（依赖 T004）
- [x] T009 [P] [US1] 在 `miniapp/miniprogram/packageAsset/pages/members/index.ts` 与 `index.wxml` 按 `linked` 隐藏改名和隐藏入口，说明与 T007 相同。`miniapp/miniprogram/apis/index.ts` 的成员请求仍走原路径，能读到 `linked` 即可（依赖 T004）

**检查点**: 三端新建或加入后不用手工添加就能选中自己登记资产。账本成员不能改名、不能隐藏。自定义成员规则仍在

---

## 阶段 4：用户故事 2 - 退出后藏起资产，再次加入原样恢复（优先级：P1）

**目标**: 退出或被移出只停用资产成员。资产、盘点和养老计划留在原成员上，停用期间不出现。再次加入恢复同一人及其原数据

**独立测试**: 给非创建者登记两笔资产、各两条盘点，并保存其养老计划。退出后「全部」、四笔钱、月历、趋势、资产组成和对账都不含这些资产，且不能改盘点。再次加入后笔数、金额、日期和计划与离开前一致。创建者仍不能退出

### 用户故事 2 的实现

- [x] T010 [US2] 在 `server/modules/bill/service.ts` 的退出和移出中，与删除账本成员同一事务，只把对应资产成员标为已删除。不改资产归属，不删除资产、盘点、养老计划和记账流水。创建者仍不能退出，也不能被移出。没有对应行时仍允许离开账本（依赖 T005）
- [x] T011 [US2] 在 `server/modules/bill/service.ts` 的加入逻辑中，先找该账本里该账号已删除的对应行：找到则取消删除，名字改为当前昵称，不新建，也不并入同名自定义成员。没有这行时才走 T005 的首次加入。恢复后若与另一名未删除成员同名，允许并存（依赖 T010）
- [x] T012 [P] [US2] 在 `server/modules/asset/asset-service.ts` 的列表和带统计列表中，只含所属成员未删除的资产。登记和编辑时成员必须未删除。按编号编辑或删除资产时，所属成员已删除则失败，文案说明该成员已停用，数据不变（依赖 T010）
- [x] T013 [P] [US2] 在 `server/modules/asset/statistics-service.ts` 的总览、四笔钱、月历、趋势和桑基中，只统计所属成员未删除的资产。按已删除成员筛选时按成员不存在失败，且不得把其资产算进「全部」（依赖 T010）
- [x] T014 [P] [US2] 在 `server/modules/asset/month-end.ts` 的月底余额中排除所属成员已删除的资产（依赖 T010）
- [x] T015 [P] [US2] 在 `server/modules/asset/record-flow.ts` 与 `server/modules/asset/record-service.ts` 中，列出或增删改盘点前确认所属成员未删除。已删除则失败，文案说明该成员已停用，盘点不变（依赖 T010）
- [x] T016 [US2] 在 `server/modules/asset/ledger-core.ts` 与 `server/modules/asset/retire-core.ts` 读取资产时排除所属成员已删除的资产。查询已删除成员的对账或养老计划时按成员不存在失败。「全部」的养老计划不受影响。本任务不要改「按名字找记账成员」，那是 T018、T019（依赖 T010）
- [x] T017 [P] [US2] 在 `frontend/src/views/asset/components/AssetMemberDialog.vue`、`mobile-h5/src/views/asset/MembersView.vue`、`miniapp/miniprogram/packageAsset/pages/members/index.wxml` 的说明中补上：退出后其资产和盘点先不显示，再次加入后恢复。不得写「退出后资产转给创建者」（依赖 T007、T008、T009）
- [x] T026 [P] [US2] 成员名单刷新后，若当前选中的资产成员已不在未停用名单里，筛选回到「全部」（空 id），不得停在该人身上显示成员不存在。电脑端在 `frontend/src/views/asset/Asset.vue` 监听 `members`。H5 在 `mobile-h5/src/views/asset/OverviewView.vue`、`FourView.vue`、`MonthView.vue`、`TrendView.vue`、`RetireView.vue`、`FormView.vue` 写入 `mobile-h5/src/stores/asset-view.ts` 的 `memberId`。小程序 `miniapp/miniprogram/packageAsset/pages/asset/index.ts` 已有这段，`pages/four/index.ts`、`pages/month/index.ts`、`pages/trend/index.ts`、`pages/retire/index.ts` 进入或刷新名单时同样处理（依赖 T004）

**检查点**: 退出再加入，资产笔数、每条盘点的金额和日期、养老计划与离开前一致。停用期间「全部」合计不含这些资产。正在看该成员时，筛选回到「全部」

---

## 阶段 5：用户故事 3 - 对账认人，不认名字（优先级：P1）

**目标**: 已对应账本账号的资产成员，年度对账和养老月均按这个账号的记账计算。自定义成员这两项为 0，不得误算给同名的账本成员

**独立测试**: 把一名账本成员的昵称改成与资产侧不同的字，其年度对账收入和支出不是 0，且不出现「没有找到同名的记账成员」。自定义成员的对账和养老月均为 0

### 用户故事 3 的实现

- [x] T018 [P] [US3] 在 `server/modules/asset/ledger-core.ts` 用资产成员的账号编号对照当前账本成员。对上了则 `unmatched` 为假，即使两边名字不同，也不得返回「没有找到同名的记账成员」。账号编号为空时收入和支出为 0，`unmatched` 为真，`message` 为「该成员没有对应的记账账号」。响应里原有金额字段的类型不变（依赖 T016）
- [x] T019 [P] [US3] 在 `server/modules/asset/retire-core.ts` 按与 T018 相同的规则计算月均收支和 `unmatched`、`message`。不得再按名字是否相同选择记账成员（依赖 T016）

**检查点**: 两名昵称相同的账本成员，各自对账只含自己的记账

---

## 阶段 6：用户故事 4 - 创建者可以清理已离开成员记的账（优先级：P2）

**目标**: 流水在离开后仍保留。创建者可以改、删记账人已不在账本的流水；不能改仍在籍的其他成员记的账。人回来后例外消失，已作出的修改不回滚

**独立测试**: 乙记两笔、丙记一笔。乙退出后，创建者在三端能改、删乙的账，不能改丙的账。乙再加入后，创建者不能再改乙剩下的账。不必登记资产

### 用户故事 4 的实现

- [x] T020 [US4] 在 `server/modules/transaction/command-service.ts` 的编辑和删除中按 `specs/028-link-asset-members/contracts/departed-transaction.md` 放宽：操作者是记账人本人则允许；操作者是该账本创建者且记账人已不在本账本则允许；其余拒绝，文案仍是只能编辑或只能删除自己记的账单。只看流水上的记账人，不看归属人。创建者获准修改时，金额、日期、分类、报销、归属人、备注和照片仍走原校验，归属人必须是当前账本成员。不新增路径（依赖 T001）
- [x] T021 [P] [US4] 在 `frontend/src/views/record/Record.vue` 显示改、删的条件改为：本人，或当前用户是账本创建者且该笔记账人不在当前账本成员中。其他人的入口不变（依赖 T020）
- [x] T022 [P] [US4] 在 `mobile-h5/src/views/bill-detail/BillDetailView.vue`、`mobile-h5/src/views/record-search/RecordSearchView.vue`、`mobile-h5/src/views/record-edit/RecordEditView.vue`、`mobile-h5/src/components/RecordForm.vue` 使用与 T021 相同的条件。创建者可以进入已离开成员的流水；在籍他人的流水仍提示只能编辑或删除自己记的账单（依赖 T020）
- [x] T023 [P] [US4] 在 `miniapp/miniprogram/packageDetail/pages/bill-detail/index.ts`、`miniapp/miniprogram/packageDetail/pages/record-search/index.ts`、`miniapp/miniprogram/packageDetail/pages/record-edit/index.ts`、`miniapp/miniprogram/components/record-form/index.ts` 使用与 T021 相同的条件（依赖 T020）

**检查点**: 三端按钮与接口一致。离开期间已改或已删的流水，成员再次加入后不恢复原样

---

## 阶段 7：打磨与横切

**目的**: 手册与规格一致，并按快速验收走完三端

- [x] T024 [P] 更新 `docs/用户手册.md` 第 3.2 节、第 10.1 节、权限表，以及「只能改自己记的账」「删了资产成员，他的钱还在吗」等问答。写明：账本成员默认在资产名单里且不能在资产页改名或隐藏；没有账号的家人可以另外添加；名下还有资产不能隐藏；退出后资产和盘点先不显示，再次加入后恢复；创建者只能额外改、删记账人已离开的流水。删掉「两份名单、不自动同步」「隐藏后资产仍留在家庭合计」
- [x] T025 按 `specs/028-link-asset-members/quickstart.md` 在电脑网页、移动端 H5 和微信小程序验收名单、旧账本回填、退出与恢复、对账和流水清理。退出步骤须核对筛选回到「全部」，以及概览结算仍出现已离开的人。未通过则先改对应任务，不得把未核对的项记为完成（依赖 T009、T017、T019、T023、T024、T026）

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖。T001 未完成不得改业务代码
- **基础能力（阶段 2）**: 依赖 T001。T003 依赖 T002。阻塞全部用户故事
- **用户故事（阶段 3 至 6）**: 依赖阶段 2。US1 先于 US2，因为加入和退出写在同一 `server/modules/bill/service.ts`
- **打磨（阶段 7）**: 依赖所涉用户故事完成。T025 依赖三端与手册

### 用户故事依赖

- **用户故事 1（P1）**: 阶段 2 完成后即可开始。MVP
- **用户故事 2（P1）**: 依赖 US1 的加入同步（T005）。资产排除任务 T012 至 T015 彼此可并行
- **用户故事 3（P1）**: 逻辑上只需要账号编号，但与 US2 同改 `ledger-core.ts`、`retire-core.ts`。先做完 T016，再并行 T018 与 T019
- **用户故事 4（P2）**: 只依赖 T001 和现有退出会删掉账本成员关系。可与 US1 并行，但不要和 US2 同时改退出函数。三端入口在 T020 之后并行

### 并行机会

- T007、T008、T009 在 T004 之后并行
- T012、T013、T014、T015、T017、T026 可并行。T026 只依赖成员名单，不依赖退出函数；T012 至 T015、T017 在 T010 之后
- T018 与 T019 在 T016 之后并行
- T021、T022、T023 在 T020 之后并行
- T024 可在功能完成后与最后核对分开进行，但 T025 要等手册改完

---

## 并行示例：用户故事 1

```text
# T004 完成后同时改三端成员页：
任务: "frontend/src/views/asset/components/AssetMemberDialog.vue 与 hooks/use-members.ts"
任务: "mobile-h5/src/views/asset/MembersView.vue"
任务: "miniapp/miniprogram/packageAsset/pages/members/index.wxml"
```

## 并行示例：用户故事 2

```text
# T010 完成后同时收紧各读取入口：
任务: "server/modules/asset/asset-service.ts"
任务: "server/modules/asset/statistics-service.ts"
任务: "server/modules/asset/month-end.ts"
任务: "server/modules/asset/record-flow.ts 与 record-service.ts"
```

## 并行示例：用户故事 4

```text
# T020 完成后同时放开三端入口：
任务: "frontend/src/views/record/Record.vue"
任务: "mobile-h5 的账单详情、搜索、编辑和记一笔"
任务: "miniapp 的账单详情、搜索、编辑和记一笔"
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1：宪章 3.8.0
2. 完成阶段 2：补列与回填
3. 完成阶段 3：名单同步和三端只读
4. **停下来验收**：新建账本即可选中自己登记资产，账本成员不能改名或隐藏
5. 再做退出恢复、对账认人、流水清理

### 增量交付

1. 准备 + 基础能力 → 旧账本成员已出现在资产名单，接口尚未限制改名
2. 用户故事 1 → 三端名单可独立演示
3. 用户故事 2 → 退出再加入，盘点原样回来
4. 用户故事 3 → 改昵称后对账不再变成 0
5. 用户故事 4 → 创建者能清理已离开成员的流水，仍不能动在籍他人的账
6. 手册与快速验收

### 多人并行策略

1. 一起完成 T001 至 T003
2. 之后一人做 US1 的服务端（T004 至 T006），三端在 T004 后分头做
3. US2 的退出函数由同一人接着改，资产读取分给其他人
4. US4 可另开，只要不同时改 `server/modules/bill/service.ts`

---

## 备注

- [P] 表示不同文件、且所标依赖已完成
- 规格未要求自动化测试，不要另建测试框架
- 每完成一个故事就按该故事的独立测试停一次
- 不得把资产改挂给创建者，不得在退出时删除流水
