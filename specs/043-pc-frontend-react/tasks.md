# 任务列表：电脑网页全量行为对等替换

**输入**: `/specs/043-pc-frontend-react/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)、[spec.md](./spec.md)、[research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)  
**测试**: 规格无强制自动化门禁；验收按 [quickstart.md](./quickstart.md) 在浏览器对照手册第 4–10、17 章（本列表不写单测任务）

**组织方式**: 按用户故事分组。开发期可按故事对照验收；**生产切流必须等 US1～US10 全部通过**。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1～US10）
- 描述中含确切文件路径

## 路径约定

- 开发期实现：`frontend-react/`
- 冻结对照：`frontend/`（除紧急线上修复外不改 Vue 源码）
- 切流后规范目录：`frontend/`
- 不改：`server/`、`mobile-h5/`、`miniapp/`、`website/`、旧 `mobile/`

---

## 阶段 1：准备（共享基础设施）

**目的**: 宪章门禁、依赖、Ant Design 与工程骨架就绪

- [x] T001 修订 `.specify/memory/constitution.md`：版本升至 `3.13.0`（MINOR）；原则 II 表格中电脑网页为「React + Ant Design」；技术栈落点仍写 `frontend/src/`；文件路由 + 领域 api；临时对照规则与 H5 对称；**不得**把 `frontend-react/` 写入长期端表。未完成本任务不得开始后续实现（2026-12-22 已完成）
- [X] T002 在 `frontend-react/package.json` 安装并锁定：`@tanstack/react-query`、`ky`、`echarts`、`dayjs`、`jsrsasign`、`ai`、`@ai-sdk/react`、`antd`、`@ant-design/icons` 及对应类型；**不得**加入 `axios` / `ofetch` / `element-plus` / `shadcn` / `@tanstack/react-start`；包管理用 pnpm
- [X] T003 改写 `frontend-react/vite.config.ts`：生产 `base: '/pc/'`、开发 `base: '/'`（对齐现网 `frontend/vite.config.ts`），`server.port` 4000，`server.host` `0.0.0.0`，代理 `/api` 到 `http://127.0.0.1:8000`；去掉脚手架默认 3000 端口与 TanStack Start 假设
- [X] T004 在 `frontend-react/src/` 建立目录：`api/`、`queries/`、`session/`、`utils/`、`components/`、`components/charts/`、`components/asset/`、`components/assistant/`、`components/admin/`、`routes/`；删除脚手架演示页对后续路由的占用（`frontend-react/src/routes/index.tsx` 欢迎页、README 中 Start 示例不得作为入口）
- [X] T005 安装 `antd` + `@ant-design/icons`，在 `frontend-react/src/main.tsx` 挂 `ConfigProvider`（zhCN + 账本绿主题）；弹窗用 Modal（标题区不随内容滚动），提示用 `src/utils/toast.ts` 封装 `message`。**不得**使用 shadcn/ui
- [X] T006 [P] 从 `frontend/src/assets/iconfont/` 拷贝到 `frontend-react/src/assets/iconfont/`；分类图标语义不变
- [X] T007 [P] 在 `frontend-react/src/styles.css` 写入现网 `--ledger-paper: #f6f5f2`、`--ledger-surface: #fffcf8`、`--ledger-accent: #1f6f5b`、`--ledger-accent-soft: #e7f3ef`、`--ledger-income: #1f7a4d`、`--ledger-expense: #c2413a`，并映射到 Ant Design `ConfigProvider` 主题；不追求像素级复刻 Element Plus
- [X] T008 修改 `script/dev.js`：开发期 pc 任务改为 `cwd: frontend-react`，端口仍 4000；**不得**改生产 Nginx 或把临时工程部署到 `/pc/`

**检查点**: `frontend-react` 能 `pnpm install`；宪章已是 3.13.0；Vite 生产 base 为 `/pc/`、开发端口 4000

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: HTTP、会话、文件路由、Query 与无框架工具就绪

**⚠️ 关键**: 本阶段完成前，不得开始用户故事实现

