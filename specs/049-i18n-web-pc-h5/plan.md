# 实现计划：官网、电脑端与移动端 H5 多语言（简体中文 / 英文）

**功能分支**: `049-i18n-web-pc-h5` | **日期**: 2026-12-30 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/049-i18n-web-pc-h5/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

为官网（`website/`）、电脑端（`frontend/`，含管理后台）、移动端 H5（`mobile-h5/`）提供简体中文 `zh-CN` 与英文 `en-US` 双语能力，并由后端（`server/`）按请求语言返回提示与账本助手回答。英文品牌名为 **PayNote**。

1. **语言判定与同步**：三端同源共享 `localStorage` 键 `bill_locale`。优先级为：地址显式语言（官网 `/en/`、电脑端与 H5 的 `?lang=`）→ `bill_locale` → 浏览器首选语言（`zh*` 为中文，其余为英文）。退出登录只清 `sessionStorage`，`bill_locale` 天然保留。
2. **官网**：Next.js 16.5.3 静态导出。用 Route Groups 拆成两个根布局：`app/(zh)/` 输出 `<html lang="zh-CN">`，`app/(en)/en/` 输出 `<html lang="en">`。帮助文章拆到 `content/help/zh/` 与 `content/help/en/`。补齐 `hreflang`、`og:locale`、JSON-LD `inLanguage`、双语站点地图、顶栏语言切换与中文页的浏览器端自动跳转。
3. **电脑端**：接入 `i18next` + `react-i18next`，按模块拆命名空间；联动两处 antd `ConfigProvider`、`dayjs.locale`、`document.documentElement.lang`、`document.title`、ECharts 与数字格式；顶栏与登录页加语言切换。
4. **移动端 H5**：同样接入 `i18next` + `react-i18next`，联动 `antd-mobile` 语言包；「我的」页与登录页右上角加语言切换。
5. **后端**：CORS 放行 `Accept-Language`；新增请求语言判定；校验与业务错误提示按语言返回；账本助手与年度回顾按语言生成；历史分组新增 `groupKey`。数据库增量新增分类英文名 `name_en`。未带语言信息时一律中文，微信小程序零影响。
6. **解耦**：资产类型判断改用类型标识；助手分组判断改用 `groupKey`；年度洞察名称改用结构化字段；预置分类英文名由数据库 `name_en` 统一提供，前端英文显示 `nameEn || name`。

文档编写期间保持 `dev` 分支，不切换分支，不改 `.specify/feature.json`；不改 `deploy/nginx-linux.conf` 与 `server/server.zip`。

## 技术上下文

**语言/版本**: TypeScript；React 19；Node.js 后端（Koa 2）。

**主要依赖**:

- 官网：`next@16.5.3`（`output: 'export'`、`trailingSlash: true`），不新增依赖。
- 电脑端：`vite@^8`、`react@^19.2.0`、`antd@^6.7.4`、`@tanstack/react-router@1.171.0`、`dayjs@^1.11.23`、`echarts@^6.1.0`、`markstream-react@^2.0.41`；新增 `i18next`、`react-i18next`。
- 移动端 H5：`vite@^6.1.0`、`react@^19.0.0`、`antd-mobile@^5.43.0`、`react-router@^8.5.5`、`dayjs`、`echarts`、`markstream-react@^2.0.42`；新增 `i18next`、`react-i18next`。`antd-mobile` 自带 `antd-mobile/es/locales/zh-CN` 与 `en-US`。
- 后端：不新增依赖，`Accept-Language` 解析自行实现。

**存储**: 浏览器 `localStorage` 键 `bill_locale`。PostgreSQL 通过一次可回滚的 Drizzle 增量迁移，为 4 张分类表新增可空列 `name_en` 并回填。

**测试**: 后端 `pnpm typecheck`、`pnpm build` 与既有 `server/test` 测试，新增语言判定、提示翻译、分类迁移回填、改名与管理后台单测；前端与官网以构建、类型检查和手工逐页走查为准。

