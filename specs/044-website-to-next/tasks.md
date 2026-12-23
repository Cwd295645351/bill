# 任务列表：官网全量行为对等替换

**输入**: `/specs/044-website-to-next/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)、[spec.md](./spec.md)、[research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)  
**测试**: 规格无强制自动化门禁；验收按 [quickstart.md](./quickstart.md) 对照冻结后的现行 `website/`（本列表不写单测任务）

**组织方式**: 按用户故事分组。开发期可按故事对照验收；**生产切流必须等 US1～US7 全部通过**。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1～US7）
- 描述中含确切文件路径

## 路径约定

- 开发期实现：`website-next/`
- 冻结对照：`website/`（除紧急线上修复外不改 Nuxt 源码）
- 切流后规范目录：`website/`
- 不改：`server/`、`frontend/`、`mobile-h5/`、`miniapp/`、旧 `mobile/`
- 不得把 `website-next/` 写入长期端表或 `script/install.js`

---

## 阶段 1：准备（共享基础设施）

**目的**: 宪章门禁、临时 Next 工程与静态导出骨架就绪

- [x] T001 确认 `.specify/memory/constitution.md` 已为 `3.14.0`：原则 II 表格中官网为「Next.js（React）」；未齐不得切站点根路径 `/`；切流后源码必须回到 `website/`；**不得**把 `website-next/` 写入长期端表。未完成本任务不得开始后续实现（2026-12-23 已完成）
- [x] T002 在仓库根创建 `website-next/`：`package.json` 名称暂用 `website-next`（切流后改回 `website`），`engines.node` `>=24`、`pnpm` `>=11`；依赖锁定 `next@16.5`、`react@19`、`react-dom@19` 及对应类型；Markdown 用 `gray-matter`、`remark`、`remark-html`、`remark-gfm`；**不得**加入 `nuxt`、`vue`、`@nuxt/content`、`better-sqlite3`、`antd`、`antd-mobile`
- [x] T003 编写 `website-next/next.config.ts`：`output: 'export'`、`trailingSlash: true`、`images.unoptimized: true`；**不得**启用 `next start`、ISR、默认图片优化服务或依赖请求的 Route Handler
- [x] T004 [P] 从 `website/public/` 拷贝 `favicon.ico`、`brand-mark.svg`、`og-default.svg`、`police-beian.png` 到 `website-next/public/`
- [x] T005 [P] 从 `website/app/assets/css/tokens.css` 与 `website/app/assets/css/main.css` 拷贝到 `website-next/styles/tokens.css`、`website-next/styles/main.css`，保留 `--color-paper: #f6f5f2`、`--color-accent: #1f6f5b` 等现网 token
- [x] T006 [P] 编写 `website-next/.env.example`：保留 `NUXT_PUBLIC_SITE_URL`、`NUXT_PUBLIC_ICP_NUMBER`、`NUXT_PUBLIC_POLICE_NUMBER`、`NUXT_PUBLIC_CONTACT_EMAIL`，可并列 `NEXT_PUBLIC_*` 别名；真实号码不得写入；`.gitignore` 忽略 `.env`、`.next`、`out`
- [x] T007 在 `website-next/` 建立目录：`app/`、`components/`、`components/home/`、`content/help/`、`lib/`、`public/`、`styles/`；`tsconfig.json` 路径别名 `@/*` 指向工程根
- [x] T008 确认冻结：除紧急线上修复外不改 `website/` Nuxt 源码；若对照期间发生紧急线上修复，必须同步进 `website-next/`；`script/install.js` 仍只安装规范目录 `website`，**不得**把 `website-next` 加入长期安装名单；本阶段不改 `server/`、`frontend/`、`mobile-h5/`、`miniapp/`

**检查点**: `website-next` 能 `pnpm install`；宪章已是 3.14.0；`next.config.ts` 为静态导出且带尾斜杠

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 站点身份、导航、页脚、转化入口、布局与元信息工具就绪

**⚠️ 关键**: 本阶段完成前，不得开始用户故事实现