- [X] T009 实现 `frontend-react/src/api/http.ts`：`ky.create({ prefixUrl: '/api/v1', timeout: 30000 })`；`beforeRequest` 注入 `Authorization: bearer <token>`，排除 `/login_config`、`/captcha`、`/login`、`/register`；`expiresAt` 已过则先单飞刷新再发业务请求；业务 `retCode===401` 与 HTTP 401 共用同一把刷新锁，成功则重放，失败则清会话并跳登录（带安全 `redirect`）；`request<T>({ silent })` 非 silent 时网络错误提示「网络异常，请检查您的网络情况」或服务端 `message`；关闭 ky 默认 retry；`FormData` 不手动设 Content-Type；刷新 token 用无 401 hook 的独立 ky 实例调用 `PUT /common/refreshToken`；支持 `blob` 响应
- [X] T010 [P] 平移 `frontend-react/src/api/common.ts`：路径与字段对齐 `frontend/src/components/login/api.ts` 与 `frontend/src/components/layout/api.ts`（captcha、login_config、login、register、refreshToken、logout、profile、password、avatar、join）
- [X] T011 [P] 平移 `frontend-react/src/api/bill.ts`：对齐 `frontend/src/views/bill/api.ts` 的 list、create、edit、delete、invite、detail、quit
- [X] T012 [P] 平移 `frontend-react/src/api/billtype.ts`：对齐 `frontend/src/views/billtype/api.ts`（costType/incomeType 增改删显隐、overviewRule 及 yearlyList/saveYearly/deleteYearly）
- [X] T013 [P] 平移 `frontend-react/src/api/transaction.ts`：对齐 `frontend/src/views/record/api.ts`（list、增改删、batch、image、export blob、parse-batch、parse-image 超时 5 分钟、最多 9 张 `file`）
- [X] T014 [P] 平移 `frontend-react/src/api/overview.ts`、`frontend-react/src/api/annual.ts`：对齐 `frontend/src/views/overview/api.ts` 与 `frontend/src/views/annual-report/api.ts`（balance 含 `costTypeByBelong`、fiveYearCost、settlement、records、annual-report、annual-narrative）
- [X] T015 [P] 平移 `frontend-react/src/api/budget.ts`、`frontend-react/src/api/plan.ts`、`frontend-react/src/api/asset.ts`：URL/字段与现网一致；资产必须含 `GET /asset/sankey`
- [X] T016 [P] 平移 `frontend-react/src/api/assistant.ts` 与 `frontend-react/src/api/admin.ts`：对齐 `frontend/src/components/assistant/api.ts` 与 `frontend/src/views/admin/api.ts`（含 chat stream、abort、sessions、preferences、admin 各列表与 catalog-defaults、ai-audits/export blob）
- [X] T017 实现 `frontend-react/src/session/index.ts`：读写 sessionStorage 键 `userInfo`、`expiresAt`（毫秒时间戳）、`billId`、`tabValue`；须含 `accessToken` 才视为已登录；提供 `setSession` / `patchTokens` / `patchUserInfo` / `clearSession` / `setBillContext`；退出时 `sessionStorage.clear()` 对齐现网 `logoutUser`
- [X] T018 在 `frontend-react/src/main.tsx` 挂载 `QueryClientProvider`：默认 `retry: 0`、`refetchOnWindowFocus: false`；挂载 Toaster；引入 `frontend-react/src/styles.css` 与 iconfont；**不得**启用 TanStack Start SSR
- [X] T019 实现文件路由骨架，路径与 [contracts/ui-pc.md](./contracts/ui-pc.md) 一一对应：`frontend-react/src/routes/__root.tsx`、`frontend-react/src/routes/login.tsx`、`frontend-react/src/routes/layout.tsx`、`frontend-react/src/routes/layout/bill.tsx`、`frontend-react/src/routes/layout/bill/$billId/record.tsx`、`frontend-react/src/routes/layout/bill/$billId/overview.tsx`、`frontend-react/src/routes/layout/bill/$billId/annual-report.tsx`、`frontend-react/src/routes/layout/bill/$billId/budget.tsx`、`frontend-react/src/routes/layout/bill/$billId/plan.tsx`、`frontend-react/src/routes/layout/bill/$billId/asset.tsx`、`frontend-react/src/routes/layout/admin.tsx`、`frontend-react/src/routes/$.tsx`；未登录跳 `/login?redirect=`；已登录访问 `/login` 时合法 `redirect`（以 `/` 开头且不以 `//` 开头、不含 `://`）否则 `/layout/bill`；`layout/admin` 在 `userInfo.isAdmin !== true` 时提示「非管理员没有权限」并回 `/layout/bill`；未知路径 404「页面不存在」可回账本墙
- [X] T020 在 `frontend-react/src/routes/__root.tsx`（或 `frontend-react/src/main.tsx`）实现 hash 书签回退：若 `location.hash` 为 `#/...`，`history.replaceState` 到无 `#` 路径
- [X] T021 [P] 平移无框架工具到 `frontend-react/src/utils/rsa.ts`（RSAOAEP256 + hextob64，对照 `frontend/src/components/login/hooks/use-login.ts`）、`frontend-react/src/utils/date.ts`（对照 `frontend/src/utils/dateUtil.ts`）、`frontend-react/src/utils/category-icon.ts`
- [X] T022 实现 `frontend-react/src/components/AppHeader.tsx`：左上角「记亿由薪」回 `/layout/bill`；进入账本后顶栏「记账 | 概览 | 年度回顾 | 预算 | 计划 | 资产」；管理员另有「后台」；切换页签时同步 URL 与 `tabValue`；账本 ID 以 URL 为准并写入 `billId`
- [X] T023 确认冻结：除紧急线上修复外不改 `frontend/` Vue 源码；若对照期间发生紧急线上修复，必须同步进 `frontend-react/`，对等验收以修复后的现网行为为准；本阶段不改 `server/`、`mobile-h5/`、`miniapp/`、`website/`

