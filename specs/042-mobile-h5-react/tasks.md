# 任务列表：移动端 H5 全量行为对等替换

**输入**: `/specs/042-mobile-h5-react/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)、[spec.md](./spec.md)、[research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)  
**测试**: 规格无强制自动化门禁；验收按 [quickstart.md](./quickstart.md) 在浏览器对照手册第 12 章（本列表不写单测任务）

**组织方式**: 按用户故事分组。开发期可按故事对照验收；**生产切流必须等 US1～US7 全部通过**。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1～US7）
- 描述中含确切文件路径

## 路径约定

- 开发期实现：`mobile-react/`
- 冻结对照：`mobile-h5/`（除紧急线上修复外不改 Vue 源码）
- 切流后规范目录：`mobile-h5/`
- 不改：`server/`、`frontend/`、`miniapp/`、`website/`、旧 `mobile/`

---

## 阶段 1：准备（共享基础设施）

**目的**: 宪章门禁、依赖与工程骨架就绪

- [x] T001 修订 `.specify/memory/constitution.md`：版本 `3.10.1` → `3.11.0`（MINOR）；原则 II 表格中移动端 H5 由「Vue 3」改为「React + antd-mobile」；技术栈落点仍写 `mobile-h5/src/`；**不得**把 `mobile-react/` 写入长期宪章。未完成本任务不得开始后续实现（2026-12-21 已完成）
- [x] T002 在 `mobile-react/package.json` 安装并锁定：`react-router`、`antd-mobile`、`zustand`、`@tanstack/react-query`、`ky`、`echarts`、`dayjs`、`jsrsasign` 及对应类型；**不得**加入 `axios` / `ofetch`；包管理用 pnpm
- [x] T003 改写 `mobile-react/vite.config.ts`：`base: '/mobile/'`，别名 `@` 指向 `mobile-react/src`，`server.port` 4100，`server.host` `0.0.0.0`，代理 `/api` 到 `http://127.0.0.1:3000`
- [x] T004 在 `mobile-react/src/` 建立目录：`api/`、`queries/`、`stores/`、`utils/`、`components/`、`layouts/`、`views/`、`styles/`、`assets/iconfont/`；删除脚手架演示页对后续路由的占用（`mobile-react/src/App.tsx`、`mobile-react/src/App.css`）
- [x] T005 [P] 从 `mobile-h5/src/assets/iconfont/` 拷贝到 `mobile-react/src/assets/iconfont/`；分类图标语义不变
- [x] T006 [P] 将 `mobile-h5/src/styles/index.css` 迁到 `mobile-react/src/styles/index.css`：保留 `--ledger-paper: #f6f5f2`、`--ledger-accent: #1f6f5b`、`--ledger-income: #1f7a4d`、`--ledger-expense: #c2413a` 及 `--bill-*`；`--van-*` 改为 antd-mobile 主题 token
- [x] T007 修改 `script/dev.js`：开发期 h5 任务改为 `cwd: mobile-react`，端口仍 4100；**不得**改生产 Nginx 或把临时工程部署到 `/mobile/`

**检查点**: `mobile-react` 能 `pnpm install`；宪章已是 3.11.0；Vite 配置含 `/mobile/` 与 4100

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: HTTP、会话、路由、Query 与无框架工具就绪

**⚠️ 关键**: 本阶段完成前，不得开始用户故事实现