**目标平台**: 官网 `/`、电脑端 `/pc/`、移动端 H5 `/mobile/`；后端 `/api/v1`。

**项目类型**: 多端存量仓库增量。

**性能目标**: 语言判定为纯内存计算；语言包体积可控，首屏无明显变慢。

**约束**: 向后兼容；数据库只新增可空列 `name_en`，不修改既有 `name`；不改小程序；不改 Nginx；标识符英文、注释与文档中文；不提交密钥。

**规模/范围**: 官网约 1.5 万中文字（含 8 篇帮助文章）需翻译；电脑端约 74 个文件含中文；移动端 H5 约 70 个文件含中文（25 个视图、16 个组件）；后端需翻译的提示覆盖校验、登录、账本、记账、预算、计划、资产、概览、助手与管理后台。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.14.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只增加语言能力，不改变业务流程；中文体验与不能动的行为已在规格写明。 | 通过。中文为默认回退，语言包与判定逻辑为增量文件。 |
| II. 多端边界不可混用 | 通过。规格点名官网、电脑端、移动端 H5 与后端；小程序明确不做。 | 通过。各端语言包落在各自目录，不新建跨端共享包；官网只做公开内容翻译。 |
| III. 账本隔离与记账权限 | 通过。分类写入沿用现有权限规则。 | 通过。语言切换不写回数据库；分类改名在原有事务中同步清空英文名，沿用现有账本隔离与创建者权限；默认分类仅管理员可维护。 |
| IV. 公开契约向后兼容 | 通过。只新增可选请求头与可选字段，响应只新增字段。 | 通过。`{ data, message, retCode }` 不变；分类响应新增 `nameEn`，保留 `name`；分组新增 `groupKey`，保留 `label`；官网中文地址不变，新增 `/en/`。 |
| V. 密钥与部署约束 | 通过。不新增环境变量与密钥；不改 Nginx。数据库变更提供正向与反向迁移。 | 通过。文档中文、标识符英文；需求用语使用「必须 / 不得 / 应当 / 可以」。 |
| 技术栈落点 | 通过。改动分别落在 `website/`、`frontend/src/`、`mobile-h5/src/`、`server/`。 | 通过。后端语言判定放在 `server/http/`，提示翻译放在各领域模块或 `server/http/` 公共位置。 |

无未通过的门禁。宪章不必升版。

### 设计后复核

- 官网 Route Groups 拆分后，`app/not-found.tsx`、`robots.ts`、`sitemap.ts` 仍位于 `app/` 根；静态导出的 404 页面保持现状。
- `localStorage` 读取必须包在 `try/catch` 中，隐私模式或禁用存储时回退浏览器语言。
- 官网自动跳转只在客户端执行，且排除爬虫，避免影响中文页面收录。
- 宪章要求数据库变更必须可回滚：新增 `name_en` 迁移同时提供反向 SQL；优先采用保留新列的应用层回滚。
- 后端错误提示翻译采用「中文原文 → 英文」映射并在统一出口处替换，避免逐个修改数百处抛错位置；未命中映射时原样返回中文。

## 项目结构

### 文档（本功能）

```text
specs/049-i18n-web-pc-h5/
├── spec.md                  # 功能规格
├── plan.md                  # 本文件
├── tasks.md                 # 任务列表
└── contracts/
    └── i18n.md              # 多语言契约（存储、请求头、URL、命名空间、术语表）
```

### 源码（仓库根）