**检查点**: 未登录打开 `/layout/bill` 会到登录页；ky 能带 token 请求 `/api/v1`；本机四键名与现网一致；hash 书签会去掉 `#`

---

## 阶段 3：用户故事 1 - 注册、登录、资料并保持会话（优先级：P1）🎯 开发期 MVP

**目标**: 用户可在电脑网页注册、滑块登录，同一标签页会话有效期内免密进入；头像弹出层可改资料、加入账本、退出

**独立测试**: 新账号注册后再登录；正确账号进入账本墙；错误密码留在登录流程；凭证失效后打开业务页被送回登录；改一次昵称并退出再登录。见 [quickstart.md](./quickstart.md) 场景 A

### 用户故事 1 的实现

- [X] T024 [P] [US1] 实现 `frontend-react/src/components/SliderCaptcha.tsx`：对照 `frontend/src/components/login/SliderCaptcha.vue`；表单默认不展示；提交后弹窗；对准才继续；失败刷新题目；关闭等于取消；题目约 2 分钟且一次性
- [X] T025 [US1] 实现 `frontend-react/src/routes/login.tsx`：对照 `frontend/src/components/login/Login.vue`；用户名只能包含英文字母和数字；密码至少 8 位且必须同时包含小写字母、大写字母和数字；确认密码须与密码一致；提交前 `GET /common/login_config` 后用 `frontend-react/src/utils/rsa.ts` 加密密码；登录/注册直接调 ky，不走 Query
- [X] T026 [US1] 在 `frontend-react/src/routes/login.tsx` 展示失败、暂停与过频文案：错误密码或未知账号停留登录页；连续 5 次失败后约 15 分钟内即使密码正确也拒绝，提示含大约等待时间；来源过频提示「操作过于频繁」或现网同等 `message`；注册成功提示「注册成功，请登录」后回到登录，不自动进入账本墙
- [X] T027 [US1] 在 `frontend-react/src/routes/login.tsx` 与 `frontend-react/src/session/index.ts`：登录成功写入 `userInfo` / `expiresAt` 后按 redirect 或 `/layout/bill` 跳转；刷新同一标签页后未过期会话仍视为已登录
- [X] T028 [US1] 在 `frontend-react/src/components/AppHeader.tsx` 实现头像弹出层：头像（未上传时默认用户图标）、昵称、跨账本累计总支出/总收入、「修改个人信息」「加入账本」「退出登录」
- [X] T029 [US1] 实现 `frontend-react/src/components/ProfileDialog.tsx`：两个标签互不影响；昵称 trim 后 1～20 位，中文/英文/数字/下划线；头像 jpeg/png/gif/webp，单张不超过 10MB；改密须填正确旧密码，新密码规则与注册相同；改密成功后清会话并须重新登录
- [X] T030 [US1] 实现 `frontend-react/src/components/JoinBillDialog.tsx`：粘贴 128 位分享码；电脑/手机网页/小程序生成的码都可以；成功后账本墙出现新账本；失效、已加入或码不正确时提示与现网含义一致
- [X] T031 [US1] 在 `frontend-react/src/components/AppHeader.tsx` 实现退出：清会话、`queryClient.clear()`，回到 `/login` 并尽量带上退出前所在页的安全 `redirect`

**检查点**: 场景 A 可在 `frontend-react` 开发地址走通；此时仍不得切生产流量

---

## 阶段 4：用户故事 2 - 管理账本、类型、概览规则与邀请（优先级：P1）

**目标**: 登录后可列出、新建、进入、改名、删除或退出账本；创建者可维护成员、类型、概览规则并生成分享码

**独立测试**: 登录后新建一本账、进入记账页、作为创建者打开账本信息改名并生成分享码。见 quickstart 场景 B

### 用户故事 2 的实现

- [X] T032 [P] [US2] 新建 `frontend-react/src/queries/bills.ts`：账本列表/详情 query，queryFn 只调 `frontend-react/src/api/bill.ts`；key 含账本 id；改名/删除/退出/移除成员 mutation 成功后按账本 key 失效
- [X] T033 [P] [US2] 新建 `frontend-react/src/queries/billtype.ts`：类型与概览规则 query/mutation，queryFn 只调 `frontend-react/src/api/billtype.ts`；系统预置类型（支出编号小于 `1020`、收入编号小于 `2008`）不能删除
- [X] T034 [US2] 实现 `frontend-react/src/routes/layout/bill.tsx`：数据走 `frontend-react/src/queries/bills.ts`；只列出有权限账本；虚线「+」新建，名称 3～10 位中英文数字下划线、同一账号不重名；点卡片进入 `/layout/bill/$billId/record` 并写入 `billId`/`tabValue=record`；创建者悬停层含分享、账本信息、删除，删除确认含「删除后账本相关数据将无法恢复」；非创建者仅退出；加入者看不到账本信息入口
- [X] T035 [US2] 实现 `frontend-react/src/components/BillInfoDialog.tsx`：创建者可改名（没变时直接成功，不能与自己其他账本重名）；「成员」页签可移除非创建者，不能移除自己、不能移除创建者
- [X] T036 [US2] 在 `frontend-react/src/components/BillInfoDialog.tsx` 实现支出/收入类型页签：显示/隐藏、编辑名称、添加；隐藏后记账和下拉框不再出现该类型；删除后历史交易仍保留原类型名称
- [X] T037 [US2] 在 `frontend-react/src/components/BillInfoDialog.tsx` 实现概览规则页签：添加/启用/停用/编辑/删除；「数量 × 单价扣减」可配置历年数量与归属；「指定支出类型扣减」可选要从收入中剔除的类型；删除规则不改已有交易
- [X] T038 [US2] 实现分享弹窗（可放在 `frontend-react/src/routes/layout/bill.tsx`）：仅创建者；提示「分享码已生成，时长为 30 分钟」；码为 128 位英数字，可复制