- [x] T009 实现 `website-next/lib/site-config.ts`：读取 `NUXT_PUBLIC_SITE_URL` 或 `NEXT_PUBLIC_SITE_URL`，未配置时默认 `http://localhost:3000`；读取备案号与联系邮箱（同样兼容 `NUXT_PUBLIC_*` / `NEXT_PUBLIC_*`）；备案号留空不展示，邮箱留空只保留「请通过邮箱联系」
- [x] T010 [P] 平移 `website/app/utils/site-identity.ts` 到 `website-next/lib/site-identity.ts`：`SITE_NAME`「记亿由薪」、默认摘要、`OG_IMAGE_PATH` `/og-default.svg`、`toAbsoluteUrl`（HTML 页带尾斜杠，带扩展名资源不加斜杠）、`withBrandTitle`
- [x] T011 [P] 平移 `website/app/utils/site-pages.ts` 到 `website-next/lib/site-pages.ts`：`SitePage` 字段 `id`/`slug`/`type`/`title`/`description`/`path`/`status`/`updatedAt`；`status` 仅 `草稿|已发布`；已发布页 `title+description` 不得完全相同、`slug` 必须唯一；错误页 `indexable=false`
- [x] T012 [P] 平移 `website/app/utils/seo-meta.ts` 到 `website-next/lib/seo-meta.ts`：`SeoMeta` 字段 `pageId`/`ogTitle`/`ogDescription`/`robotsPolicy`/`indexable`；公开页默认 `indexable=true`
- [x] T013 [P] 平移 `website/app/utils/navigation.ts` 到 `website-next/lib/navigation.ts`：顶部「首页、功能、场景、帮助中心、关于、登录、立即开始」；底部「隐私政策、用户协议、帮助中心、关于」；`PC_LOGIN_PATH` 固定 `/pc/login`
- [x] T014 [P] 平移 `website/app/utils/json-ld.ts` 到 `website-next/lib/json-ld.ts`：保留 Organization、WebSite、SoftwareApplication、FAQPage、BreadcrumbList、Article、CollectionPage 与 `breadcrumbsForPath`
- [x] T015 实现 `website-next/lib/page-metadata.ts`：按 `pageId` 组装 Next.js `Metadata`（`title`/`description`/`alternates.canonical`/`openGraph`/`twitter`/`robots`）；规范链接用 `toAbsoluteUrl`；不可索引页 `robots: { index: false, follow: false }`
- [x] T016 实现 `website-next/components/ConversionCta.tsx`：对照 `website/app/components/ConversionCta.vue`；`href` 固定 `/pc/login`；文案「立即开始」「登录」「进入产品」；点击写入 `sessionStorage` 键 `website-cta-login-attempt`；返回后邻近展示「若暂时打不开登录页，可稍后重试，或先继续浏览官网」
- [x] T017 [P] 实现 `website-next/components/SiteHeader.tsx`：对照 `website/app/components/SiteHeader.vue`；产品名链到 `/`；顶部导航与行动按钮按 `website-next/lib/navigation.ts`；当前栏目可识别；常见手机宽度提供「菜单 / 关闭」折叠
- [x] T018 [P] 实现 `website-next/components/SiteFooter.tsx`：对照 `website/app/components/SiteFooter.vue`；品牌说明、底部导航、版权年份；已配置 ICP/公安备案号才展示并带现网同等查询入口；邮箱已配置可 `mailto`，未配置只显示「请通过邮箱联系」
- [x] T019 [P] 实现 `website-next/components/SiteBreadcrumb.tsx`：对照 `website/app/components/SiteBreadcrumb.vue`；首页不展示；帮助文章为「首页 / 帮助中心 / 文章标题」
- [x] T020 实现 `website-next/app/layout.tsx`：`html lang="zh-CN"`；引入 `website-next/styles/tokens.css` 与 `website-next/styles/main.css`；语义化 `header`（`SiteHeader`）/`main`/`footer`（`SiteFooter`）；挂 `SiteBreadcrumb`；默认 Metadata 用 `website-next/lib/page-metadata.ts`
- [x] T021 实现占位 `website-next/app/page.tsx`，使 `pnpm dev` 能在 `http://localhost:3000` 打开（首页正文由 US1 替换）；**不得**改生产 Nginx 或把临时工程部署到站点根路径 `/`