```text
website/
├── app/
│   ├── layout.tsx                       # 删除：迁移到 (zh)/layout.tsx
│   ├── page.tsx                         # 删除：迁移到 (zh)/page.tsx
│   ├── (zh)/                            # 新增：中文根布局与现有页面
│   │   ├── layout.tsx                   # <html lang="zh-CN">
│   │   ├── page.tsx
│   │   ├── features/ scenarios/ help/ about/ privacy/ terms/
│   │   └── ...
│   ├── (en)/en/                         # 新增：英文根布局与平行页面
│   │   ├── layout.tsx                   # <html lang="en">
│   │   ├── page.tsx
│   │   ├── features/ scenarios/ help/ about/ privacy/ terms/
│   │   └── ...
│   ├── not-found.tsx                    # 保持
│   └── sitemap.ts                       # 修改：加入英文地址与 alternates
├── components/
│   ├── SiteHeader.tsx                   # 修改：按语言渲染导航与语言切换
│   ├── SiteFooter.tsx                   # 修改：按语言渲染
│   ├── LanguageSwitcher.tsx             # 新增
│   └── LocaleAutoRedirect.tsx           # 新增：中文页浏览器端自动跳转
├── content/help/
│   ├── zh/                              # 迁移：原 content/help/*.md
│   └── en/                              # 新增：8 篇英文文章
└── lib/
    ├── articles.ts                      # 修改：按语言读取目录
    ├── i18n.ts                          # 新增：语言类型、路径换算、hreflang
    ├── navigation.ts / site-pages.ts / seo-meta.ts / features-data.ts
    ├── home-faq.ts / scenarios-data.ts / page-metadata.ts / json-ld.ts   # 修改：按语言取值

frontend/
├── package.json                         # 修改：新增 i18next、react-i18next
└── src/
    ├── i18n/
    │   ├── index.ts                     # 新增：初始化、判定、切换、联动
    │   ├── locale.ts                    # 新增：bill_locale 读写与优先级判定
    │   ├── preset-catalog.ts            # 新增：英文显示 nameEn || name
    │   └── locales/{zh-CN,en-US}/*.json # 新增：11 个命名空间
    ├── main.tsx                         # 修改：ConfigProvider 语言联动
    ├── api/http.ts                      # 修改：附带 Accept-Language
    ├── components/AppHeader.tsx         # 修改：语言切换
    ├── routes/login.tsx                 # 修改：语言切换
    ├── components/assistant/use-assistant-chat.ts   # 修改：groupKey、locale
    ├── components/asset/AssetOverview.tsx           # 修改：按 type 判断固定资产
    ├── components/annual/annual-helpers.ts          # 修改：洞察名称不再解析中文引号
    ├── components/admin/CatalogDefaultsPanel.tsx    # 修改：查看、新增、编辑 nameEn
    └── api/admin.ts                     # 修改：默认分类接口支持 nameEn

mobile-h5/
├── package.json                         # 修改：新增 i18next、react-i18next
└── src/
    ├── i18n/                            # 新增：与电脑端同构
    ├── main.tsx                         # 修改：antd-mobile ConfigProvider 语言联动
    ├── api/http.ts                      # 修改：附带 Accept-Language
    ├── components/assistant/chat-fetch.ts           # 修改：附带 Accept-Language
    ├── components/assistant/use-assistant-chat.ts   # 修改：groupKey、locale
    ├── utils/asset-format.ts            # 修改：按 type 判断固定资产
    ├── views/mine/MineView.tsx          # 修改：语言设置
    └── views/login/LoginView.tsx        # 修改：右上角语言切换

server/
├── app.ts                               # 修改：CORS allowHeaders 加 Accept-Language；错误出口翻译
├── http/locale.ts                       # 新增：请求语言判定
├── http/messages.ts                     # 新增：中文提示 → 英文映射
├── modules/ai/chat-store.ts             # 修改：分组新增 groupKey
├── modules/ai/chat-service.ts           # 修改：按语言回答
├── modules/ai/agent-runtime.ts          # 修改：提示词加入回答语言要求
├── modules/ai/intent-gate.ts            # 修改：拒答文案双语
├── modules/ai/narrative-service.ts      # 修改：年度回顾按语言生成
├── database/schema/catalog-defaults.ts  # 修改：catalog_defaults 增加 nameEn
├── database/schema/catalog.ts           # 修改：三张账本分类表增加 nameEn
├── database/migrations/0004_catalog_name_en.sql       # 新增：加列与回填
├── database/migrations/0004_catalog_name_en.down.sql  # 新增：删除新增列
├── database/migrations/meta/_journal.json # 修改：登记迁移
├── database/initDatas.ts                # 修改：31 条预置数据增加 nameEn
├── database/seed-catalog.ts             # 修改：空表写入 nameEn
├── modules/bill/service.ts              # 修改：新建账本复制 name 与 name_en
├── modules/catalog/service.ts           # 修改：返回 nameEn；改名清空
├── modules/admin/catalog-defaults-service.ts # 修改：默认分类维护 nameEn
├── test/modules/catalog-name-en.test.ts # 新增：迁移、种子、复制、改名与管理接口
└── test/http/locale.test.ts             # 新增

miniapp/                                 # 不改
deploy/nginx-linux.conf                  # 不改
```