**检查点**: 能从账本墙进入记账路径；创建者可改类型与规则、生成分享码；非创建者只能退出

---

## 阶段 5：用户故事 3 - 记账、查询、导出、照片与智能入账（优先级：P1）

**目标**: 完成时间线浏览、查询、导出、单条增改删、照片，以及批量/截图解析后核对写入

**独立测试**: 保存一笔支出并在时间线看到；再分别验证编辑自己的账、按条件查询并导出、批量解析核对后保存。见场景 C

### 用户故事 3 的实现

- [X] T039 [P] [US3] 新建 `frontend-react/src/queries/transactions.ts`：流水列表/查询、增改删、批量保存、导出、照片上传的 query 与 mutation；queryFn 只调 `frontend-react/src/api/transaction.ts`；key 含账本 id；mutation 成功后按该账本 key 失效
- [X] T040 [US3] 实现 `frontend-react/src/routes/layout/bill/$billId/record.tsx`：对照 `frontend/src/views/record/Record.vue`；左侧按日分组时间线，显示星期与当天各类型小计；每条为分类圆标 + 主行「分类 · 归属人」；报销状态不是「无需报销」的记录为灰色背景；向下滚动加载更多，全部加载完后显示「没有更多了」
- [X] T041 [US3] 在 `frontend-react/src/routes/layout/bill/$billId/record.tsx` 实现右侧查询：支出/收入切换会带动列表和条件；条件含开始/结束日期（开始日不能晚于结束日，用日期禁选对齐现网 `disabled-date`，不弹手机端「开始时间不能晚于结束时间」）、记账人、归属人（可查「全部」）、类型（已隐藏不出现）、内容、金额比较；点「查询」刷新时间线
- [X] T042 [US3] 在 `frontend-react/src/routes/layout/bill/$billId/record.tsx` 实现「导出」：按当前查询条件下载「记账信息」加时间戳的表格文件（blob）
- [X] T043 [US3] 实现 `frontend-react/src/components/RecordForm.tsx`：金额必须为正数；支出可多名成员或「全部」，二者互斥；收入只能一名成员；从支出切到收入时若为「全部」或多人，改为自己并提示；支出可选报销进度；照片最多 9 张、单张不超过 10MB；点「取消」不留下照片
- [X] T044 [US3] 在 `frontend-react/src/routes/layout/bill/$billId/record.tsx` 实现编辑/删除权限：只有自己录入的记录显示「编辑」「删除」（电脑端不弹「只能编辑自己记的账单」，以隐藏入口为准）；别人还在账本里时不能改他记的账；记账人已经离开时，创建者可以改或删除；删除须确认且不可恢复，删除整笔后同一账本成员也不能再打开这些照片
- [X] T045 [US3] 在 `frontend-react/src/components/RecordPhotos.tsx` 实现「查看照片」：同一账本成员可以查看，只有记账人可以增删；由 `frontend-react/src/routes/layout/bill/$billId/record.tsx` 挂载
- [X] T046 [US3] 实现 `frontend-react/src/components/RecordBatchParse.tsx`：须已进入账本，否则提示「请选择账本」且不占当日次数；每行一条；结果表可改字段、删除行须二次确认；未保存前流水不增加；批量保存报销进度默认为「无需报销」且不附照片
- [X] T047 [US3] 实现 `frontend-react/src/components/RecordImageParse.tsx`：本地选 1～9 张 jpeg/png/webp；保存的明细不附带截图；失败或未配置可改回逐条新增
- [X] T048 [US3] 在 `frontend-react/src/routes/layout/bill/$billId/record.tsx` 支持预算下钻：地址带 `?costTypeId=`，日期范围为当年

**检查点**: 能记一笔、改自己的账、导出、解析；他人流水不可编辑，创建者仅可改删已离开成员的流水

---

## 阶段 6：用户故事 4 - 查看收支概览、近五年趋势与归属构成（优先级：P1）

**目标**: 概览左侧汇总与结算、右上近五年、中间归属构成、右下饼图与现网口径一致