- [x] T008 实现 `mobile-react/src/api/http.ts`：`ky.create({ prefixUrl: '/api/v1', timeout: 30000 })`；`beforeRequest` 注入 `Authorization: bearer <token>`；业务 `retCode===401` 与 HTTP 401 共用单飞刷新锁，成功则重放，失败则清会话并跳登录；`request<T>({ silent })` 非 silent 时网络错误 Toast「网络异常」或服务端 `message`；关闭 ky 默认 retry；`FormData` 不手动设 Content-Type；刷新 token 用无 401 hook 的独立 ky 实例调用 `PUT /common/refreshToken`
- [x] T009 [P] 平移 `mobile-react/src/api/common.ts`：路径与字段对齐 `mobile-h5/src/api/common.ts`（captcha、login_config、login、register、refreshToken、logout、profile、password、avatar）
- [x] T010 [P] 平移 `mobile-react/src/api/bill.ts`：对齐 `mobile-h5/src/api/bill.ts` 的 `/bill/list`、`/bill`、invite、join、quit
- [x] T011 [P] 平移 `mobile-react/src/api/transaction.ts`：对齐流水增删改查、当月支出、`POST /transaction/image`
- [x] T012 [P] 平移 `mobile-react/src/api/ai.ts`：`POST /ai/parse-one`、`POST /ai/parse-image`；截图超时 5 分钟；最多 9 张 `file`
- [x] T013 [P] 平移 `mobile-react/src/api/budget.ts`、`mobile-react/src/api/plan.ts`、`mobile-react/src/api/overview.ts`：URL/字段与现网一致；概览只读 `GET /overview/mobile` 与 `GET /overview/records`
- [x] T014 [P] 平移 `mobile-react/src/api/asset.ts`：路径与方法对齐 `mobile-h5/src/api/asset.ts`（members、list-stats、overview、member、asset、records、record、exchange-rate、four-money、monthly-report、trend、ledger、retire-plan）；盘点分页 `pageSize: 10`
- [x] T015 实现 `mobile-react/src/stores/session.ts`：读写 sessionStorage 键 `userInfo`、`expiresAt`（毫秒时间戳）；须含 `accessToken`；过期视为未登录；提供 `setSession` / `patchTokens` / `patchUserInfo` / `clearSession`
- [x] T016 [P] 实现 `mobile-react/src/stores/bill-context.ts`：读写 sessionStorage 键 `lastBillId`；当前账本不进 Query
- [x] T017 [P] 实现 `mobile-react/src/stores/asset-view.ts`：成员、排除固定资产、隐藏金额、对比日、对账年份；`reset()` 恢复默认；`bindBill` 换账本时重置
- [x] T018 在 `mobile-react/src/main.tsx` 挂载 `QueryClientProvider`：默认 `retry: 0`、`refetchOnWindowFocus: false`；antd-mobile `ConfigProvider` 主色 `#1f6f5b`；引入 `mobile-react/src/styles/index.css` 与 iconfont
- [x] T019 实现 `mobile-react/src/router/index.tsx`：basename `/mobile/`；路由表与 [contracts/ui-h5.md](./contracts/ui-h5.md) 一一对应；未登录跳 `/login?redirect=`；已登录访问 `/login` 时，合法 `redirect`（以 `/` 开头且不以 `//` 开头）否则 `/bills`；未知路径回 `/bills`；离开路径含 `/asset` 时调用 `asset-view.reset()`
- [x] T020 [P] 平移无框架工具到 `mobile-react/src/utils/`：`rsa.ts`（RSAOAEP256 + hextob64）、`date.ts`、`records.ts`、`category-icon.ts`、`money-key.ts`、`upload-photos.ts`、`content-suggestions.ts`（localStorage 键 `contentSuggestions`，自加项最多 10 字）、`record-pref.ts`（localStorage 键 `lastRecordPref`）、`plan-group.ts`、`budget-tone.ts`、`asset-tone.ts`、`asset-format.ts`
- [x] T021 实现 `mobile-react/src/layouts/MainTabLayout.tsx`：底部三入口「账本 / 记一笔 / 我的」，对应 `/bills`、`/record-add`、`/mine`
- [x] T022 确认冻结：除紧急线上修复外不改 `mobile-h5/` Vue 源码；若对照期间发生紧急线上修复，必须同步进 `mobile-react/`，对等验收以修复后的现网行为为准；本阶段不改 `server/`、`frontend/`、`miniapp/`、`website/`

**检查点**: 未登录打开 `/mobile/bills` 会到登录页；ky 能带 token 请求 `/api/v1`；本机键名与现网一致

---

## 阶段 3：用户故事 1 - 注册、登录并保持会话（优先级：P1）🎯 开发期 MVP

**目标**: 用户可在手机网页注册、滑块登录，会话有效期内免密进入；失效后回登录

**独立测试**: 新账号注册后再登录；正确账号进入账本列表；错误密码留在登录流程；凭证失效后打开业务页被送回登录。见 [quickstart.md](./quickstart.md) 场景 A

### 用户故事 1 的实现

