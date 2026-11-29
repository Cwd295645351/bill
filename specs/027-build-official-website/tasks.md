# 任务列表：官网建设（SEO 友好、简洁大气）

**输入**: `specs/027-build-official-website/` 下的设计文档

**前置条件**: plan.md（必须）、spec.md（用户故事必须）、research.md、data-model.md、contracts/

**测试**: 规格以手工验收为主（见 `quickstart.md`），本任务列表不强制自动化测试任务

**组织方式**: 按用户故事分组，以便每个故事可独立实现与测试

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无依赖）
- **[Story]**: 所属用户故事（如 US1、US2、US3）
- 描述中须含确切文件路径

## 路径约定

- 官网工程：`website/`
- 页面：`website/app/pages/`
- 组件：`website/app/components/`
- 布局：`website/app/layouts/`
- 内容：`website/content/`
- 静态资源：`website/public/`
- 配置：`website/nuxt.config.ts`

---

## 阶段 1：准备（共享基础设施）

**目的**: 初始化官网工程目录与基础配置，对齐 plan.md 结构

- [X] T001 在 `website/` 按 plan.md 补齐目录骨架：`website/app/pages/`、`website/app/components/`、`website/app/layouts/`、`website/content/`、`website/app/assets/`
- [X] T002 更新 `website/app/app.vue`，移除默认 `NuxtWelcome`，改为挂载 `NuxtLayout` + `NuxtPage`
- [X] T003 [P] 在 `website/nuxt.config.ts` 写入站点基础信息（站点名「记亿由薪」、`lang=zh-CN`、默认 meta 骨架），并配置公开运行时 `NUXT_PUBLIC_SITE_URL`（或等价字段）用于绝对 `canonical`
- [X] T004 [P] 在 `website/app/assets/css/tokens.css` 建立品牌 Design Token（对齐 `frontend/src/styles/ledger.scss` 的纸面色/墨色/主色语义）
- [X] T005 [P] 更新 `website/README.md`，补充本地启动、构建与验收入口说明（指向 `specs/027-build-official-website/quickstart.md`）

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 在任何用户故事开始前，完成布局、导航、内容模型与 SEO 基础设施

**⚠ 关键**: 本阶段完成前，不得开始用户故事实现

- [X] T006 创建默认布局 `website/app/layouts/default.vue`，包含语义化 `header` / `main` / `footer` 结构
- [X] T007 [P] 创建顶部导航组件 `website/app/components/SiteHeader.vue`，覆盖导航项：首页、功能、场景、帮助中心、关于、登录、立即开始（字段约束见 data-model：`label`/`targetPath`/`position=顶部`/`order`/`visible`）
- [X] T008 [P] 创建底部信息组件 `website/app/components/SiteFooter.vue`，覆盖隐私政策、用户协议、联系信息与版权区（`position=底部`）；联系信息首期使用占位文案「产品问题请优先通过登录后的产品内反馈渠道联系」
- [X] T009 [P] 创建转化按钮组件 `website/app/components/ConversionCta.vue`，支持「立即开始」「登录」两类入口；两者 `targetPath` 均固定为 `/pc/login`，并在邻近区域提供业务系统不可达时的友好提示文案
- [X] T010 建立页面元信息配置 `website/app/utils/site-pages.ts`，定义 `SitePage` 实体字段：`id`/`slug`/`type`/`title`/`description`/`canonical`/`status`/`updatedAt`（`status` 仅 `草稿|已发布`，与文章同名同义），并保证已发布页 `title+description` 唯一、`slug` 唯一；错误页 `status` 可发布但 `indexable=false` 且不进站点地图
- [X] T011 [P] 建立 SEO 元信息配置 `website/app/utils/seo-meta.ts`，定义 `SeoMeta` 字段：`pageId`/`ogTitle`/`ogDescription`/`robotsPolicy`/`indexable`（公开页默认 `indexable=true`）
- [X] T012 [P] 建立导航与转化配置 `website/app/utils/navigation.ts`，集中管理 `NavigationItem` 与 `ConversionEntry`；所有转化入口 `targetPath` 统一为 `/pc/login`
- [X] T013 创建可复用 SEO 组合函数 `website/app/composables/usePageSeo.ts`，统一注入 `title`/`description`/`canonical`/`og` 与可索引策略
- [X] T014 配置 `website/public/robots.txt`，明确允许抓取公开页面，并指向站点地图路径
- [X] T015 在 `website/nuxt.config.ts` 配置站点地图生成能力（骨架），排除错误页；首期固定公开页与文章页的覆盖校验分别由 T034 / T046 完成
- [X] T016 创建错误引导页 `website/app/error.vue`，提供返回首页与核心公开页链接（满足 FR-015）