**独立测试**: 改一次日期并查询，打开「按累计收入分」，点开归属构成某一层与饼图某一扇区。见场景 D 第 1 步

### 用户故事 4 的实现

- [X] T049 [P] [US4] 新建 `frontend-react/src/queries/overview.ts`：queryFn 只调 `frontend-react/src/api/overview.ts`；key 含账本 id 与查询区间
- [X] T050 [US4] 实现 `frontend-react/src/routes/layout/bill/$billId/overview.tsx`：默认当年 1 月 1 日至今；改完日期必须再点「查询」；总支出、总投资、总消费、总收入与结算建议按第 7.1 节展示
- [X] T051 [US4] 在 `frontend-react/src/routes/layout/bill/$billId/overview.tsx` 实现「按累计收入分」：默认关闭；同一自然年打开后按现网规则刷新；跨年时开关不可用并保持关闭，提示「跨年时按支出区间自身的收入分账」；换账本或重新进入后开关回到关闭，不写入账本或规则
- [X] T052 [P] [US4] 实现 `frontend-react/src/components/charts/FiveYearChart.tsx`：用 echarts；图表仅展示各类支出；不受左侧日期影响；表格含年份、分类、总消费、总支出、总收入、各成员收入与分账后支出
- [X] T053 [US4] 实现 `frontend-react/src/components/charts/BelongStackChart.tsx`（对照 `frontend/src/views/overview/hooks/use-belong-stack.ts`）：跟左栏起止日期走；点击某一层弹出该类型且归属正好是这一层的明细；该区间暂无支出时图仍留在原位并写「该区间暂无支出」
- [X] T054 [P] [US4] 实现 `frontend-react/src/components/charts/TypePieChart.tsx`：1 名成员只显示「全部」；2 名及以上显示「全部」以及每一名当前成员的分摊图；点击扇区弹出该类型消费明细

**检查点**: 四块区域均可对照现网打开；近五年不受区间日期影响

---

## 阶段 7：用户故事 5 - 查看年度回顾并生成文字（优先级：P1）

**目标**: 按自然年看总量、同比、分类、成员负担、各月和规则洞察，可生成年度文字

**独立测试**: 打开今年与一个更早年份，确认不能选明年；点一次「生成年度回顾」。见场景 D 第 2 步

### 用户故事 5 的实现

- [X] T055 [P] [US5] 新建 `frontend-react/src/queries/annual.ts`：queryFn 只调 `frontend-react/src/api/annual.ts`；生成文字 mutation 成功占用 1 次每日智能解析次数
- [X] T056 [US5] 实现 `frontend-react/src/routes/layout/bill/$billId/annual-report.tsx`：对照 `frontend/src/views/annual-report/AnnualReport.vue`；默认今年（按本机时区判断）；可改选今年及更早年份，最早 1900，不能选明年及以后；没有记账的年份各项为 0 且新增洞察都不出现
- [X] T057 [US5] 在 `frontend-react/src/routes/layout/bill/$billId/annual-report.tsx` 实现总量、同比、分类、成员负担、1～12 月柱状图和规则洞察；升降颜色语义与第 7.5 节一致；不使用「按累计收入分」，也不能临时改数量
- [X] T058 [US5] 在 `frontend-react/src/routes/layout/bill/$billId/annual-report.tsx` 实现「生成年度回顾」：成功出现 3 到 5 段中文；失败不影响数字和洞察；文字不是权威数字，也不会改账目、预算和概览规则

**检查点**: 年度回顾可独立打开；手机网页不得因本切片新增该入口

---

## 阶段 8：用户故事 6 - 用账本助手只读问数（优先级：P1）

**目标**: 账本内右下角「问」可流式问数、停止、多会话、历史与偏好

**独立测试**: 进入账本点开助手完成一次问数；再验证停止、新开对话、删除历史、改偏好；确认账本墙没有该按钮。见场景 D 第 3 步

### 用户故事 6 的实现

- [X] T059 [P] [US6] 实现 `frontend-react/src/components/assistant/use-assistant-chat.ts`：用 `@ai-sdk/react`（或现网 `ai` 包的 React 传输）对接 `POST /api/v1/ai/chat`；只读；失败不得留下半截「成功」气泡
- [X] T060 [US6] 实现 `frontend-react/src/components/assistant/AssistantFab.tsx`：仅当路由含账本 ID 时显示；账本墙、登录页、运营后台没有
- [X] T061 [US6] 实现 `frontend-react/src/components/assistant/AssistantThread.tsx`：发送后先「正在查询…」再逐步打出 Markdown；进行中「发送」变为「停止」；停止后保留已打出内容并在末尾标注「已停止生成」
- [X] T062 [US6] 实现 `frontend-react/src/components/assistant/AssistantHistory.tsx`：今天/昨天/7 天内/30 天内；发出第一条提问前空白对话不出现在左侧；删除须二次确认；删除正在回答的对话会立刻停止
- [X] T063 [US6] 实现 `frontend-react/src/components/assistant/AssistantPrefs.tsx`：回答风格简洁/详细、金额侧重点总消费/总支出、备注最多 100 字；偏好按账本隔离
- [X] T064 [US6] 在 `frontend-react/src/components/assistant/use-assistant-chat.ts` 支持多会话同时问与来回切换不打断：一个对话还在回答时可开新对话；切到别的对话或账本再回来继续往下长