**结构决策**: 沿用各端独立维护的现状，不新建共享包；电脑端与移动端 H5 的 `i18n/` 目录结构保持一致，便于对照维护。

## 设计

### 1. 整体架构

```mermaid
flowchart TB
    subgraph Browser["同一域名浏览器"]
        LS["localStorage: bill_locale<br/>zh-CN | en-US（退出登录不清除）"]
        NAV["navigator.languages / navigator.language"]
    end

    subgraph Website["官网 website/  站点根 /"]
        W1["中文页面 / /features/ ...<br/>(zh) 根布局 lang=zh-CN"]
        W2["英文页面 /en/ /en/features/ ...<br/>(en) 根布局 lang=en"]
        W3["LocaleAutoRedirect：无 bill_locale 且非中文浏览器且非爬虫 → /en/..."]
        W4["LanguageSwitcher：写 bill_locale 并跳对应语言页"]
    end

    subgraph PC["电脑端 frontend/  /pc/"]
        P1["i18next + react-i18next<br/>11 个命名空间"]
        P2["antd ConfigProvider ×2 + dayjs + html lang + title"]
        P3["顶栏 / 登录页语言切换"]
    end

    subgraph H5["移动端 H5 mobile-h5/  /mobile/"]
        H1["i18next + react-i18next"]
        H2["antd-mobile ConfigProvider 语言包"]
        H3["我的页 / 登录页右上角语言切换"]
    end

    subgraph Server["后端 server/  /api/v1"]
        S1["resolveLocale：body.locale > Accept-Language > zh-CN"]
        S2["错误与校验提示按语言返回"]
        S3["账本助手 / 年度回顾按语言生成"]
        S4["会话分组 label + groupKey"]
        S5["分类 name + nameEn<br/>管理后台维护默认分类"]
    end

    DB[("PostgreSQL<br/>catalog_defaults / bill_cost_types /<br/>bill_income_types / bill_pay_methods<br/>name_en")]

    Mini["微信小程序 miniapp/<br/>不带语言信息 → 始终中文"]

    W4 --> LS
    P3 --> LS
    H3 --> LS
    LS --> W1
    LS --> P1
    LS --> H1
    NAV -.->|无保存值时| W3
    NAV -.->|无保存值时| P1
    NAV -.->|无保存值时| H1
    W1 --> W3
    W3 --> W2
    W2 -->|"登录 / 立即开始 → /pc/login（共享 bill_locale）"| P3
    P1 -->|"Accept-Language: en-US"| S1
    H1 -->|"Accept-Language: en-US"| S1
    Mini -->|"无 Accept-Language"| S1
    S1 --> S2
    S1 --> S3
    S1 --> S4
    S1 --> S5
    S5 <--> DB
```

### 2. 语言判定与同步

三端实现同一套判定函数（各自目录内维护一份，逻辑一致）：