**检查点**: `website-next` 能 `pnpm dev`；页头页脚可见；转化入口指向 `/pc/login`；本机默认站点根为 `http://localhost:3000`

---

## 阶段 3：用户故事 1 - 访客从首页理解产品并进入登录（优先级：P1）🎯 开发期 MVP

**目标**: 访客打开 `/` 即可看到产品名、价值主张、首页区块与转化入口，并可进入 `/pc/login`

**独立测试**: 全新浏览器打开 `http://localhost:3000/`，完成「看懂定位 → 浏览首页区块 → 点击立即开始或登录」。见 [quickstart.md](./quickstart.md) 场景 A

### 用户故事 1 的实现

- [x] T022 [P] [US1] 平移 `website/app/utils/home-faq.ts` 到 `website-next/lib/home-faq.ts`，问答文案与现网一致
- [x] T023 [P] [US1] 实现 `website-next/components/home/HeroSection.tsx`：对照 `website/app/components/home/HeroSection.vue`；首屏产品名「记亿由薪」、价值主张、「立即开始」「登录」
- [x] T024 [P] [US1] 实现 `website-next/components/home/FeatureSummary.tsx`：对照 `website/app/components/home/FeatureSummary.vue`
- [x] T025 [P] [US1] 实现 `website-next/components/home/ScenarioPreview.tsx`：对照 `website/app/components/home/ScenarioPreview.vue`
- [x] T026 [P] [US1] 实现 `website-next/components/home/FaqSection.tsx`：对照 `website/app/components/home/FaqSection.vue`，数据来自 `website-next/lib/home-faq.ts`
- [x] T027 [US1] 重写 `website-next/app/page.tsx`：对照 `website/app/pages/index.vue` 串联 Hero / 功能摘要 / 场景 / FAQ / 收尾行动区；首屏与收尾区均挂 `ConversionCta`；Metadata `pageId=home`；JSON-LD 含 SoftwareApplication 与 FAQPage
- [x] T028 [US1] 在 `website-next/components/ConversionCta.tsx` 核对返回提示：从 `/pc/login` 用浏览器返回后，入口附近出现「若暂时打不开登录页，可稍后重试，或先继续浏览官网」，且整页仍可浏览

**检查点**: 场景 A 可在 `website-next` 开发地址走通；此时仍不得切生产流量

---

## 阶段 4：用户故事 5 - 通过导航阅读功能、场景、关于与合规页（优先级：P1）

**目标**: 顶部导航与页脚可到达功能、场景、帮助中心、关于、隐私政策、用户协议；文案与现网说明要点一致

**独立测试**: 从首页用导航走完功能、场景、帮助中心、关于，再从页脚打开隐私政策与用户协议。帮助中心本阶段须能打开列表页（文章可暂空，完整列表由 US3 接入）。见 quickstart 场景 E 的导航与合规部分

### 用户故事 5 的实现

- [x] T029 [P] [US5] 实现 `website-next/app/features/page.tsx`：对照 `website/app/pages/features.vue` 全文案、分节与帮助链接（含共享账本、记账与归属、智能补记、概览、年度回顾、账本助手、预算、计划、家庭资产及三端差别表）；Metadata `pageId=features`；页内提供「立即开始」
- [x] T030 [P] [US5] 实现 `website-next/app/scenarios/page.tsx`：对照 `website/app/pages/scenarios.vue`；Metadata `pageId=scenarios`；提供相关帮助链接与「立即开始」
- [x] T031 [P] [US5] 实现 `website-next/app/about/page.tsx`：对照 `website/app/pages/about.vue`（产品定位与三端分工）；Metadata `pageId=about`；提供「立即开始」
- [x] T032 [P] [US5] 实现 `website-next/app/privacy/page.tsx`：对照 `website/app/pages/privacy.vue`；Metadata `pageId=privacy`；联系邮箱已配置时展示 `mailto`，未配置保留可理解联系说明
- [x] T033 [US5] 实现 `website-next/app/terms/page.tsx`：对照 `website/app/pages/terms.vue`；Metadata `pageId=terms`；合规页正文主题与更新日期不得丢失
- [x] T034 [US5] 把各固定页的现网 scoped 样式迁入对应 `page.tsx` 或 `website-next/styles/pages.css`，使桌面与常见手机宽度下版式分区、间距节奏与冻结快照基本一致（FR-018；不要求逐像素重合）；并核 `website-next/components/SiteHeader.tsx`：菜单可打开并到达首页、功能、场景、帮助中心、关于，正文可读、按钮可点、布局不横向溢出
- [x] T035 [US5] 实现 `website-next/app/help/page.tsx` 骨架：对照 `website/app/pages/help/index.vue` 的标题、导语与列表容器；Metadata `pageId=help`；无已发布文章时显示「暂无已发布文章」，**不得** 404；文章列表由 US3 的 `website-next/lib/articles.ts` 接入，本任务不要求拷贝 Markdown