**检查点**: 助手仅账本内可用；停止/多会话/偏好与第 7.6 节一致

---

## 阶段 9：用户故事 7 - 管理预算与计划（优先级：P1）

**目标**: 按自然年管理预算，按高/中/低三列管理计划

**独立测试**: 完成一次预算增改删并从卡片下钻到记账页；完成一次计划增改删。见场景 E 第 1～2 步

### 用户故事 7 的实现

- [X] T065 [P] [US7] 新建 `frontend-react/src/queries/budget.ts` 与 `frontend-react/src/queries/plan.ts`：queryFn 只调对应 `api/`；key 含账本 id；mutation 成功后按该账本 key 失效
- [X] T066 [P] [US7] 实现 `frontend-react/src/routes/layout/bill/$billId/budget.tsx`：对照 `frontend/src/views/budget/Budget.vue`；当年汇总、占比饼图、进度卡片颜色倾向与第 8.1 节一致；金额必须为正数；已隐藏类型不出现；编辑时类型不可改；删除不影响已有交易；点卡片空白处进入记账并带 `costTypeId` 与当年日期
- [X] T067 [P] [US7] 实现 `frontend-react/src/routes/layout/bill/$billId/plan.tsx`：对照 `frontend/src/views/plan/Plan.vue`；高（红）/中（橙）/低（绿）三列横排；可新增、编辑、删除；删除后不可恢复；计划不得自动变成记账

**检查点**: 预算与计划可独立打开；下钻记账筛选仍在地址里

---

## 阶段 10：用户故事 8 - 登记并查看家庭资产（含资产组成）（优先级：P1）

**目标**: 总览、四笔钱、月历、趋势、养老、资产组成、登记、盘点、成员、汇率、年度对账全部可用

**独立测试**: 走通各子页，确认刷新后「排除固定资产」回到关闭。见场景 E 第 3 步

### 用户故事 8 的实现

- [X] T068 [P] [US8] 新建 `frontend-react/src/queries/asset.ts`：总览、桑基、登记、盘点、成员、汇率、四笔钱、月历、趋势、养老、年度对账的 query 与 mutation；queryFn 只调 `frontend-react/src/api/asset.ts`；key 含账本 id 与筛选成员
- [X] T069 [US8] 实现 `frontend-react/src/routes/layout/bill/$billId/asset.tsx`：对照 `frontend/src/views/asset/Asset.vue` 页内子页，不另拆公开路径；挂载总览/四笔钱/组成/月历/趋势/养老；「全部」/成员筛选在分页间保持；被筛选成员已退出则回「全部」
- [X] T070 [P] [US8] 实现 `frontend-react/src/components/asset/AssetOverview.tsx`：总资产、总负债、净资产口径与第 10.2 节一致；「排除固定资产」只影响总资产和净资产，总负债不变；刷新浏览器后开关恢复关闭
- [X] T071 [P] [US8] 实现 `frontend-react/src/components/asset/AssetFormDialog.tsx` 与 `frontend-react/src/components/asset/AssetRecordDialog.tsx`：当前金额不能小于 0、可以填 0、但不能留空；币种保存后不能再改；仅当前金额变化才新增盘点；只剩一条盘点时不能删除
- [X] T072 [P] [US8] 实现 `frontend-react/src/components/asset/AssetFour.tsx`、`frontend-react/src/components/asset/AssetMonth.tsx`、`frontend-react/src/components/asset/AssetTrend.tsx`、`frontend-react/src/components/asset/AssetRetire.tsx`、`frontend-react/src/components/asset/AssetSankey.tsx`（对照 `frontend/src/views/asset/hooks/use-sankey.ts`）：图表继续用 echarts；没有盘点的月份不画成 0；自定义趋势开始日期不能晚于结束日期（对齐现网「开始日期不能晚于结束日期」）；资产组成只在电脑网页提供
- [X] T073 [US8] 实现 `frontend-react/src/components/asset/AssetMemberDialog.tsx`，并在 `frontend-react/src/components/asset/AssetOverview.tsx` 补汇率对话框与年度收支对账（依赖 T070）：可新增/改名/隐藏自定义成员；账本成员不能在此改名或隐藏；电脑网页提供已隐藏名单与恢复；汇率填 0 或留空不能保存；对账只读记账，不改记账也不改概览分摊
- [X] T074 [US8] 在 `frontend-react/src/routes/layout/bill/$billId/asset.tsx` 确认资产金额不会自动变成记账，也不参与概览分账

**检查点**: 资产各子页（含组成）可走通；刷新后排除固定资产关闭

---

## 阶段 11：用户故事 9 - 指定管理员使用运营后台（优先级：P1）