1. 读取地址显式语言：官网路径以 `/en` 开头（或等于 `/en`）为 `en-US`，其余官网路径为 `zh-CN`；电脑端与 H5 读取 `?lang=`，值为 `en`、`en-US` 时为 `en-US`，值为 `zh`、`zh-CN` 时为 `zh-CN`，并写入 `bill_locale`。
2. 否则读取 `bill_locale`，值为 `zh-CN` 或 `en-US` 时采用。
3. 否则取 `navigator.languages[0] || navigator.language`，小写后以 `zh` 开头为 `zh-CN`，其余为 `en-US`；取不到时为 `zh-CN`。

切换语言时写入 `bill_locale`，更新 i18next 语言并触发联动。监听 `storage` 事件，同源其他标签页修改 `bill_locale` 后同步切换。

官网特殊规则：官网语言由路径决定，`bill_locale` 只用于自动跳转判断与跳转 PC 时的衔接。中文页面挂载 `LocaleAutoRedirect`，满足规格 FR-006 的全部条件时 `location.replace` 到对应 `/en/...` 路径（保留查询串与锚点）。爬虫判断按 `navigator.userAgent` 匹配常见标识（如 `bot`、`spider`、`crawl`、`slurp`、`bingpreview`、`facebookexternalhit`）。

官网英文页的登录入口保持 `/pc/login`，由于同源共享 `bill_locale`，用户在英文官网切换或自动进入英文后，`bill_locale` 已是 `en-US`，登录页即为英文；为稳妥起见英文官网的登录链接可以附带 `?lang=en`。

### 3. 官网方案（`website/`）

- **双根布局**：删除 `app/layout.tsx`，新建 `app/(zh)/layout.tsx`（`<html lang="zh-CN">`）与 `app/(en)/en/layout.tsx`（`<html lang="en">`）。现有页面目录整体移入 `app/(zh)/`，URL 不变；`app/(en)/en/` 下建立平行页面。`not-found.tsx` 保留在 `app/`。
- **内容按语言组织**：`lib/` 下的数据文件改为按语言导出，或新增英文数据文件；帮助文章迁移到 `content/help/zh/`，英文文章放 `content/help/en/`，`articles.ts` 按语言读取。
- **SEO**：`page-metadata.ts` 接收语言参数，输出 `alternates.languages`（`zh-CN`、`en`、`x-default`）、`openGraph.locale`（`zh_CN` / `en_US`）与 `alternateLocale`；JSON-LD 增加或修改 `inLanguage`；`sitemap.ts` 输出中英文地址。
- **内链**：英文页面中的站内链接统一加 `/en` 前缀；英文 Markdown 文章渲染后的站内链接同样改写，外链与 `/pc/`、`/mobile/` 链接不加前缀。
- **品牌**：英文页面品牌名 PayNote，中文页面保持「记亿由薪」。
- **Nginx**：现有 `location /` 使用 `root /var/www/bill/www` 与 `try_files $uri $uri/ $uri.html /404.html`，`/en/features/` 会命中 `/en/features/index.html`，无需修改。

### 4. 后端方案（`server/`）

- **CORS**：`server/app.ts` 中 `allowHeaders` 由 `['Content-Type', 'Authorization', 'Accept']` 增加 `'Accept-Language'`。
- **语言判定**：新增 `server/http/locale.ts`，导出 `resolveLocale(ctx)` 与类型 `Locale = 'zh-CN' | 'en-US'`。规则见契约。结果写入 `ctx.state.locale`，供路由与服务读取。
- **提示翻译**：新增 `server/http/messages.ts`，维护中文提示到英文的映射（含带变量的模板，如「问题不能超过 2000 字」）。在统一响应出口或错误处理处，当 `ctx.state.locale === 'en-US'` 且 `message` 为字符串时替换为英文；未命中时保留中文。`VALIDATION_MSG` 与各模块业务提示都经此出口返回。
- **账本助手**：`chat-service.ts` / `agent-runtime.ts` 根据请求语言在系统提示中加入「请用英文回答」或保持中文；`intent-gate.ts` 的固定拒答文案与额度、未配置等错误说明提供英文版本；`narrative-service.ts` 的年度回顾按语言生成。
- **历史分组**：`chat-store.ts` 的 `groupSessions` 返回 `{ label, groupKey, sessions }`，`groupKey` 取 `today`、`yesterday`、`last7d`、`last30d`；`label` 保持中文。
- **资产与年度**：资产分组已返回类型标识 `type`（如 `steady`），无需改后端；年度洞察若已有 `segments` 与 `evidence`，前端优先使用结构化字段，必要时后端在洞察项中补充名称字段（只新增字段）。