- [x] T023 [P] [US1] 实现 `mobile-react/src/components/SliderCaptcha.tsx`：对照 `mobile-h5/src/components/SliderCaptcha.vue`；表单默认不展示；提交后弹窗；对准才继续；失败刷新题目；关闭等于取消；题目约 2 分钟且一次性
- [x] T024 [US1] 实现 `mobile-react/src/views/login/LoginView.tsx`：对照 `mobile-h5/src/views/login/LoginView.vue`；用户名只能包含英文字母和数字；密码至少 8 位且必须同时包含小写字母、大写字母和数字；确认密码须与密码一致；提交前 `GET /common/login_config` 后用 `mobile-react/src/utils/rsa.ts` 加密密码；登录/注册直接调 ky，不走 Query
- [x] T025 [US1] 在 `mobile-react/src/views/login/LoginView.tsx` 展示失败、暂停与过频文案：错误密码或未知账号停留登录页；连续 5 次失败后约 15 分钟内即使密码正确也拒绝，提示含大约等待时间；来源过频提示「操作过于频繁」或现网同等 `message`；注册成功提示后回到登录，不自动进入账本
- [x] T026 [US1] 在 `mobile-react/src/views/login/LoginView.tsx` 与 `mobile-react/src/stores/session.ts`：登录成功写入 `userInfo` / `expiresAt` 后按 redirect 或 `/bills` 跳转；刷新页面后未过期会话仍视为已登录

**检查点**: 场景 A 可在 `mobile-react` 开发地址走通；此时仍不得切生产流量

---

## 阶段 4：用户故事 2 - 管理账本列表并查看明细（优先级：P1）

**目标**: 登录后可列出、新建、进入、改名、删除或退出账本，并查看明细汇总与流水

**独立测试**: 登录后只验证账本列表、进入某一账本明细、空列表提示。见 quickstart 场景 B 第 1～2 步

### 用户故事 2 的实现

- [x] T027 [P] [US2] 新建 `mobile-react/src/queries/bills.ts`：`useBillsQuery` / 账本详情 query，queryFn 只调 `mobile-react/src/api/bill.ts`；key 含账本 id；改名/删除/退出/移除成员 mutation 成功后按账本 key 失效
- [x] T062 [P] [US2] 新建 `mobile-react/src/queries/transactions.ts`：流水列表、当月支出、余额、预算汇总的 query 与增改删 mutation；queryFn 只调 `mobile-react/src/api/transaction.ts`；key 含账本 id；mutation 成功后按该账本 key 失效（US3 记/改/搜复用本文件）
- [x] T028 [US2] 实现 `mobile-react/src/views/bills/BillsView.tsx`：数据走 `mobile-react/src/queries/bills.ts`；只列出有权限账本；空列表提示先创建或让家人邀请；新建名称 3～10 位中英文数字下划线、同一账号不重名；创建者可改名/删除，删除确认含「删除后账本相关数据将无法恢复」；非创建者可退出；左滑可改为 `SwipeAction`，业务结果不变
- [x] T029 [US2] 实现 `mobile-react/src/components/BookTabBar.tsx`：账本内五入口「记账 / 概览 / 预算 / 计划 / 资产」，路径对齐 `/bill/:id` 及其子路径
- [x] T030 [US2] 实现 `mobile-react/src/views/bill-detail/BillDetailView.tsx`：账本详情走 `mobile-react/src/queries/bills.ts`，流水与汇总走 `mobile-react/src/queries/transactions.ts`；标题为账本名称；展示年度支出、当月支出、剩余预算、总投资、总消费、总收入；支出/收入切换；按日分组与当天合计；左分类圆标 + 主行「分类 · 归属人」；下拉刷新、上拉加载，结束显示「没有更多了」；创建者可见「成员」「邀请成员」，可查看名单并移除非创建者（不能移除自己、不能移除创建者，确认文案「确定将「某某」移出账本吗？」）；邀请码可复制，不提供微信分享卡片；进入编辑前把当前流水写入 sessionStorage 键 `editingRecord`

**检查点**: 能从列表进入明细并看到汇总与流水；创建者可移除非创建者；非创建者看不到邀请入口

---

## 阶段 5：用户故事 3 - 记一笔、改账、搜索与智能预填（优先级：P1）

**目标**: 完成手工记账、编辑删除、搜索，以及一句话/截图预填

**独立测试**: 保存一笔支出并在流水中看到；再分别验证编辑自己的账、搜索、一句话预填。见场景 B 第 3～6 步

### 用户故事 3 的实现

