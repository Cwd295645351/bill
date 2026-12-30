# 任务列表：官网、电脑端与移动端 H5 多语言（简体中文 / 英文）

**输入**: `/specs/049-i18n-web-pc-h5/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)（必须）、[spec.md](./spec.md)（用户故事必须）、[contracts/i18n.md](./contracts/i18n.md)  
**测试**: 后端以 `pnpm typecheck`、`pnpm build` 与 `server/test` 测试为准；官网、电脑端与移动端 H5 以构建、类型检查与手工逐页走查为准

**组织方式**: 按实现阶段分组（阶段 0 准备 → 阶段 1 官网双语 → 阶段 2 后端基础配合与解耦 → 阶段 3 电脑端全量双语含管理后台 → 阶段 4 移动端 H5 全量双语 → 阶段 5 联调与回归验收）。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1 浏览器自动识别与三端语言同步、US2 官网双语静态站点与 SEO、US3 电脑端全量双语含管理后台、US4 移动端 H5 全量双语、US5 后端按请求语言响应与账本助手双语、US6 既有中文与小程序零回归）
- 描述中含确切文件路径

## 路径约定

- 官网：`website/`
- 电脑端：`frontend/`
- 移动端 H5：`mobile-h5/`
- 后端：`server/`
- 本功能文档：`specs/049-i18n-web-pc-h5/`
- 全程保持 `dev` 分支，不切换分支，不改 `.specify/feature.json`；工作区已有的 `deploy/nginx-linux.conf` 未提交改动与 `server/server.zip` 不属于本切片，不动；不改 `miniapp/`

---

## 阶段 0：准备

**目的**: 确认起点、术语与依赖

- [x] T001 确认 `git branch --show-current` 为 `dev`，记录 `git status --short`（保留已有的 `deploy/nginx-linux.conf`、`server/server.zip`、官网手机版入口改动及本规格文档）
- [x] T002 按 [contracts/i18n.md](./contracts/i18n.md) 第 8 节核对术语表，补充三端共用的界面术语
- [x] T003 [P] 在 `frontend/` 安装 `i18next`、`react-i18next`，更新 `frontend/package.json` 与锁文件
- [x] T004 [P] 在 `mobile-h5/` 安装 `i18next`、`react-i18next`，更新 `mobile-h5/package.json` 与锁文件
- [x] T005 [P] 统计 `website/`、`frontend/src/`、`mobile-h5/src/` 中含中文的文件清单，作为翻译走查基线

**检查点**: 起点、术语与依赖已确认

---

## 阶段 1：官网双语（US2）

**目的**: 交付 `/en/` 英文静态站点、SEO 与语言切换

- [x] T006 [US2] 将 `website/app/layout.tsx` 迁移为 `website/app/(zh)/layout.tsx`，保持 `<html lang="zh-CN">` 与现有元数据；将 `website/app/page.tsx` 及 `features/`、`scenarios/`、`help/`、`about/`、`privacy/`、`terms/` 迁移到 `website/app/(zh)/`，URL 不变
- [x] T007 [US2] 新建 `website/app/(en)/en/layout.tsx`，输出 `<html lang="en">`，品牌名 PayNote
- [x] T008 [P] [US2] 新建 `website/lib/i18n.ts`：语言类型、`/en` 路径换算、`hreflang` 对应关系、`bill_locale` 读写
- [x] T009 [US2] 将 `website/content/help/*.md` 迁移到 `website/content/help/zh/`，修改 `website/lib/articles.ts` 按语言读取 `content/help/<lang>/`
- [x] T010 [P] [US2] 新建 `website/content/help/en/` 下 8 篇英文帮助文章，`slug` 与中文一致
- [x] T011 [P] [US2] 为 `website/lib/navigation.ts`、`site-pages.ts`、`seo-meta.ts`、`features-data.ts`、`home-faq.ts`、`scenarios-data.ts`、`site-identity.ts` 增加英文内容与按语言取值
- [x] T012 [US2] 在 `website/app/(en)/en/` 下新建 `page.tsx`、`features/page.tsx`、`scenarios/page.tsx`、`help/page.tsx`、`help/[slug]/page.tsx`、`about/page.tsx`、`privacy/page.tsx`、`terms/page.tsx`
- [x] T013 [US2] 修改 `website/lib/page-metadata.ts` 与 `website/lib/json-ld.ts`：按语言输出 `alternates.languages`（`zh-CN`、`en`、`x-default`）、`og:locale`、`og:locale:alternate`、`inLanguage`
- [x] T014 [US2] 修改 `website/app/sitemap.ts`：同时输出中文与英文地址
- [x] T015 [US2] 修改 `website/lib/markdown.ts` 或文章渲染处：英文文章站内链接加 `/en` 前缀，外链与 `/pc/`、`/mobile/` 链接除外
- [x] T016 [P] [US2] 新建 `website/components/LanguageSwitcher.tsx`；修改 `website/components/SiteHeader.tsx`、`SiteFooter.tsx`、`SiteLink.tsx` 按语言渲染，英文页站内链接带 `/en` 前缀
- [x] T017 [US1] 新建 `website/components/LocaleAutoRedirect.tsx`，按契约第 1 节条件在中文页面自动跳转英文对应页；在 `website/app/(zh)/layout.tsx` 挂载
- [x] T018 [US2] 英文官网登录与「立即开始」链接指向 `/pc/login`（可附带 `?lang=en`），并确保切换到英文时写入 `bill_locale = 'en-US'`
- [x] T019 [US2] 执行 `website/` 的 `pnpm build`，核对 `out/` 下 15 个中文页面与 15 个英文页面、`<html lang>`、`hreflang`、`sitemap.xml`；本地静态服务模拟 `deploy/nginx-linux.conf` 的 `location /` 规则验证 `/en/` 可访问

**检查点**: 官网中文页面与改造前一致；英文页面完整可访问；非中文浏览器首次访问中文页自动进入英文，手动选中文后不再跳转

---

## 阶段 2：后端基础配合与解耦（US5、US6）

**目的**: 后端按请求语言返回提示与助手回答，补齐稳定标识和分类英文默认名

- [x] T020 [US5] 修改 `server/app.ts`：CORS `allowHeaders` 增加 `'Accept-Language'`
- [x] T021 [US5] 新建 `server/http/locale.ts`：`Locale` 类型、`resolveLocale(ctx)`，支持 `POST /api/v1/ai/chat` 请求体可选 `locale`，结果写入 `ctx.state.locale`；在 `server/app.ts` 注册中间件
- [x] T022 [US5] 新建 `server/http/messages.ts`：中文提示到英文的映射，支持带变量模板；提供 `translateMessage(message, locale)`，未命中返回原文
- [x] T023 [US5] 在 `server/app.ts` 统一响应出口或错误处理处，对 `en-US` 请求翻译字符串类型的 `message`，保持 `{ data, message, retCode }`
- [x] T024 [P] [US5] 梳理 `server/http/validate/common.ts` 的 `VALIDATION_MSG` 与 `server/modules/` 各领域、`server/modules/auth/jwt-guard.ts` 的错误提示，补全 `server/http/messages.ts` 映射
- [x] T025 [US5] 修改 `server/modules/ai/chat-service.ts` 与 `server/modules/ai/agent-runtime.ts`：按请求语言要求模型用对应语言回答
- [x] T026 [P] [US5] 修改 `server/modules/ai/intent-gate.ts`：固定拒答文案提供英文版本，并覆盖助手额度用尽、未配置等错误说明
- [x] T027 [P] [US5] 修改 `server/modules/ai/narrative-service.ts`：年度回顾按请求语言生成
- [x] T028 [US5] 修改 `server/modules/ai/chat-store.ts` 的 `groupSessions`：每个分组新增 `groupKey`（`today`、`yesterday`、`last7d`、`last30d`），`label` 保持中文
- [x] T029 [P] [US5] 检查 `server/modules/overview/insights.ts` 年度洞察结构；若缺少结构化名称，新增可选名称字段，中文请求下现有字段内容不变；英文请求下洞察文案为英文
- [x] T030 [US5] 修改 `server/database/schema/catalog-defaults.ts` 与 `server/database/schema/catalog.ts`：为 `catalog_defaults`、`bill_cost_types`、`bill_income_types`、`bill_pay_methods` 新增可空 `name_en varchar(64) DEFAULT NULL`（Drizzle `nameEn`）；同步 `server/types/entities.ts`
- [x] T031 [US5] 新建 `server/database/migrations/0004_catalog_name_en.sql` 与 `server/database/migrations/0004_catalog_name_en.down.sql`，登记到 `server/database/migrations/meta/_journal.json`：四张表加列，并按契约第 5 节回填；仅回填编号属于 `1001`～`3005` 对应预置项且当前 `name` 等于原始中文默认名的行，反向迁移只删除新增列
- [x] T032 [US5] 修改 `server/database/initDatas.ts` 与 `server/database/seed-catalog.ts`：全部 31 个预置分类与支付方式增加契约中的 `nameEn`，空表初始化时写入；保持非空表不覆盖的行为
- [x] T033 [US5] 修改 `server/modules/admin/catalog-defaults-service.ts` 与 `server/modules/bill/service.ts`：`listActiveCatalogDefaults()` 返回 `nameEn`；`createBill()` 通过 `server/modules/admin/index.ts` 读取未删除默认模板，并在同一事务复制 `name` 与 `name_en` 到新账本三张分类表
- [x] T034 [US5] 修改 `server/modules/catalog/service.ts` 与 `server/modules/catalog/types.ts`：`loadTypeLists()` 返回 `nameEn`；`editCostType()`、`editIncomeType()` 实际改名时在同一事务将 `nameEn` 设为 `null`；自定义分类与未改名、显隐、软删除行为按契约处理，权限不变
- [x] T035 [US3] 修改 `server/modules/admin/router.ts`、`server/modules/admin/schema.ts`、`server/modules/admin/types.ts`、`server/modules/admin/catalog-defaults-service.ts`：默认分类列表、新增和编辑接口支持 `nameEn`，校验类型与长度，按契约实现改名清空与显式英文名保存，并记录操作日志
- [x] T036 [US5] 修改 `server/modules/transaction/query-service.ts`、`server/modules/transaction/types.ts`、`server/modules/budget/service.ts`、`server/modules/budget/types.ts`、`server/modules/overview/query-service.ts`、`server/modules/overview/annual-report.ts`、`server/modules/overview/settlement.ts`：为流水、预算、概览、年度报告及结算中的分类和支付方式批量附加英文名字段（含软删除分类），不改动原有名称字段；检查其余返回分类名称的接口并补齐
- [x] T037 [US5] 修改 `server/modules/ai/tools/list-transactions.ts`、`server/modules/ai/chat-service.ts`、`server/modules/ai/agent-runtime.ts`、`server/modules/overview/insights.ts`、`server/modules/ai/narrative-service.ts`：英文请求下账本助手和后端生成的统计内容使用数据库 `name_en`，为空时使用原名；保持中文请求与导入匹配行为
- [x] T038 [US6] 新建 `server/test/modules/catalog-name-en.test.ts`，并在独立测试数据库验证：全新库 31 条种子、存量库迁移回填、已改名与自定义分类保持 `NULL`、重启不覆盖管理员清空的英文名、新建账本复制、改名清空、管理接口校验，以及回滚后既有 `name` 不变；同步更新 `server/test/modules/bill.test.ts`、`server/test/modules/catalog.test.ts`、`server/test/modules/admin.test.ts` 中受影响的断言
- [x] T039 [US5] 新建 `server/test/http/locale.test.ts`：覆盖无语言头、`zh-CN`、`en-US`、`en`、非法值、请求体 `locale` 优先，以及英文翻译与未命中回退
- [x] T040 [US6] 执行 `server/` 的 `pnpm typecheck`、`pnpm build` 与既有测试，确认不带语言头时返回与改造前一致

**检查点**: 不带语言信息的请求全部返回原中文；英文请求返回英文提示与英文助手回答；分组包含 `groupKey`；`name_en` 迁移、回填、种子、新建账本、改名与管理接口验证通过

---

## 阶段 3：电脑端全量双语含管理后台（US3）

**目的**: 电脑端全部页面与管理后台支持中英文切换

- [x] T041 [US1] 新建 `frontend/src/i18n/locale.ts`：`bill_locale` 读写（含异常捕获）、`?lang=` 解析与写入、浏览器语言判定、优先级判定
- [x] T042 [US3] 新建 `frontend/src/i18n/index.ts`：初始化 i18next，`fallbackLng: 'zh-CN'`，注册 11 个命名空间，导出切换函数，监听 `storage` 事件同步其他标签页
- [x] T043 [P] [US3] 新建 `frontend/src/i18n/locales/zh-CN/` 与 `frontend/src/i18n/locales/en-US/` 下 `common`、`auth`、`bill`、`record`、`overview`、`annual`、`budget`、`plan`、`asset`、`assistant`、`admin` 语言包
- [x] T044 [US3] 修改 `frontend/src/main.tsx`：引入 i18n；根 `ConfigProvider` 与 `ConfigProvider.config({ holderRender })` 按语言使用 `zh_CN` / `en_US`；`dayjs.locale` 切换；设置 `document.documentElement.lang` 与 `document.title`（记亿由薪 / PayNote）
- [x] T045 [US5] 修改 `frontend/src/api/http.ts`：所有请求附带 `Accept-Language`；助手流式请求附带 `Accept-Language` 与请求体 `locale`
- [x] T046 [P] [US1] 修改 `frontend/src/components/AppHeader.tsx` 与 `frontend/src/routes/login.tsx`：增加语言切换入口
- [x] T047 [P] [US3] 翻译登录、注册与滑块验证：`frontend/src/routes/login.tsx`、`frontend/src/components/LoginShowcase.tsx`、`frontend/src/components/SliderCaptcha.tsx`
- [x] T048 [P] [US3] 翻译账本相关：`frontend/src/routes/layout.tsx`、`layout/index.tsx`、`layout/bill.tsx`、`layout/bill/index.tsx`、`layout/bill/$billId.tsx`、`components/BillInfoDialog.tsx`、`components/JoinBillDialog.tsx`、`components/ProfileDialog.tsx`
- [x] T049 [P] [US3] 翻译记账明细：`frontend/src/routes/layout/bill/$billId/record.tsx`、`components/RecordForm.tsx`、`RecordBatchParse.tsx`、`RecordImageParse.tsx`、`RecordPhotos.tsx`
- [x] T050 [P] [US3] 翻译概览与图表：`frontend/src/routes/layout/bill/$billId/overview.tsx`、`components/charts/`
- [x] T051 [P] [US3] 翻译年度报告：`frontend/src/routes/layout/bill/$billId/annual-report.tsx`、`components/annual/`
- [x] T052 [P] [US3] 翻译预算与计划：`frontend/src/routes/layout/bill/$billId/budget.tsx`、`plan.tsx`
- [x] T053 [P] [US3] 翻译家庭资产：`frontend/src/routes/layout/bill/$billId/asset.tsx`、`components/asset/`
- [x] T054 [P] [US3] 翻译账本助手：`frontend/src/components/assistant/`
- [x] T055 [P] [US3] 翻译管理后台：`frontend/src/routes/layout/admin.tsx`、`components/admin/` 全部面板与 `labels.ts`、`format.ts`
- [x] T056 [US3] 新建 `frontend/src/i18n/preset-catalog.ts`：仅实现通用展示函数 `displayCatalogName()`，`en-US` 显示 `nameEn || name`，`zh-CN` 显示 `name`；接入分类管理、明细、记账、搜索、预算、概览与图表中的分类和支付方式展示；改名表单初始值使用原始 `name`；不新建前端分类翻译表
- [x] T057 [US3] 修改 `frontend/src/api/admin.ts` 与 `frontend/src/components/admin/CatalogDefaultsPanel.tsx`：`/layout/admin` 默认类型列表并列显示中文 `name` 与英文 `nameEn`，新增和编辑表单可填写或清空 `nameEn`
- [x] T058 [US3] 修改 `frontend/src/components/asset/AssetOverview.tsx` 及相关资产文件：固定资产与分组排序改用类型标识 `type`，不再比较 `typeName === '固定资产'`
- [x] T059 [US3] 修改 `frontend/src/components/assistant/use-assistant-chat.ts`：按 `groupKey === 'today'` 处理「今天」分组，缺少 `groupKey` 时回退 `label`；历史分组名按语言显示
- [x] T060 [US3] 修改 `frontend/src/components/annual/annual-helpers.ts`：洞察名称优先使用结构化字段，不再只依赖解析中文引号「」
- [x] T061 [US3] 将 `frontend/src/` 中 `toLocaleString('zh-CN', ...)` 与图表文字改为跟随当前语言
- [x] T062 [US3] 执行 `frontend/` 构建与类型检查；英文下逐页走查全部页面、弹窗与管理后台，中文下核对与改造前一致

**检查点**: 电脑端英文界面无遗漏中文（用户数据除外）；分类按 `nameEn || name` 显示；管理后台可维护默认分类英文名；语言切换即时生效；中文体验不变

---

## 阶段 4：移动端 H5 全量双语（US4）

**目的**: 移动端 H5 全部页面支持中英文切换

- [x] T063 [US1] 新建 `mobile-h5/src/i18n/locale.ts` 与 `mobile-h5/src/i18n/index.ts`：与电脑端同构的判定、存储、初始化与 `storage` 同步
- [x] T064 [P] [US4] 新建 `mobile-h5/src/i18n/locales/zh-CN/` 与 `en-US/` 下 `common`、`auth`、`bill`、`record`、`overview`、`budget`、`plan`、`asset`、`assistant`、`mine` 语言包，术语与电脑端一致
- [x] T065 [US4] 修改 `mobile-h5/src/main.tsx`：`ConfigProvider` 按语言使用 `antd-mobile/es/locales/zh-CN` 或 `en-US`；设置 `document.documentElement.lang` 与 `document.title`
- [x] T066 [US5] 修改 `mobile-h5/src/api/http.ts` 与 `mobile-h5/src/components/assistant/chat-fetch.ts`：附带 `Accept-Language`；助手请求体附带 `locale`
- [x] T067 [P] [US1] 修改 `mobile-h5/src/views/mine/MineView.tsx` 与 `mobile-h5/src/views/login/LoginView.tsx`：增加语言切换入口（登录页位于右上角）
- [x] T068 [P] [US4] 翻译登录注册与滑块验证：`mobile-h5/src/views/login/LoginView.tsx`、`components/SliderCaptcha.tsx`
- [x] T069 [P] [US4] 翻译账本列表、加入账本与底部页签：`views/bills/BillsView.tsx`、`views/join/JoinView.tsx`、`components/BookTabBar.tsx`、`layouts/MainTabLayout.tsx`
- [x] T070 [P] [US4] 翻译明细与记账：`views/bill-detail/`、`views/record-add/`、`views/record-create/`、`views/record-edit/`、`views/record-search/`、`components/RecordForm.tsx`、`components/MoneyKeyboard.tsx`、`components/PhotoViewer.tsx`
- [x] T071 [P] [US4] 翻译概览、预算、计划：`views/overview/OverviewView.tsx`、`views/budget/BudgetView.tsx`、`views/plan/PlanView.tsx`、`components/charts/BudgetPieChart.tsx`
- [x] T072 [P] [US4] 翻译家庭资产：`mobile-h5/src/views/asset/` 全部文件与 `utils/asset-format.ts`
- [x] T073 [P] [US4] 翻译账本助手：`mobile-h5/src/views/assistant/`、`components/assistant/`
- [x] T074 [P] [US4] 翻译「我的」：`mobile-h5/src/views/mine/MineView.tsx`
- [x] T075 [US4] 新建 `mobile-h5/src/i18n/preset-catalog.ts`：仅实现与电脑端相同的 `displayCatalogName()`，`en-US` 显示 `nameEn || name`，`zh-CN` 显示 `name`；接入明细、记账、搜索、预算、概览与图表中的分类和支付方式展示；不复制前端分类翻译表
- [x] T076 [US4] 修改 `mobile-h5/src/utils/asset-format.ts`：固定资产与分组排序改用类型标识 `type`
- [x] T077 [US4] 修改 `mobile-h5/src/components/assistant/use-assistant-chat.ts`：按 `groupKey === 'today'` 处理「今天」分组，缺少 `groupKey` 时回退 `label`
- [x] T078 [US4] 将 `mobile-h5/src/` 中 `toLocaleString('zh-CN', ...)` 与图表文字改为跟随当前语言
- [x] T079 [US4] 执行 `mobile-h5/` 构建与 lint；英文下在手机浏览器模拟与真机逐页走查，中文下核对与改造前一致

**检查点**: 移动端 H5 英文界面无遗漏中文（用户数据除外）；分类与支付方式显示和电脑端一致；与官网、电脑端语言一致

---

## 阶段 5：联调与回归验收（US1、US6）

**目的**: 验证三端联动、英文体验与零回归

- [x] T080 [US1] 清空 `bill_locale` 后，分别以中文、繁体中文、英文、日文浏览器首选语言首次访问官网、`/pc/`、`/mobile/`，核对默认语言
- [x] T081 [US1] 在官网、电脑端、移动端 H5 任一端切换语言，核对另外两端同步；退出登录后核对语言保持
- [x] T082 [US1] 通过 `?lang=en` 与 `?lang=zh-CN` 打开电脑端与 H5，核对生效并写入 `bill_locale`；非法值被忽略
- [x] T083 [US2] 用爬虫 User-Agent 访问中文官网，核对不自动跳转；直接访问 `/en/` 页面核对保持英文
- [x] T084 [US5] 英文下分别在电脑端与 H5 触发登录失败、参数错误、非成员访问，核对英文提示；向账本助手提问与触发拒答，核对英文回答；生成年度回顾，核对英文正文
- [x] T085 [US3] 核对预置分类：存量账本与新建账本中未改名的预置分类，在电脑端和移动端 H5 英文界面显示数据库 `nameEn`，中文显示 `name`；改名后 `name_en = NULL` 并显示原文；管理后台新增或编辑默认分类英文名后，新账本复制该值，旧账本不变
- [x] T086 [US6] 中文语言下回归官网、电脑端（含管理后台）、移动端 H5 主流程
- [x] T087 [US6] 微信小程序回归登录、记账、预算、计划、概览与资产主流程，核对接口提示为中文、小程序忽略 `nameEn` 并继续使用 `name`；小程序改名同步清空 `name_en`；确认 `miniapp/` 无改动
- [x] T088 [US6] 执行官网、电脑端、移动端 H5 构建与后端类型检查、构建、测试；执行 `git status --short`，确认 `deploy/nginx-linux.conf` 与 `server/server.zip` 未被本切片改动
- [x] T089 在 320px 宽手机屏幕与常见桌面宽度检查英文文案无溢出遮挡

**检查点**: 规格 SC-001～SC-012 全部满足

---

## 依赖与执行顺序

- 阶段 0 完成后，阶段 1 与阶段 2 可以并行。
- 阶段 3 依赖阶段 2 的 `groupKey`、`nameEn`、管理后台默认分类接口与语言响应；阶段 4 依赖阶段 2 的后端接口与阶段 3 整理的术语。
- 阶段 5 依赖阶段 1～4 全部完成。

## 实施策略

先交付官网英文版作为可独立验收的切片，再完成后端配合，然后依次完成电脑端与移动端 H5，最后统一联调回归。每个阶段结束时保证中文体验不变。

## 备注

- 所有任务完成后执行 `/speckit-converge`，对照规格检查缺口。
- 提交时只包含本切片文件，不包含 `deploy/nginx-linux.conf` 与 `server/server.zip`。