### 4.1 预置分类数据库迁移与管理后台

详细契约见 [contracts/i18n.md](./contracts/i18n.md) 第 5 节。

1. **Drizzle 结构**：在 `server/database/schema/catalog-defaults.ts` 的 `catalog_defaults`，以及 `server/database/schema/catalog.ts` 的 `bill_cost_types`、`bill_income_types`、`bill_pay_methods` 中新增 `nameEn: varchar('name_en', { length: 64 }).default(null)`，即数据库列 `name_en varchar(64) DEFAULT NULL`。同步更新 `server/types/entities.ts` 与相关模块类型。
2. **迁移与回填**：沿用 `0002`、`0003` 的手写增量迁移方式，新增 `server/database/migrations/0004_catalog_name_en.sql`、`0004_catalog_name_en.down.sql`，并在 `meta/_journal.json` 登记。迁移使用 `ADD COLUMN IF NOT EXISTS`，回填只更新 `name_en IS NULL` 且种类、编号、原始中文默认名全部匹配的行；现有 `runMigrations` 逐条执行语句，不自动包裹事务，因此这样写便于中断后恢复。31 条数据以契约第 5 节为准。
3. **启动顺序**：沿用 `server/database/index.ts` 的 `connectDB()`，先执行迁移，再执行 `seedCatalogDefaults()`。全新数据库由种子写入 31 条中英文名；存量数据库由迁移回填。种子仍只在 `catalog_defaults` 为空时写入。
4. **新建账本**：当前 `createBill()` 直接复制 `initDatas.ts`，管理后台对默认分类的修改实际不会进入新账本。本期恢复为读取 `listActiveCatalogDefaults()`，同时复制 `name` 与 `name_en`，使管理后台维护的中英文默认名对之后新建的账本生效。发布前核对该表内容，确认管理员现有配置符合预期。
5. **改名**：`editCostType()` 与 `editIncomeType()` 在实际改名时，于同一事务写入 `nameEn: null`；未变化的名称、显隐切换和软删除不清空英文名。权限不变。
6. **派生数据**：`transactions` 与 `bill_budget_details` 不新增列。流水、预算、概览、年度报告按账本和分类 ID 批量关联分类表（含软删除分类），返回附加英文名字段；账本助手英文回答使用数据库中的 `name_en`。
7. **管理后台**：`server/modules/admin/catalog-defaults-service.ts`、`router.ts`、`schema.ts`、`types.ts` 支持 `nameEn` 的查询、新增和编辑；电脑端 `frontend/src/api/admin.ts` 与 `frontend/src/components/admin/CatalogDefaultsPanel.tsx` 并列展示和编辑中英文名。
8. **发布与回滚**：发布前用 `pg_dump` 备份数据库；先部署新版后端完成迁移，再发布电脑端与移动端 H5。
   - 首选回滚：回退前后端代码，保留 `name_en` 列。旧版本插入时不指定该列，数据库默认为 `NULL`；旧版本查询显式字段不受影响。
   - 若代码回滚期间旧版后端新建了账本或改了分类名，重新升级新版前需核对：新建分类的 `name_en` 为 `NULL` 时按 `name` 显示；旧版改名可能残留旧英文名，应按操作日志修正，修正后只更新 `name_en`。
   - 彻底撤销数据库变更：仅当该迁移仍是最近一次迁移时，先停止服务并导出四张表的 `name_en`（包括管理员编辑过的英文名），再执行 `server/database/rollback-latest.ts` 中的 `rollbackLatest()`，运行反向 SQL 删除四列。`rollback-latest.ts` 会写入 `hold.json`，之后需设置 `MIGRATE_FORWARD=1` 启动才会重新执行该迁移。必要时可从备份恢复。