- [x] T031 [P] [US3] 实现 `mobile-react/src/components/MoneyKeyboard.tsx`：对照 `mobile-h5/src/components/MoneyKeyboard.vue`；贴底悬浮，不挤扁表单；「完成」只收起键盘，不保存
- [x] T032 [P] [US3] 实现分类宫格（可放在 `mobile-react/src/components/RecordForm.tsx`）：图标+名称，约三行四列左右翻页；已隐藏类型不出现；编辑时若当前分类不在第一页则翻到该页
- [x] T033 [US3] 实现 `mobile-react/src/components/RecordForm.tsx`：支出可多选成员或「全部」，二者互斥，都不选按「全部」；收入只能一名成员；从支出切到收入时若为「全部」或多人，改为自己并提示「收入只能选一名归属人，已改为自己」；金额必须大于 0 且必须选分类；新增固定「无需报销」；照片最多 9 张、单张不超过 10MB；备注规则为有建议又有描述时存「建议[描述]」
- [x] T034 [US3] 在 `mobile-react/src/components/RecordForm.tsx` 接入 `mobile-react/src/utils/content-suggestions.ts` 与 `mobile-react/src/utils/record-pref.ts`：自加建议只存本机、不同步其他端；切流后同一浏览器须仍能读到旧数据；已离开账本的归属人从偏好中剔除
- [x] T035 [US3] 实现 `mobile-react/src/views/record-add/RecordAddView.tsx` 与 `mobile-react/src/views/record-create/RecordCreateView.tsx`：保存走 `mobile-react/src/queries/transactions.ts`；默认手工记账；记住 `lastBillId`；无账本时可去账本页；「完成」保存后分别回到该账本流水或刚才流水；「再记一笔」先保存，成功后清空金额、描述、照片，保留日期、分类、归属人并重新打开键盘，同时清空一句话输入
- [x] T036 [US3] 在 `mobile-react/src/views/record-add/RecordAddView.tsx` 与 `mobile-react/src/views/record-create/RecordCreateView.tsx` 接入一句话/截图预填：调用 `parse-one` / `parse-image`；只预填不入账；一条草稿切回手工并预填，多条先列表；提示「已预填，请确认后保存；归属沿用默认，请手改」；截图仅相册 1～9 张，不提供拍照；保存后不附带截图；失败可回手工；「再记一笔」预填下一条并提示剩余；可跳过；「完成」只保存当前条并丢弃剩余；关闭列表且未选则表单保持解析前内容
- [x] T037 [US3] 实现 `mobile-react/src/views/record-edit/RecordEditView.tsx`：改删走 `mobile-react/src/queries/transactions.ts`；从 `editingRecord` 回填，日期用原日期；本人可改删；账本创建者可以修改、删除记账人已经不在该账本的流水；仍在账本中的其他成员所记流水不得改、不得删，提示「只能编辑自己记的账单」；可改金额、分类、建议、描述、日期、归属人、照片；删除须确认且不可恢复
- [x] T038 [US3] 实现 `mobile-react/src/views/record-search/RecordSearchView.tsx`：查询走 `mobile-react/src/queries/transactions.ts`；条件含支出/收入、起止时间、内容、归属人、分类、金额比较；选某一成员时命中其参与的多人记录；结果按日分组；预算下钻须带该类型与当年日期
- [x] T039 [US3] 在 `mobile-react/src/views/bill-detail/BillDetailView.tsx` 支持本人流水删除（确认后不可恢复）与照片预览；账本创建者对记账人已离开该账本的流水同样可删；仍在账本中的他人流水不可删；预览不进入编辑

**检查点**: 能记一笔、改自己的账、搜索、预填；他人流水不可编辑，创建者仅可改删已离开成员的流水

---

## 阶段 6：用户故事 4 - 查看概览并管理当年预算与计划（优先级：P1）

**目标**: 账本内只读概览、当年预算增删改、计划增删改

**独立测试**: 同一账本打开概览、预算、计划，各完成一次查看或增改。见场景 C 第 1～3 步

### 用户故事 4 的实现

