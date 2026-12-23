# 实现计划：官网全量行为对等替换

**功能分支**: `044-website-to-next` | **日期**: 2026-12-23 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/044-website-to-next/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

把现行官网按冻结快照做全量对等替换：同一站点根路径、同一公开内容、同一搜索可见信息、同一转化路径、同一视觉层次。开发期在 `website-next/` 用 Next.js 16 + React 19 重写；生产继续静态导出，构建产物挂 `/`。全量验收通过后覆盖 `website/`。公开路径、尾斜杠规范链接、帮助 Markdown、页脚备案注入、转化入口 `/pc/login` 必须与现网一致。主要公开页的版式分区、间距节奏和视觉层次须与现网基本一致。

不改电脑网页、手机网页、小程序与后端契约。未齐之前不得切生产根路径。

技术路径见 [research.md](./research.md)；公开对象见 [data-model.md](./data-model.md)；路由、SEO、内容与界面合同见 [contracts/](./contracts/)；验收见 [quickstart.md](./quickstart.md)。

## 技术上下文

**语言/版本**: TypeScript。开发期 `website-next/` 为 Next.js 16.5 + React 19 + App Router；切流后规范目录仍为 `website/`。Node.js >= 24，pnpm >= 11。

**主要依赖**: next、react、react-dom。Markdown 用文件系统读取 frontmatter 并渲染正文。不引入 Ant Design、Nuxt、`@nuxt/content`、better-sqlite3。

**存储**: 不改 PostgreSQL / Redis。帮助文章继续以仓库内 Markdown 为内容源。站点根 URL、备案号、联系邮箱只来自部署环境变量。

**测试**: 无新测试框架。静态构建 + 页面源码抽检 + 按 [quickstart.md](./quickstart.md) 对照冻结快照做浏览器验收。

**目标平台**: 公开 Web（桌面端 + 移动端浏览器）。生产路径站点根 `/`。开发端口 3000。

**项目类型**: monorepo 增量。主改官网客户端；切流时同步宪章已完成的栈表述、官网 README、部署说明与 Nginx 注释中的产物路径。

**性能目标**: 不低于现行官网的日常访问体验。首页与文章在正常网络下可在可感知的短时间内读到正文；失败有可读说明。不另立新的毫秒级指标。

**约束**: 全量对等后才切流；冻结 Nuxt 快照（紧急线上修复除外）；生产静态导出，禁止常驻官网 Node 进程；公开页首屏须含标题、摘要与正文；尾斜杠规范链接不变；密钥与备案号不进源码；规格与注释用简体中文。

**规模/范围**: 现网 7 个固定公开页 + 帮助中心文章（当前不少于 8 篇已发布）+ 未找到页 + robots.txt + sitemap.xml。含导航、页脚、转化提示与视觉对照。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.14.0，2026-12-23 已修订）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。规格只描述这一次替换的行为对等与不能动的现网习惯。 | 通过。不借机改信息架构，不补历史规格。 |
| II. 多端边界不可混用 | 通过。同一 `website/` 客户端的栈替换，不是新增一端。宪章 3.14.0 已将官网记为 Next.js（React），并允许切流前用临时目录对照。 | 通过。源码开发期落在 `website-next/`，切流后回到 `website/` 并删除临时工程。临时目录名不进长期端表。 |
| III. 账本隔离与记账权限 | 通过。官网不处理账本读写，不改权限不变量。 | 通过。转化只外链 `/pc/login`。 |
| IV. 公开契约向后兼容 | 通过。站点根路径 `/` 与既有 `/pc/`、`/mobile/`、`/api` 不变；生产仍静态托管。 | 通过。契约只复述既有公开路径、SEO 与内容发布规则，不改业务接口。 |
| V. 密钥与部署约束 | 通过。备案号与邮箱不进源码；文档中文。 | 通过。部署仍走 `deploy/`，切流后更新构建产物路径说明。 |
| 技术栈落点 | 通过。官网规范落点仍是 `website/`；宪章已写明切流前可用临时目录对照。 | 通过。切流后落点恢复为 `website/`。 |

### 设计后复核

设计前的 Nuxt 条文冲突已由宪章 3.14.0 消除。选定方案与 research 一致：App Router + 静态导出承担公开页；`trailingSlash` 对齐现网目录形态；Markdown 文件系统发布；Metadata / robots / sitemap 在构建期生成；样式复用现网 token，不引入组件库；环境变量兼容现网 `NUXT_PUBLIC_*`。实现顺序：宪章（已完成）→ 临时工程骨架与样式 → 布局与固定页 → 帮助文章 → SEO/站点地图/未找到页 → 视觉对照 → 全量验收 → 覆盖 `website/` 并更新文档与 Nginx 注释。原则 II 与落点均为通过。

## 项目结构

### 文档（本功能）

```text
specs/044-website-to-next/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── route-contract.md
│   ├── seo-contract.md
│   ├── content-contract.md
│   └── ui-website.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 再创建
```

### 源码（仓库根）

```text
website-next/                      # 开发期临时工程，切流后删除
├── package.json
├── next.config.ts                 # output: 'export'，trailingSlash: true
├── app/
│   ├── layout.tsx                 # 根布局、全站默认元信息
│   ├── page.tsx                   # 首页
│   ├── features/page.tsx
│   ├── scenarios/page.tsx
│   ├── help/page.tsx
│   ├── help/[slug]/page.tsx       # generateStaticParams 仅已发布文章
│   ├── about/page.tsx
│   ├── privacy/page.tsx
│   ├── terms/page.tsx
│   ├── not-found.tsx
│   ├── robots.ts
│   └── sitemap.ts
├── components/                    # 页头、页脚、转化入口、文章卡片等
├── content/help/                  # 从冻结快照迁入的 Markdown
├── lib/                           # 站点身份、SEO、文章读取、JSON-LD
├── public/                        # 图标、分享图、备案图标
└── styles/                        # tokens.css、main.css 及页面样式

website/                           # 冻结对照快照；切流后被 Next 工程覆盖
├── package.json
├── content/help/
└── app/                           # 切流后改为 Next 源码结构

deploy/nginx.conf                  # 切流后注释改为 website 静态导出产物
deploy/nginx-linux.conf
.specify/memory/constitution.md    # 已升至 3.14.0
```

**结构决策**: 开发期对照冻结 Nuxt 快照，在 `website-next/` 按现网路径与内容重写。不抽跨端共享包。切流后仓库规范目录仍是 `website/`，删除临时工程。后端与其他客户端目录不改。

## 复杂度跟踪

| 违规项 | 为何需要 | 更简单方案及否决原因 |
|--------|----------|----------------------|
| ~~原则 II 现行条文写官网 = Nuxt（Vue 3）~~（已消除） | 宪章 3.14.0 已改为 Next.js（React） | 不再作为实现例外 |
| 开发期临时存在 `website-next/`，与冻结的 `website/` 并行 | 必须对照冻结快照，且未齐之前生产仍走旧入口；宪章 3.14.0 已授权切流前临时对照 | 直接在 `website/` 原地改写：无法对照，也违反「未齐不得切流」。切流后删除临时目录，不形成长期平行端 |