### 5. 电脑端方案（`frontend/`）

- 初始化 `i18next`，`fallbackLng: 'zh-CN'`，`supportedLngs: ['zh-CN', 'en-US']`，命名空间：`common`、`auth`、`bill`、`record`、`overview`、`annual`、`budget`、`plan`、`asset`、`assistant`、`admin`。
- `main.tsx` 中根节点 `<ConfigProvider locale={zhCN}>` 与 `ConfigProvider.config({ holderRender })` 中的 `<ConfigProvider locale={zhCN}>` 都改为按当前语言取 `antd/locale/zh_CN` 或 `antd/locale/en_US`；语言变化时重新执行 `ConfigProvider.config`。
- `dayjs.locale` 在 `zh-cn` 与 `en` 间切换；`document.documentElement.lang` 设为 `zh-CN` 或 `en`；`document.title` 为「记亿由薪」或「PayNote」。
- `toLocaleString('zh-CN', ...)` 改为使用当前语言；ECharts 配置中的文字通过 `t()` 生成，语言变化时重新设置 option。
- `api/http.ts` 的请求钩子统一设置 `Accept-Language`；助手流式请求同样设置，并在请求体加入 `locale`。
- 顶栏 `AppHeader.tsx` 与 `routes/login.tsx` 增加语言切换。
- 管理后台 `components/admin/` 全部面板与 `labels.ts` 纳入 `admin` 命名空间。
- `frontend/src/i18n/preset-catalog.ts` 只提供通用展示函数：`en-US` 显示 `nameEn || name`，`zh-CN` 显示 `name`；`CatalogDefaultsPanel.tsx` 支持查看、新增和编辑英文默认名。

### 6. 移动端 H5 方案（`mobile-h5/`）

- 与电脑端同构的 `src/i18n/`，命名空间按 H5 页面划分（无管理后台）。
- `main.tsx` 的 `<ConfigProvider locale={zhCN}>` 按当前语言切换 `antd-mobile/es/locales/zh-CN` 与 `antd-mobile/es/locales/en-US`。
- `api/http.ts` 与 `components/assistant/chat-fetch.ts` 附带 `Accept-Language`。
- `views/mine/MineView.tsx` 增加语言设置项；`views/login/LoginView.tsx` 右上角增加语言切换。
- 复用电脑端整理的术语表；分类展示同样读取接口返回的 `nameEn`，不复制分类翻译表。

### 7. 中文强耦合解耦（5 处）

| # | 位置 | 现状 | 方案 |
|---|------|------|------|
| 1 | 预置分类名称 | 数据库保存中文默认名，账本创建者可改名 | `catalog_defaults`、`bill_cost_types`、`bill_income_types`、`bill_pay_methods` 新增可空 `name_en`；`en-US` 显示 `nameEn || name`，`zh-CN` 显示 `name`；账本分类改名时清空 `name_en` |
| 2 | `frontend/src/components/asset/AssetOverview.tsx`、`mobile-h5/src/utils/asset-format.ts` | 用 `item.typeName === '固定资产'` 查找固定资产分组，`TYPE_ORDER` 以中文名匹配 | 改用 `item.type === 'steady'` 等类型标识匹配与排序，显示名称再翻译 |
| 3 | `frontend/src/components/assistant/use-assistant-chat.ts`、`mobile-h5/src/components/assistant/use-assistant-chat.ts` | 用 `g.label === '今天'` 找到「今天」分组插入新会话 | 改用 `g.groupKey === 'today'`；兼容旧响应缺少 `groupKey` 时回退比较 `label` |
| 4 | `frontend/src/components/annual/annual-helpers.ts` | `insightName` 用正则从中文文案中提取「」内名称 | 优先使用洞察项的结构化名称或 `evidence` 字段；无法取得时再回退解析原文 |
| 5 | 请求语言 | 前端请求不带语言信息 | `api/http.ts` 与流式请求统一附带 `Accept-Language`，助手请求体附带 `locale` |