- [x] T063 [P] [US4] 新建 `mobile-react/src/queries/overview.ts`、`mobile-react/src/queries/budget.ts`、`mobile-react/src/queries/plan.ts`：queryFn 只调对应 `mobile-react/src/api/`；key 含账本 id；预算/计划 mutation 成功后按该账本 key 失效
- [x] T040 [P] [US4] 实现 `mobile-react/src/views/overview/OverviewView.tsx`：数据走 `mobile-react/src/queries/overview.ts`；默认当前自然月，可切换月/年；开始晚于结束提示「开始时间不能晚于结束时间」并恢复原日期；「按累计收入分」默认关闭，开关或同年改期立即刷新；跨年关闭并提示「跨年时按支出区间自身的收入分账」；离开或换账本后开关回到关闭；不提供规则编辑、近五年、归属构成
- [x] T041 [P] [US4] 实现 `mobile-react/src/views/budget/BudgetView.tsx` 与 `mobile-react/src/components/charts/BudgetPieChart.tsx`：数据走 `mobile-react/src/queries/budget.ts`；当年汇总、占比、进度；可新增/编辑/删除；金额必须为正数；已隐藏类型不出现；点卡片空白处打开搜索并筛该类型当年流水；删除预算不影响已有流水
- [x] T042 [P] [US4] 实现 `mobile-react/src/views/plan/PlanView.tsx`：数据走 `mobile-react/src/queries/plan.ts`；按高/中/低竖向分组；可新增、编辑、删除；删除后不可恢复；计划不得自动变成记账

**检查点**: 三页均可独立打开且口径与手册一致

---

## 阶段 7：用户故事 5 - 登记并查看家庭资产（优先级：P1）

**目标**: 资产总览、四笔钱、月历、趋势、养老、登记、盘点、成员、汇率、年度对账全部可用

**独立测试**: 在已有资产数据的账本走通各子页，离开资产后再进入时筛选回到默认。见场景 C 第 4 步

### 用户故事 5 的实现

- [x] T064 [P] [US5] 新建 `mobile-react/src/queries/asset.ts`：总览、登记、盘点、成员、汇率、四笔钱、月历、趋势、养老、年度对账的 query 与 mutation；queryFn 只调 `mobile-react/src/api/asset.ts`；key 含账本 id 与筛选成员；mutation 成功后按该账本 key 失效
- [x] T043 [P] [US5] 实现 `mobile-react/src/views/asset/OverviewView.tsx` 与 `mobile-react/src/views/asset/LedgerCard.tsx`：数据走 `mobile-react/src/queries/asset.ts`；全部/成员筛选在资产分页间保持；总资产、总负债、净资产口径与手册一致；「排除固定资产」只影响当前资产浏览，离开后再进入恢复关闭；年度对账只读
- [x] T044 [P] [US5] 实现 `mobile-react/src/views/asset/FormView.tsx`：数据走 `mobile-react/src/queries/asset.ts`；名称、成员、类型、四笔钱、币种、渠道、周转周期、金额；当前金额不能小于 0、可以填 0、但不能留空；币种保存后不能再改；仅当前金额变化才新增盘点
- [x] T045 [P] [US5] 实现 `mobile-react/src/views/asset/RecordsView.tsx`：盘点按日期从新到旧、每页 10 条；只剩一条盘点时不能删除；当前金额等于日期最新的那条
- [x] T046 [P] [US5] 实现 `mobile-react/src/views/asset/FourView.tsx`、`mobile-react/src/views/asset/MonthView.tsx`、`mobile-react/src/views/asset/MonthBarChart.tsx`、`mobile-react/src/views/asset/TrendView.tsx`、`mobile-react/src/views/asset/TrendLineChart.tsx`、`mobile-react/src/views/asset/RetireView.tsx`、`mobile-react/src/views/asset/RetireLineChart.tsx`：口径对齐手册第 10.5、10.7、10.8、10.10 节；没有盘点的月份不画成 0；图表继续用 echarts
- [x] T047 [US5] 实现 `mobile-react/src/views/asset/MembersView.tsx` 与汇率编辑：数据走 `mobile-react/src/queries/asset.ts`；可新增/改名/隐藏自定义成员；账本成员不能在此改名或隐藏；不提供已隐藏名单与恢复；汇率填 0 或留空不能保存
- [x] T048 [US5] 将 `mobile-h5/src/views/asset/asset.css` 迁到 `mobile-react/src/views/asset/asset.css`；确认无资产组成入口；路由离开 `/asset` 后 `asset-view` 回到默认

**检查点**: 资产各子页可走通；无资产组成、无恢复入口

---

## 阶段 8：用户故事 6 - 在「我的」维护资料、加入账本并退出（优先级：P1）

**目标**: 「我的」可看资料与累计收支、改资料/密码、邀请码加入、退出登录