**检查点**: 固定公开页与帮助中心列表页均可从导航到达；功能/场景/关于说明要点与现网一致；点「帮助中心」打开 `/help` 而不是未找到页

---

## 阶段 5：用户故事 2 - 从搜索或书签打开原有公开页并读到完整信息（优先级：P1）

**目标**: 现网公开地址可直接打开；每页唯一标题、摘要、带尾斜杠规范链接；抓取规则与站点地图可公开读取

**独立测试**: 不经过首页导航，直接打开不少于 8 个现网公开地址，并读取 `/robots.txt` 与 `/sitemap.xml`。见 quickstart 场景 B

### 用户故事 2 的实现

- [x] T036 [P] [US2] 实现 `website-next/app/robots.ts`：对照 `website/server/routes/robots.txt.ts`；`Allow: /`；`Disallow: /pc/`、`/mobile/`、`/api/`；输出绝对 `Sitemap: <站点根>/sitemap.xml`
- [x] T037 [P] [US2] 实现 `website-next/app/sitemap.ts`：覆盖 `/`、`/features/`、`/scenarios/`、`/help/`、`/about/`、`/privacy/`、`/terms/`（地址带尾斜杠）；排除未找到页；已发布文章由 US3/US4 补入，本任务先保证固定页可发现
- [x] T038 [US2] 在 `website-next/lib/page-metadata.ts` 与各固定页 `generateMetadata` 核对：已发布页 `title+description` 唯一；canonical 为绝对地址且 HTML 页带尾斜杠；分享图为 `/og-default.svg`
- [x] T039 [US2] 在各已实现公开页注入 JSON-LD（`website-next/lib/json-ld.ts`）：全站 Organization + WebSite + 面包屑；页面打开后源码中可直接读到 `h1`、摘要与正文，不得只剩空壳
- [x] T040 [US2] 验证 `trailingSlash: true`：静态构建后存在 `out/features/index.html`、`out/about/index.html` 等目录形态；开发期访问 `/features` 仍能到达功能页

**检查点**: `/robots.txt` 与 `/sitemap.xml` 可读取；抽检固定页标题、摘要、canonical 齐全

---

## 阶段 6：用户故事 3 - 阅读帮助文章并继续导流（优先级：P1）

**目标**: 帮助中心列出已发布文章；详情可读正文并提供进入产品与相关阅读；草稿不可见

**独立测试**: 打开帮助中心，进入至少 1 篇已发布文章，确认相关阅读与「进入产品」；再确认未发布内容不可见。见 quickstart 场景 C

### 用户故事 3 的实现