### 8. 术语与翻译一致性

- 先整理核心术语表（见契约），三端共用同一英文译法。
- 品牌：中文「记亿由薪」，英文「PayNote」。
- 翻译以准确、简洁为先；按钮使用动词或动词短语；避免机器翻译腔。
- 用户数据不翻译。

### 9. 分阶段实施计划

| 阶段 | 范围 | 产出 |
|------|------|------|
| 阶段 0 | 准备 | 确认分支与工作区、术语表、依赖安装 |
| 阶段 1 | 官网双语 | `/en/` 静态页面、SEO、帮助文章、语言切换与自动跳转 |
| 阶段 2 | 后端基础配合与解耦 | `name_en` 迁移与回填、种子、新建账本、改名清空、管理后台默认分类接口、分类响应字段；语言判定、CORS、提示翻译、助手与年度回顾双语、`groupKey` |
| 阶段 3 | 电脑端全量双语（含管理后台） | i18n 基础设施、全部页面翻译、基于 `nameEn` 的分类展示、管理后台默认分类中英文编辑、5 处解耦中的电脑端部分 |
| 阶段 4 | 移动端 H5 全量双语 | i18n 基础设施、全部页面翻译、基于 `nameEn` 的分类展示、H5 解耦 |
| 阶段 5 | 联调与回归验收 | 三端联动、分类中英文展示、英文走查、中文与小程序回归、构建、测试与迁移回滚验证 |

### 10. 风险与回滚

| 风险 | 影响 | 应对 |
|------|------|------|
| 官网拆分双根布局后中文页面路径或元数据变化 | 中文 SEO 受损 | 迁移后对比构建产物路径与 `<head>`；中文页面逐页核对 |
| 自动跳转误伤爬虫或中文用户 | 收录下降或用户困扰 | 仅在无 `bill_locale`、非中文浏览器、非爬虫时跳转；手动选中文后写入 `bill_locale` |
| 后端提示翻译映射遗漏 | 英文界面夹杂中文提示 | 回退中文，不返回空；按接口清单逐条核对高频提示 |
| 错误出口翻译影响响应结构 | 多端接口异常 | 只替换 `message` 字符串，保持结构；既有测试回归 |
| 英文文案过长导致布局溢出 | 视觉问题 | 走查桌面与 320px 宽屏幕，必要时调整样式 |
| 预置分类被用户或管理员改名 | 英文界面显示过时的英文名 | 账本分类实际改名时清空 `name_en`；管理后台改中文名且未显式提供 `nameEn` 时清空 |
| 迁移失败或新建账本改读 `catalog_defaults` | 后端启动失败，或新账本分类与原静态名单不同 | 发布前备份并在测试库验证全新库与存量库迁移；发布前核对 `catalog_defaults` 内容 |
| 工作区已有 `deploy/nginx-linux.conf` 改动与 `server/server.zip` | 误改或误提交 | 本切片不触碰这两个文件 |

**回滚**：首选回退代码并重新构建部署各端静态产物与后端，数据库保留可空的 `name_en` 列；需要彻底撤销时，按第 4.1 节执行反向迁移。任何回滚都不得修改既有 `name` 数据。浏览器中残留的 `bill_locale` 在旧版本中不被读取，无副作用。

## 复杂度跟踪

> 无宪章违规，无需填写。