**检查点**: 基础就绪——布局、导航、SEO 工具、抓取入口可用，此后可并行开始用户故事实现

---

## 阶段 3：用户故事 1 - 访客快速理解产品并开始使用（优先级：P1）⚡ MVP

**目标**: 访客在不登录情况下，从首页理解产品价值并进入业务系统

**独立测试**: 全新浏览器访问 `/`，完成「看懂定位 → 浏览功能摘要 → 点击立即开始/登录」路径

### 用户故事 1 的实现

- [X] T017 [P] [US1] 创建首页 `website/app/pages/index.vue`，首屏展示产品名「记亿由薪」、价值主张与核心行动按钮
- [X] T018 [P] [US1] 创建首页区块组件 `website/app/components/home/HeroSection.vue`（品牌 + 副标题 + CTA）
- [X] T019 [P] [US1] 创建首页区块组件 `website/app/components/home/FeatureSummary.vue`（功能摘要）
- [X] T020 [P] [US1] 创建首页区块组件 `website/app/components/home/ScenarioPreview.vue`（适用场景）
- [X] T021 [P] [US1] 创建首页区块组件 `website/app/components/home/FaqSection.vue`（常见问题）
- [X] T022 [US1] 在 `website/app/pages/index.vue` 串联 Hero/功能摘要/场景/FAQ/收尾行动区，并在首屏与收尾区各挂载至少一个 `ConversionCta`
- [X] T023 [US1] 创建功能页 `website/app/pages/features.vue`，覆盖共享账本、收支记录、报表趋势、资产视角等核心能力说明
- [X] T024 [P] [US1] 创建场景页 `website/app/pages/scenarios.vue`，覆盖情侣/家庭/个人三类场景
- [X] T025 [P] [US1] 创建关于页 `website/app/pages/about.vue`，说明产品定位与目标用户
- [X] T026 [P] [US1] 创建隐私政策页 `website/app/pages/privacy.vue`
- [X] T027 [P] [US1] 创建用户协议页 `website/app/pages/terms.vue`
- [X] T028 [US1] 在 `website/app/utils/site-pages.ts` 为首页/功能/场景/关于/隐私/协议写入唯一 `title`/`description`/`canonical`，并在各页调用 `usePageSeo`
- [X] T029 [US1] 校验首页转化链路：`ConversionCta`「立即开始」「登录」均跳转 `/pc/login`，公开页不要求登录即可阅读；模拟业务系统不可达时页面仍可浏览并显示友好提示

**检查点**: 用户故事 1 可独立验收——首页转化闭环可用，核心公开页可访问

---

## 阶段 4：用户故事 2 - 搜索用户可通过结果页进入并获得完整信息（优先级：P1）

**目标**: 每个公开页具备唯一 SEO 元信息、语义结构与可抓取入口

**独立测试**: 抽查首页、功能页、场景页源码与浏览体验，核对标题/摘要/规范链接/语义标题层级

### 用户故事 2 的实现

- [X] T030 [US2] 完善 `website/app/composables/usePageSeo.ts`，确保输出唯一 `title`/`description`/`canonical` 与 `ogTitle`/`ogDescription`
- [X] T031 [P] [US2] 在 `website/app/pages/index.vue` 使用语义化分区（`header`/`section`/`h1`/`h2`），保证至少 1 个主标题与多个分节标题
- [X] T032 [P] [US2] 在 `website/app/pages/features.vue` 补齐语义标题层级与内部锚点/回流链接
- [X] T033 [P] [US2] 在 `website/app/pages/scenarios.vue` 补齐语义标题层级与到功能页/帮助中心的内部链接
- [X] T034 [US2] 校验（而非重写）`website/public/robots.txt` 与站点地图输出，确认覆盖 `/`、`/features`、`/scenarios`、`/help`、`/about`、`/privacy`、`/terms`，错误页不在地图中
- [X] T035 [US2] 在 `website/app/error.vue` 强化回流文案与链接，避免抓取死路
- [X] T036 [US2] 按 `contracts/seo-contract.md` 做页面源码抽检清单记录到 `specs/027-build-official-website/quickstart.md` 的验收备注区（可追加小节）

**检查点**: 用户故事 2 可独立验收——公开页可被发现、可被理解、结构清晰

---

## 阶段 5：用户故事 3 - 运营可持续发布内容并沉淀自然流量（优先级：P2）

**目标**: 建立可持续发布的文章体系，实现列表、详情、抓取发现与导流闭环

**独立测试**: 新增一篇文章后，验证列表可见、详情可访问、站点地图可发现、可回流到产品入口

### 用户故事 3 的实现