- [x] T041 [P] [US3] 从 `website/content/help/` 原样拷贝全部 Markdown 到 `website-next/content/help/`（含 `family-shared-ledger.md`、`couple-budget.md`、`how-settlement-works.md`、`which-client.md`、`yearly-review.md`、`ledger-assistant.md`、`smart-record.md`、`budget-plan-and-assets.md`）；frontmatter 保持 `title`/`summary`/`category`/`publishedAt`/`updatedAt`/`status`/`author`
- [x] T042 [US3] 实现 `website-next/lib/articles.ts`：扫描 `content/help/*.md`；公开地址 `/help/<文件名去掉 .md>`；仅 `status: 已发布` 进入列表与详情；列表按 `publishedAt` 从新到旧；已发布文章必须含 `title`/`summary` 正文/`publishedAt`/`category`
- [x] T043 [P] [US3] 实现 `website-next/lib/markdown.ts`：用 remark + remark-gfm 渲染正文，保留现网标题层级与表格
- [x] T044 [P] [US3] 实现 `website-next/components/ArticleCard.tsx`：对照 `website/app/components/ArticleCard.vue`（标题、摘要、分类、发布时间、链接）
- [x] T045 [US3] 完善 `website-next/app/help/page.tsx`（接 T035 骨架）：用 `website-next/lib/articles.ts` 按 `publishedAt` 从新到旧列出已发布文章；对照 `website/app/pages/help/index.vue`；JSON-LD 用 CollectionPage
- [x] T046 [US3] 实现 `website-next/app/help/[slug]/page.tsx`：`generateStaticParams` 只返回已发布 slug；`dynamicParams = false`；对照 `website/app/pages/help/[slug].vue` 展示标题、摘要、正文、发布时间、「进入产品」、返回帮助中心；Metadata 用文章 `title`/`summary`；JSON-LD 用 Article
- [x] T047 [US3] 实现 `website-next/components/RelatedArticles.tsx`：对照 `website/app/components/RelatedArticles.vue`；详情页提供最多 3 篇其他已发布文章作为「继续阅读 / 相关主题」
- [x] T048 [US3] 在 `website-next/app/sitemap.ts` 纳入全部已发布文章地址（带尾斜杠）；草稿与未找到页不得出现；打开不存在或草稿 slug 须走未找到引导（与 US6 衔接，本任务不得露出草稿正文）

**检查点**: `/help` 可列出不少于 8 篇现网已发布文章；点开一篇可见正文与「进入产品」

---

## 阶段 7：用户故事 4 - 运营持续发布帮助文章（优先级：P2）

**目标**: 新增已发布 Markdown 后重新构建即可进入列表、独立地址与站点地图，不必改路由表

**独立测试**: 新增一篇已发布文章并构建后可发现；另备一篇草稿对外不可见。见 quickstart 场景 D

### 用户故事 4 的实现

- [x] T049 [US4] 在 `website-next/lib/articles.ts` 与 `website-next/app/help/[slug]/page.tsx` 确认：新增 `content/help/*.md` 且 `status: 已发布` 后，无需改 `app/` 路由文件即可被 `generateStaticParams`、帮助列表与 `website-next/app/sitemap.ts` 发现
- [x] T050 [US4] 用临时样例验证：新增一篇已发布与一篇 `status: 草稿` 后执行 `pnpm build`；已发布出现在 `out/help/<slug>/index.html` 与 `out/sitemap.xml`；草稿不生成公开 HTML、不进列表与站点地图；验收后删除临时样例，不得把草稿样例外泄到对外内容
- [x] T051 [US4] 在 `website-next/README.md` 写持续发布步骤：在 `content/help/` 新增 Markdown（frontmatter 含 `status: 已发布`）→ `pnpm build`；草稿不会进入列表、预渲染与站点地图

**检查点**: 发文只改 Markdown 再构建，不必改路由表

---

## 阶段 8：用户故事 6 - 打开不存在的地址仍能回到官网（优先级：P2）

**目标**: 未知路径与未发布文章进入未找到引导，可回流核心页，且不可索引

**独立测试**: 打开一个不存在的路径和一个不存在的文章地址。见 quickstart 场景 F

### 用户故事 6 的实现

- [x] T052 [US6] 实现 `website-next/app/not-found.tsx`：对照 `website/app/error.vue`；标题「页面未找到」或同等含义；可回首页、功能、场景、帮助中心、关于；保留登录入口；**不得**跳到 `/pc/login` 作为唯一落地
- [x] T053 [US6] 为未找到页设置不可索引（`website-next/lib/page-metadata.ts` 或 `not-found.tsx` 的 Metadata）；确认 `website-next/app/sitemap.ts` 不含 `/error` 或 404 路径
- [x] T054 [US6] 核对静态产物含 `out/404.html`（或等价文件）；确认现网 `deploy/nginx.conf` / `deploy/nginx-linux.conf` 官网 `try_files` 最后一项为 `/index.html`，并在本任务勾选时注明待 T058 改为未找到页。本任务**不得**改生产 conf。记录：切流前最后一项确为 `/index.html`，已由 T058 改为 `/404.html`