**独立测试**: 登录后打开「我的」，完成一次资料保存、一次邀请码加入和一次退出。见场景 C 第 5 步

### 用户故事 6 的实现

- [x] T049 [US6] 实现 `mobile-react/src/views/mine/MineView.tsx`：展示头像（未上传时默认轮廓图标）、昵称、跨账本累计总收入/总支出；入口含修改个人信息、通过邀请码加入、退出登录
- [x] T050 [US6] 在 `mobile-react/src/views/mine/MineView.tsx` 的「修改个人信息」实现两个 Tab：个人资料（头像+昵称，「保存资料」）与修改密码（旧/新/确认，「保存密码」）；昵称 trim 后 1～20 位，中文/英文/数字/下划线；头像 jpeg/png/gif/webp，单张不超过 10MB；改密成功后清会话并须重新登录
- [x] T051 [US6] 实现 `mobile-react/src/views/join/JoinView.tsx`：粘贴 128 位邀请码；电脑端或小程序生成的码都可以；成功后回账本列表；失效、已加入或码不正确时提示与现网含义一致；未登录先要求登录
- [x] T052 [US6] 在 `mobile-react/src/views/mine/MineView.tsx` 实现退出登录：确认后调用 logout、`clearSession`、`queryClient.clear()`，回到登录页；再次使用须重新输入账号密码并完成滑块

**检查点**: 「我的」主路径可走通；改密与退出后不能继续访问业务页

---

## 阶段 9：用户故事 7 - 切流后仍从同一地址完成全部日常操作（优先级：P1）

**目标**: 全量对等后覆盖规范目录，生产 `/mobile/` 只保留一套手机网页，本机习惯可续上

**独立测试**: 同一测试账号在切流后的 `/mobile/` 走完手册第 12 章主路径。见场景 D

### 用户故事 7 的实现

- [x] T053 [US7] 在 `mobile-react` 执行 `pnpm build`，确认产物 `base` 为 `/mobile/`；US1～US6 与手册第 12 章主路径未全部通过前，**不得**覆盖 `mobile-h5/`，**不得**切生产流量
- [x] T054 [US7] 全量验收通过后，用 React 工程覆盖 `mobile-h5/`：`package.json` 名称保持 `bill-mobile-h5`；删除 Vue 源码；删除临时 `mobile-react/`；`script/install.js` 与 `script/dev.js` 重新指向 `mobile-h5`
- [x] T055 [US7] 更新 `readme.md`、`deploy/README.md`、`deploy/linux.md`、`deploy/windows.md`、`docs/用户手册.md` 中「Vue3 + Vant」表述，使其与宪章 3.11.0 一致；用户操作步骤除栈名外保持第 12 章习惯
- [x] T056 [US7] 切流后用同一浏览器打开 `/mobile/`：未过期 `userInfo`/`expiresAt` 可续登；`contentSuggestions`、`lastBillId`、`lastRecordPref` 仍可用；刷新账本列表、明细、记一笔、搜索、概览、预算、计划、资产总览均可重开
- [x] T057 [US7] 若切流后主路径失败：回滚到切流前的 `mobile-h5` 构建产物，用户仍使用完整旧入口

**检查点**: 生产 `/mobile/` 只有一套入口；SC-004、SC-005、SC-008 通过

---

## 阶段 10：打磨与横切

**目的**: 全量对照、非目标确认与文档收口

- [x] T058 按 [quickstart.md](./quickstart.md) 场景 A～E 做浏览器实机验收，对照冻结 Vue 快照；抽查不少于 20 条文案与失败提示
- [x] T059 [P] 在 `mobile-react/src/views/` 与路由 `mobile-react/src/router/index.tsx` 确认没有年度回顾、账本助手、类型配置、近五年、归属构成、资产组成、导出、微信分享卡片、微信绑定
- [x] T060 [P] 抽查 `frontend/`、`miniapp/`、`website/` 主路径，确认无入口或能力回退
- [x] T061 确认未改 `server/` 公开契约；`mobile-react/src/` 注释为简体中文；无密钥写入前端源码

**检查点**: SC-001～SC-008 全部满足后，本功能才可宣称完成

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: T001 宪章修订完成后，其余准备任务可开始
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞**全部用户故事
- **用户故事（阶段 3～9）**: 均依赖基础能力完成
  - US1 是开发期登录前提，建议先完成
  - US2～US6 在 US1 可登录后，人力足够时可并行，但须各自可独立测试
  - US7 依赖 US1～US6 全部通过