- [X] T037 [US3] 在 `website/package.json` 与 `website/nuxt.config.ts` 接入内容模块能力（用于 `website/content/` 文章管理）
- [X] T038 [US3] 建立文章内容约定 `website/content/help/`，文章 frontmatter 必须包含：`title`/`summary`/`category`/`publishedAt`/`status`（`status` 仅 `草稿|已发布`），`author` 可选
- [X] T039 [P] [US3] 新增已发布文章 `website/content/help/family-shared-ledger.md`（主题：家庭共享账本）
- [X] T040 [P] [US3] 新增已发布文章 `website/content/help/couple-budget.md`（主题：情侣共同记账）
- [X] T041 [P] [US3] 新增已发布文章 `website/content/help/yearly-review.md`（主题：年度收支复盘）
- [X] T042 [US3] 创建帮助中心列表页 `website/app/pages/help/index.vue`，仅展示 `status=已发布` 文章，并按 `publishedAt` 倒序
- [X] T043 [US3] 创建文章详情页 `website/app/pages/help/[slug].vue`，展示标题/摘要/正文/发布时间，未发布或未知 slug 进入错误引导
- [X] T044 [US3] 在 `website/app/pages/help/[slug].vue` 增加导流区：至少一个「进入产品」入口 + 至少一个「继续阅读/相关主题」入口
- [X] T045 [US3] 创建文章卡片组件 `website/app/components/content/ArticleCard.vue` 与相关推荐组件 `website/app/components/content/RelatedArticles.vue`
- [X] T046 [US3] 校验站点地图已包含至少 3 篇已发布文章详情路径，并确认草稿文章不可发现（对齐 `contracts/seo-contract.md` 与 `contracts/content-contract.md`）
- [X] T047 [US3] 为帮助列表与至少 3 篇文章详情写入唯一 SEO 元信息（`website/app/utils/site-pages.ts` + 页面内 `usePageSeo`）

**检查点**: 用户故事 3 可独立验收——内容可发布、可列表、可详情、可抓取、可导流

---

## 阶段 6：用户故事 4 - 品牌风格统一且简洁大气（优先级：P2）

**目标**: 全站视觉与排版统一，桌面端与移动端均保持清晰可读

**独立测试**: 抽查首页、功能页、场景页、帮助页在常见桌面与移动分辨率下的一致性

### 用户故事 4 的实现

- [X] T048 [US4] 扩展 `website/app/assets/css/tokens.css` 与全局样式入口，统一色彩、字号、间距、圆角、行高（留白充足、色彩克制）
- [X] T049 [P] [US4] 统一 `website/app/components/SiteHeader.vue` 与 `website/app/components/SiteFooter.vue` 的桌面/移动响应式布局
- [X] T050 [P] [US4] 优化 `website/app/components/ConversionCta.vue` 与首页区块组件的按钮触控尺寸与可读性
- [X] T051 [US4] 为 `website/app/pages/index.vue`、`features.vue`、`scenarios.vue`、`help/index.vue` 调整信息密度，避免大段难读文本与强干扰元素
- [X] T052 [US4] 在 `website/public/` 补充必要品牌静态资源（favicon/og 图等），并在 `website/nuxt.config.ts` 引用
- [X] T053 [US4] 完成桌面端与移动端各不少于 5 个页面的视觉抽检，记录结果到 `specs/027-build-official-website/quickstart.md`

**检查点**: 用户故事 4 可独立验收——风格统一、移动可读、行动入口可见

---

## 阶段 7：打磨与横切

**目的**: 跨故事验收、部署衔接与业务回归

- [X] T054 [P] 按 `specs/027-build-official-website/quickstart.md` 完整走通可访问/SEO/内容导流验收
- [X] T055 [P] 补充部署说明到 `website/README.md`（官网根路径与现有 `/pc/` 业务系统并存，并说明 `NUXT_PUBLIC_SITE_URL`）
- [X] T056 核对 `deploy/nginx.conf`（及必要时 `deploy/nginx-linux.conf`）是否需要增加官网静态/反代规则，并记录变更点；不得破坏 `/pc/`、`/mobile/`、`/api`
- [X] T057 从官网 CTA（`/pc/login`）跳转到现有业务系统后，回归验证登录、账本查看、记账主流程可用性（满足 SC-006）
- [X] T058 全站文案终检：简体中文、产品名与语气一致，消除页面间冲突定位
- [X] T059 最终核对：首期 8 类页面 + 至少 3 篇文章均已发布可访问，且无登录门槛
- [X] T060 完成站点地图可读取验收，并在上线后 7 天内完成一次搜索资源提交（或等价记录），结果写入 `specs/027-build-official-website/quickstart.md` 验收备注（满足 SC-003）

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞**全部用户故事
- **用户故事（阶段 3–6）**: 均依赖基础能力完成
  - US1（P1）与 US2（P1）建议串行：先转化闭环，再强化 SEO
  - US3 / US4（P2）可在 US1 完成后并行