**检查点**: 访问不存在路径看到未找到说明，并可回到首页

---

## 阶段 9：用户故事 7 - 切流后仍从站点根路径使用完整官网（优先级：P1）

**目标**: 全量对等后用 Next 工程覆盖 `website/`，生产仍只保留站点根路径 `/` 这一套官网

**独立测试**: 熟悉该官网的验收人须在 20 分钟内从 `/` 走完首页转化、导航、一篇文章、合规页、站点地图与一个错误地址（SC-002），并抽查 `/pc/`、`/mobile/`。该错误地址须落到未找到页。见 quickstart 场景 G

### 用户故事 7 的实现

- [x] T055 [US7] 按 [quickstart.md](./quickstart.md) 场景 A～F 与 SC-001～SC-012 在 `website-next` 完成全量对照：熟悉该官网的验收人须在 **20 分钟内**走完首页转化、导航核心页、1 篇文章、合规页、站点地图、1 个错误地址（SC-002）；缺页、主路径失败、主要公开页视觉层次未对齐，或官网未知路径仍回落首页 / `/pc/` / `/mobile/` 的次数为 0 之前，**不得**覆盖生产 `/` 或规范目录 `website/`
- [x] T056 [US7] 全量通过后：将 `website-next/` 覆盖到 `website/`（`package.json` 名称改回 `website`）；删除 Nuxt 源码（`nuxt.config.ts`、`.nuxt` 相关脚本）与临时 `website-next/`；`script/install.js` 仍安装 `website`
- [x] T057 [US7] 更新 `website/README.md`：`pnpm dev` / `pnpm build` 为 Next 命令；静态产物目录改为 `out/`；环境变量说明兼容 `NUXT_PUBLIC_*`；验收入口改为 `specs/044-website-to-next/quickstart.md`
- [x] T058 [US7] 更新 `deploy/nginx.conf` 与 `deploy/nginx-linux.conf`：官网注释由「Nuxt generate → `.output/public`」改为 Next 静态导出 `out/`；`location /` 仍不得覆盖 `/pc/`、`/mobile/`、`/api`。官网 `try_files` **必须**把未知路径回落到 `404.html`（或等价未找到页），**不得**回落 `/index.html`、`/pc/` 或 `/mobile/`；切流前用一个不存在的官网路径验收「页面未找到」（FR-019，T054 记录的差异须在此关闭）
- [x] T059 [US7] 抽查 `frontend/`、`mobile-h5/`、`miniapp/` 主路径无入口或能力回退，且未把记账能力写进官网

**检查点**: 规范目录回到 `website/`；生产路径仍为 `/`；其他端无回退；未达门禁不得切流

---

## 阶段 10：打磨与横切

**目的**: 视觉对等收口、文案抽查与验收走查

- [x] T060 [P] 在桌面 ≥1280 与常见手机宽度对照冻结 `website/`：首页、功能、场景、帮助、1 篇文章、关于、隐私政策的版式分区、间距节奏和视觉层次基本一致（SC-012）；不要求逐像素重合
- [x] T061 [P] 抽查不少于 15 条现网官网可见文案（产品名、立即开始、登录、进入产品、页面未找到、请通过邮箱联系、转化失败后的继续浏览说明），替换后含义一致（SC-007）
- [x] T062 按 [quickstart.md](./quickstart.md) 完整走一遍场景 A～G：熟悉该官网的验收人须在 **20 分钟内**完成场景 A～F（SC-002）；记录构建命令 `cd website && pnpm build` 成功，且 `out/` 含固定页、已发布文章、`robots.txt`、`sitemap.xml`、未找到页；抽查一个不存在的官网路径落到未找到页而非首页
- [x] T063 确认 `website/.env.example` 与源码不含真实备案号、邮箱或密钥；注释与规格保持简体中文