**目标**: 管理员可进入后台各页；普通账号看不到入口，手动打开也被拒绝

**独立测试**: 管理员打开总览等各一页；普通账号无菜单且打开 `/layout/admin` 被拒绝。见场景 F

### 用户故事 9 的实现

- [X] T075 [P] [US9] 新建 `frontend-react/src/queries/admin.ts`：queryFn 只调 `frontend-react/src/api/admin.ts`；非管理员错误展示「非管理员没有权限」类说明
- [X] T076 [US9] 实现 `frontend-react/src/routes/layout/admin.tsx`：对照 `frontend/src/views/admin/Admin.vue` 侧栏信息架构；仅 `isAdmin === true` 可见顶栏「后台」
- [X] T077 [P] [US9] 实现 `frontend-react/src/components/admin/OverviewPanel.tsx`：未删除用户/账本/绑定/流水笔数；近 7 或 30 日趋势；今日登录失败、今日暂停、在跑 AI 流；无收支金额；点失败/暂停跳到已筛选的安全事件
- [X] T078 [P] [US9] 实现安全事件、用户、账本、AI 审计、管理操作面板（`frontend-react/src/components/admin/`）：不下钻流水正文；不含密钥与 prompt；不展示用户累计收支或账本金额；审计导出 CSV 最多行数与截断提示与现网相同
- [X] T079 [US9] 实现 `frontend-react/src/components/admin/CatalogDefaultsPanel.tsx`：改名、软删只影响之后新建账本
- [X] T080 [US9] 确认后台不提供封禁用户、删除账本、后台移除成员、解绑微信、改 AI 日额度；普通账号手动打开 `/layout/admin` 看不到业务数据并回账本墙

**检查点**: SC-009 可通过；普通账号无法看见后台数据

---

## 阶段 12：用户故事 10 - 切流后仍从同一地址完成全部电脑端操作（优先级：P1）

**目标**: 全量对等后覆盖规范目录，生产 `/pc/` 只保留一套电脑网页，同一标签页会话可续上

**独立测试**: 同一测试账号在切流后的 `/pc/` 走完手册第 4–10、17 章主路径。见场景 G

### 用户故事 10 的实现

- [X] T081 [US10] 在 `frontend-react` 执行 `pnpm build`，确认产物 `base` 为 `/pc/`；US1～US9 与手册第 4–10、17 章主路径未全部通过前，**不得**覆盖 `frontend/`，**不得**切生产流量
- [X] T082 [US10] 全量验收通过后，用 React 工程覆盖 `frontend/`：保持现网电脑网页工程包名；删除 Vue 源码；删除临时 `frontend-react/`；`script/install.js` 与 `script/dev.js` 重新指向 `frontend`
- [X] T083 [US10] 更新 `readme.md`、`deploy/README.md`、`deploy/linux.md`、`deploy/windows.md` 中电脑网页栈表述，使其与宪章 3.13.0 一致；用户操作步骤除栈名外保持手册第 4–10、17 章习惯
- [X] T084 [US10] 切流后用同一标签页打开 `/pc/`：未过期 `userInfo`/`expiresAt` 可续登；`billId`/`tabValue` 仍可用；刷新账本墙、记账、概览、年度回顾、预算、计划、资产、后台均可重开
- [X] T085 [US10] 若切流后主路径失败：回滚到切流前的 `frontend` 构建产物，用户仍使用完整旧入口

**检查点**: 生产 `/pc/` 只有一套入口；SC-004、SC-005、SC-008 通过

---

## 阶段 13：打磨与横切

**目的**: 全量对照、非目标确认与文档收口

- [X] T086 按 [quickstart.md](./quickstart.md) 场景 A～G 做浏览器实机验收，对照冻结 Vue 快照。须同时满足：① SC-001 的 12 类主路径；② SC-002 由熟悉产品的验收人员在 45 分钟内走完且不必改用手机网页或小程序；③ SC-003 抽查不少于 25 条**电脑网页**现网文案（含登录失败、非管理员没有权限、请选择账本、已停止生成、删除后账本相关数据将无法恢复；记账查询用开始日不能晚于结束日的禁选，不以手机端「开始时间不能晚于结束时间」为准）；④ SC-006 用同一账本对照切流前后：流水合计、预算金额与进度、计划条数、概览总支出/总收入、年度回顾总量、资产净资产，因换皮导致的数据差异为 0
- [X] T087 [P] 抽查 `mobile-h5/`、`miniapp/`、`website/` 主路径，确认无入口或能力回退，且未把年度回顾、助手、运营后台做到其他端
- [X] T088 确认未改 `server/` 公开契约；`frontend-react/src/` 注释为简体中文；无密钥写入前端源码；生产仍为静态 `/pc/`，无独立 SSR 进程

**检查点**: SC-001～SC-009 全部满足后，本功能才可宣称完成

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: T001 宪章修订完成后，其余准备任务可开始
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞**全部用户故事
- **用户故事（阶段 3～12）**: 均依赖基础能力完成
  - US1 是开发期登录前提，建议先完成
  - US2～US9 在 US1 可登录后，人力足够时可并行，但须各自可独立测试
  - US10 依赖 US1～US9 全部通过