- **打磨（阶段 10）**: 依赖 US7 切流完成（或切流前的全量对照）

### 用户故事依赖

- **US1（P1）**: 基础能力完成后即可开始——不依赖其他故事
- **US2（P1）**: 依赖可登录会话（US1）；不依赖记账/资产页
- **US3（P1）**: 依赖 US1；明细入口依赖 US2 的账本上下文，但记一笔页可独立测保存
- **US4（P1）**: 依赖 US1 + US2 的账本内导航
- **US5（P1）**: 依赖 US1 + US2 的账本内导航
- **US6（P1）**: 依赖 US1；加入账本成功后与 US2 列表集成
- **US7（P1）**: 依赖 US1～US6 全部完成；未完成不得切流

### 每个用户故事内部

- 本规格不要求先写自动化测试
- 先 API/Query，再页面
- 先核心路径，再失败文案与边界
- 本故事检查点通过后再进入下一故事（单人串行时）

### 并行机会

- T005 与 T006 可并行
- T009～T014 的 API 平移可并行
- T016、T017、T020 可并行
- T027 与 T062 可并行
- T031 与 T032 可并行
- T063 完成后 T040、T041、T042 可并行
- T064 完成后 T043～T046 可并行
- T059 与 T060 可并行
- 基础能力完成后，US4 / US5 / US6 可由不同成员并行

---

## 并行示例：用户故事 4

```bash
# 三个账本内模块页面互不抢同一文件，可同时开工：
任务: "实现 mobile-react/src/views/overview/OverviewView.tsx"
任务: "实现 mobile-react/src/views/budget/BudgetView.tsx"
任务: "实现 mobile-react/src/views/plan/PlanView.tsx"
```

## 并行示例：基础能力 API

```bash
任务: "平移 mobile-react/src/api/common.ts"
任务: "平移 mobile-react/src/api/bill.ts"
任务: "平移 mobile-react/src/api/transaction.ts"
任务: "平移 mobile-react/src/api/asset.ts"
```

---

## 实施策略

### 先做开发期 MVP（仅用户故事 1）

1. 完成阶段 1：准备（含宪章 3.11.0）
2. 完成阶段 2：基础能力
3. 完成阶段 3：用户故事 1
4. **停下来验收**：quickstart 场景 A
5. **不得**因此切生产流量

### 增量交付（开发期对照，生产仍走旧入口）

1. 准备 + 基础能力 → 基础就绪
2. US1 → 登录可对照
3. US2 → 账本可对照
4. US3 → 记账可对照
5. US4 → 概览/预算/计划可对照
6. US5 → 资产可对照
7. US6 → 我的可对照
8. US1～US6 全部通过后才做 US7 切流
9. 每个故事增量可演示，且不破坏既有故事；生产 `/mobile/` 在切流前保持 Vue 完整能力

### 多人并行策略

1. 共同完成准备 + 基础能力 + US1
2. 其后可分工：账本与记账、账本内模块、资产、我的
3. 全部汇合后再做切流与横切验收

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- [Story] 标签将任务映射到具体用户故事
- 生产完成定义是第 12 章全量对等，不是 US1 单独上线
- 每完成一个任务或逻辑组即可提交；用户未要求时不主动 commit
- 可在任一检查点停下独立验收故事
- 避免改后端契约、恢复旧 `mobile/`、把 `mobile-react` 写成长期目录
- 分析整改（2026-12-21）：宪章已升至 3.11.0（T001 完成）；补创建者改删已离开成员流水、移除非创建者、US2～US5 Query hooks、紧急修复同步、LedgerCard 完整路径；规格 FR-007a 含 `lastRecordPref`
- 实现进度（2026-12-21）：T001～T064 已完成。React 已覆盖 `mobile-h5/`（包名 `bill-mobile-h5`），临时 `mobile-react/` 已删除，`script/dev.js` 改回 `mobile-h5`。本机键名未改，同一浏览器 `/mobile/` 可续登。切流失败时按 `deploy/README.md` 回滚切流前静态资源。

---

## Phase 11: Convergence

- [x] T065 删除仓库根残留的空目录 `mobile-react/`，切流后不得保留开发期临时工程 per Constitution II / FR-001 / plan: 删除临时工程 (partial)
