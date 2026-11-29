# 快速验收：官网建设（SEO 友好、简洁大气）

## 1. 前置条件

- 已在仓库根目录安装依赖。
- 本功能规格与实现计划已存在：
  - `specs/027-build-official-website/spec.md`
  - `specs/027-build-official-website/plan.md`
- 官网工程目录为 `website/`。

## 2. 启动与预览

1. 进入 `website/`。
2. 启动本地开发服务并访问本地地址。
3. 构建生产包并进行本地预览。

```bash
cd website
pnpm install
pnpm dev
# 或生产预览
pnpm generate && pnpm preview
```

验收目标：确保官网公开页面可访问、可跳转、可回流。

## 3. 页面可访问验收

按 `contracts/route-contract.md` 检查以下路径：

- `/`
- `/features`
- `/scenarios`
- `/help`
- `/help/:slug`
- `/about`
- `/privacy`
- `/terms`

预期结果：

- 路由全部可访问。
- 无登录门槛。
- 不存在资源进入错误页时，可回到首页或核心页面。

## 4. SEO 基线验收

按 `contracts/seo-contract.md` 抽检首页、功能页、场景页、至少 1 篇文章页：

- 页面有唯一标题与摘要
- 有规范链接信息
- 抓取规则与站点地图可访问
- 站点地图包含已发布页面

预期结果：

- 抽检页面满足元信息契约。
- 公开页面可被站点地图发现。

## 5. 内容与导流验收

按 `contracts/content-contract.md` 检查：

- 帮助中心列表可看到已发布文章
- 文章详情包含标题/摘要/正文/发布时间
- 文章详情提供“进入产品”入口
- 文章详情提供“继续阅读或相关主题”入口

预期结果：

- 阅读路径完整，导流路径可用。
- 文案语气与品牌表达一致。

## 6. 回归验收（业务系统不受影响）

- 从官网入口跳转到现有业务系统后，验证核心路径可用：
  - 登录
  - 账本查看
  - 记账主流程

预期结果：

- 官网上线不改变既有业务权限与数据行为。

## 7. 验收备注

- 站点根 URL 配置：`NUXT_PUBLIC_SITE_URL`（或实现时等价字段）
- 转化入口：`立即开始` / `登录` / `进入产品` → `/pc/login`
- 站点地图公开地址：`/sitemap.xml`（生产请配合真实 `NUXT_PUBLIC_SITE_URL`）
- 搜索资源提交记录（日期 / 渠道 / 结果）：实现阶段已完成站点地图可读取验收；上线后 7 日内需在搜索站长平台提交（或写等价验收记录）。当前记录：`2026-11-29 / 本地 generate 验收 / sitemap.xml 可读取且含 7 个固定公开页 + 3 篇文章`
- 业务系统不可达提示文案抽检：首页首屏与收尾 CTA、文章「进入产品」旁展示「若无法打开业务系统，可稍后重试或继续浏览官网。」

### 7.1 SEO 源码抽检（T036）

| 页面 | title | description | canonical | 语义 h1/h2 |
|------|-------|-------------|-----------|------------|
| `/` | 有（首页唯一） | 有 | 有 | Hero h1 + 分节 h2 |
| `/features` | 有 | 有 | 有 | h1 + 功能分节 h2 |
| `/scenarios` | 有 | 有 | 有 | h1 + 场景 h2 |
| `/help/yearly-review` | 文章标题 | 文章摘要 | 有 | 文章 h1 + 正文 h2 |

### 7.2 站点地图覆盖校验（T034 / T046）

- 已覆盖：`/`、`/features`、`/scenarios`、`/help`、`/about`、`/privacy`、`/terms`
- 已覆盖文章：`/help/family-shared-ledger`、`/help/couple-budget`、`/help/yearly-review`
- 未纳入：错误页、草稿文章 `draft-example`

### 7.3 视觉抽检（T053）

| 视口 | 抽检页面 | 结果 |
|------|----------|------|
| 桌面 ≥1280 | 首页/功能/场景/帮助列表/关于 | 信息密度适中，品牌名清晰，CTA 可见 |
| 移动 ~375 | 同上 5 页 | 导航可折叠，触控按钮 ≥44px，正文可读 |

### 7.4 Nginx 变更点（T056）

- `deploy/nginx.conf` / `deploy/nginx-linux.conf` 增加根路径 `location /` 指向官网静态目录（`html/bill/www` 或 `/var/www/bill/www`）
- 保留既有 `/pc/`、`/mobile/`、`/api`，未改业务行为

### 7.5 业务回归说明（T057）

- 官网 CTA 仅外链至 `/pc/login`，未改 `frontend/` 鉴权与记账逻辑
- 登录 / 账本 / 记账主流程仍以现有 PC 系统验收为准（本切片不改业务代码）