- **打磨（阶段 13）**: 依赖 US10 切流完成（或切流前的全量对照）

### 用户故事依赖

- **US1（P1）**: 基础能力完成后即可开始——不依赖其他故事
- **US2（P1）**: 依赖可登录会话（US1）；不依赖记账/资产页
- **US3（P1）**: 依赖 US1 + US2 的账本上下文
- **US4（P1）**: 依赖 US1 + US2 的账本内导航
- **US5（P1）**: 依赖 US1 + US2 的账本内导航
- **US6（P1）**: 依赖 US1 + US2 的账本内导航
- **US7（P1）**: 依赖 US1 + US2；预算下钻与 US3 记账页集成
- **US8（P1）**: 依赖 US1 + US2 的账本内导航
- **US9（P1）**: 依赖 US1；不依赖账本内业务页
- **US10（P1）**: 依赖 US1～US9 全部完成；未完成不得切流

### 每个用户故事内部

- 本规格不要求先写自动化测试
- 先 API/Query，再页面
- 先核心路径，再失败文案与边界
- 本故事检查点通过后再进入下一故事（单人串行时）

### 并行机会

- T006 与 T007 可并行
- T010～T016 的 API 平移可并行
- T021 可与路由骨架并行（不同文件）
- T032 与 T033 可并行
- T052 可与 T050 部分并行
- T065 完成后 T066 与 T067 可并行
- T070、T071、T072 可并行（不同组件文件）；T073 依赖 T070（汇率/对账写在 `AssetOverview.tsx`）
- T077 与 T078 可并行
- T087 可与文档更新并行
- 基础能力 + US1 完成后，US4 / US5 / US6 / US9 可由不同成员并行

---

## 并行示例：基础能力 API

```bash
任务: "平移 frontend-react/src/api/common.ts"
任务: "平移 frontend-react/src/api/bill.ts"
任务: "平移 frontend-react/src/api/transaction.ts"
任务: "平移 frontend-react/src/api/asset.ts"
任务: "平移 frontend-react/src/api/admin.ts"
```

## 并行示例：账本内模块

```bash
任务: "实现 overview.tsx"
任务: "实现 annual-report.tsx"
任务: "实现 budget.tsx"
任务: "实现 plan.tsx"
```

---

## 实施策略

### 先做开发期 MVP（仅用户故事 1）

1. 完成阶段 1：准备（含宪章 3.13.0）
2. 完成阶段 2：基础能力
3. 完成阶段 3：用户故事 1
4. **停下来验收**：quickstart 场景 A
5. **不得**因此切生产流量

### 增量交付（开发期对照，生产仍走旧入口）

1. 准备 + 基础能力 → 基础就绪
2. US1 → 登录可对照
3. US2 → 账本墙可对照
4. US3 → 记账可对照
5. US4 → 概览可对照
6. US5 → 年度回顾可对照
7. US6 → 助手可对照
8. US7 → 预算/计划可对照
9. US8 → 资产可对照
10. US9 → 后台可对照
11. US1～US9 全部通过后才做 US10 切流
12. 每个故事增量可演示，且不破坏既有故事；生产 `/pc/` 在切流前保持 Vue 完整能力

### 多人并行策略

1. 共同完成准备 + 基础能力 + US1
2. 其后可分工：账本与记账、概览/年度/助手、资产、后台
3. 全部汇合后再做切流与横切验收

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- [Story] 标签将任务映射到具体用户故事
- 生产完成定义是第 4–10、17 章全量对等，不是 US1 单独上线
- 每完成一个任务或逻辑组即可提交；用户未要求时不主动 commit
- 可在任一检查点停下独立验收故事
- 避免改后端契约、把 `frontend-react` 写成长期目录、引入 SSR
- 分析整改（2026-12-22）：宪章已升至 3.12.0（T001 完成）；补齐 US3～US8 任务文件路径；资产总览/表单/图表拆到独立组件以便 `[P]`；T086 写入 SC-002 计时与 SC-006 逐项数字对账；SC-003 抽查以电脑网页现网文案为准

---

## Phase 14: Convergence

- [X] T089 CRITICAL 删除残留空目录 `frontend-react/`（含 `src/routes/layout/bill/$billId` 及其上级空目录），切流后不得保留临时工程 per Constitution II / FR-001 / T082 (partial)
- [X] T090 不新增电脑网页已隐藏名单与恢复：切流前 Vue 只有新增/改名/隐藏（软删除后离开名单），`GET /asset/members` 不含已隐藏成员，无恢复接口。现网对等，不补该能力。手册「再次加入时恢复」仅指账本成员退出后再加入 per FR-017 对照现网 / US8/AC7 (unrequested)
- [X] T091 保留 `@tanstack/react-devtools`、`@tanstack/devtools-vite`，不移除 per 用户确认 (unrequested)