**检查点**: 视觉与文案抽查通过；快速验收清单可执行

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始（T001 已完成）
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞**全部用户故事
- **用户故事**: 均依赖基础能力完成
  - 建议串行：US1 → US5 → US2 → US3 → US4 → US6 → US7
  - US5 在 US2 前，是为了让「直接打开 8 个公开地址」可独立验收
  - US7 必须等 US1～US6 全部通过
- **打磨（阶段 10）**: 依赖所需用户故事均已完成；切流任务在 US7

### 用户故事依赖

- **用户故事 1（P1）**: 基础能力完成后即可开始——不依赖其他故事
- **用户故事 5（P1）**: 可与 US1 并行（不同页面文件）；导航与页脚已在基础能力
- **用户故事 2（P1）**: 建议在 US1、US5 固定页落地后做 robots/sitemap/canonical 验收
- **用户故事 3（P1）**: 依赖 US5 的 `/help` 列表骨架（T035）与文章读取库；帮助链接出现在 US5 功能/场景页
- **用户故事 4（P2）**: 依赖 US3 的 Markdown 发布管道
- **用户故事 6（P2）**: 可与 US4 并行；未发布文章 404 与 US3 衔接
- **用户故事 7（P1）**: 依赖全部故事通过——生产切流门禁

### 每个用户故事内部

- 本切片不写自动化测试任务
- 先配置与内容读取，后页面
- 先固定页后文章
- 先开发期对照，后覆盖规范目录
- 本故事完成后再进入下一优先级（切流除外）

### 并行机会

- 准备阶段标 [P] 的拷贝任务可并行
- 基础能力中 site-identity / site-pages / seo-meta / navigation / json-ld 可并行
- SiteHeader / SiteFooter / ConversionCta 可并行
- US5 的功能、场景、关于、隐私政策、帮助列表骨架可并行
- US3 拷贝 Markdown 与 markdown 渲染可并行
- 打磨阶段视觉对照与文案抽查可并行

---

## 并行示例：用户故事 1

```bash
# 同时创建首页区块：
任务: "实现 website-next/components/home/HeroSection.tsx"
任务: "实现 website-next/components/home/FeatureSummary.tsx"
任务: "实现 website-next/components/home/ScenarioPreview.tsx"
任务: "实现 website-next/components/home/FaqSection.tsx"
```

## 并行示例：用户故事 5

```bash
任务: "实现 website-next/app/features/page.tsx"
任务: "实现 website-next/app/scenarios/page.tsx"
任务: "实现 website-next/app/about/page.tsx"
任务: "实现 website-next/app/privacy/page.tsx"
任务: "实现 website-next/app/help/page.tsx 骨架"
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1：准备
2. 完成阶段 2：基础能力（关键——阻塞全部故事）
3. 完成阶段 3：用户故事 1
4. **停下来验收**：独立测试首页转化
5. 此时**不得**部署到生产根路径

### 增量交付

1. 完成准备 + 基础能力 → 基础就绪
2. 加入 US1 → 独立验收首页（开发期 MVP）
3. 加入 US5 → 固定栏目可导航
4. 加入 US2 → SEO 与抓取入口可验收
5. 加入 US3 → 帮助文章可读
6. 加入 US4、US6 → 发布管道与未找到页
7. 全量通过后 US7 切流 → 覆盖 `website/`
8. 每个故事增量价值，且不破坏既有故事；**未齐不得切生产 `/`**

### 多人并行策略

1. 团队共同完成准备 + 基础能力
2. 基础能力完成后：
   - 开发者 A：US1 首页
   - 开发者 B：US5 固定页
   - 开发者 C：US3 文章管道（可与 US5 并行，US2 在固定页后收口）
3. 切流由一人在全量验收后执行 US7

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- [Story] 标签将任务映射到具体用户故事
- 规格无自动化测试要求，故不写契约/集成测试任务
- 开发期故事可独立对照；生产切流以 US1～US7 全部通过为门禁（FR-023、SC-010）
- 每完成一个任务或逻辑组即提交
- 避免：在 `website/` 原地改写、把临时目录写入宪章、为官网引入常驻 Node 进程