- **打磨（阶段 7）**: 依赖所需用户故事均已完成

### 用户故事依赖

- **用户故事 1（P1）**: 基础能力完成后即可开始——不依赖其他故事（MVP）
- **用户故事 2（P1）**: 依赖 US1 页面存在以便补齐语义与 SEO；可独立验收 SEO 质量
- **用户故事 3（P2）**: 依赖基础 SEO/布局能力；不依赖 US4
- **用户故事 4（P2）**: 依赖已有页面与组件；可与 US3 并行打磨视觉

### 每个用户故事内部

- 先配置/模型（utils）后页面
- 先页面骨架后组件细化
- 先核心转化/内容后 SEO/视觉打磨
- 本故事完成后再进入下一优先级（或按并行策略推进）

### 并行机会

- 准备阶段：T003 / T004 / T005 可并行
- 基础能力：T007 / T008 / T009 / T011 / T012 可并行
- US1：T017–T021、T024–T027 可并行
- US2：T031 / T032 / T033 可并行
- US3：T039 / T040 / T041 可并行
- US4：T049 / T050 可并行
- 打磨：T054 / T055 可并行

---

## 并行示例：用户故事 1

```bash
# 同时创建首页区块组件：
任务: "创建 HeroSection，路径 website/app/components/home/HeroSection.vue"
任务: "创建 FeatureSummary，路径 website/app/components/home/FeatureSummary.vue"
任务: "创建 ScenarioPreview，路径 website/app/components/home/ScenarioPreview.vue"
任务: "创建 FaqSection，路径 website/app/components/home/FaqSection.vue"

# 同时创建合规与关于页：
任务: "创建 about.vue，路径 website/app/pages/about.vue"
任务: "创建 privacy.vue，路径 website/app/pages/privacy.vue"
任务: "创建 terms.vue，路径 website/app/pages/terms.vue"
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1：准备
2. 完成阶段 2：基础能力（关键——阻塞全部故事）
3. 完成阶段 3：用户故事 1
4. **停下来验收**：独立测试用户故事 1（首页转化闭环）
5. 若就绪则可演示 MVP

### 增量交付

1. 准备 + 基础能力 → 基础就绪
2. US1 → 独立验收 → 演示（MVP）
3. US2 → SEO 基线验收
4. US3 → 内容体系验收
5. US4 → 视觉一致性验收
6. 打磨阶段做全链路回归与部署核对

### 多人并行策略

1. 团队共同完成准备 + 基础能力
2. 基础能力完成后：
   - 开发者 A：用户故事 1
   - 开发者 B：用户故事 2（在 US1 页面初版后切入）
   - 开发者 C：用户故事 3 / 4
3. 各故事独立完成并在打磨阶段集成验收

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- [Story] 标签将任务映射到具体用户故事，便于追溯
- 每个用户故事应可独立完成与测试
- 每完成一个任务或逻辑组即提交
- 可在任一检查点停下独立验收故事
- 不得改动 `frontend/`、`server/`、`mobile-h5/`、`miniapp/` 的业务权限与数据行为（除非部署配置确需兼容官网入口）
- 宪章 3.7.0：官网端为 `website/`，只做公开内容与导流，转化统一 `/pc/login`

## 阶段 8：Convergence

**目的**: 对照规格/计划与当前代码，补齐收敛缺口（由 /speckit-converge 追加）

- [X] T061 在转化入口邻近补齐「业务/登录页短时不可达」说明能力：保持入口可见且整页可浏览，采用非常驻、非恐吓式交互（例如跳转失败提示或仅在错误回流场景展示），文案对齐边界情况要求；涉及 `website/app/components/ConversionCta.vue` 与相关挂载页 per 边界情况 (missing)
- [X] T062 修正页面 `title` 与 `titleTemplate` 叠加导致的品牌名重复（如「… · 记亿由薪 · 记亿由薪」），统一 `website/nuxt.config.ts` 与 `website/app/composables/usePageSeo.ts` / `website/app/utils/site-pages.ts` 的标题策略 per FR-004 (partial)
- [X] T063 强化持续发布文章的可发现性：避免仅硬编码 3 条帮助路由；让已发布文章在 `pnpm generate` 后自动进入预渲染与站点地图（可改为内容集合驱动或可靠 crawl 配置），涉及 `website/nuxt.config.ts` per FR-008 (partial)
- [X] T064 复核并处理未请求的测试草稿 `website/content/help/draft-example.md`（上线前移除，或确认永不进入已发布列表与站点地图） per unrequested (unrequested)

