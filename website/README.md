# 记亿由薪官网（website）

公开品牌站：首页 / 功能 / 场景 / 帮助内容 / 合规页与 SEO。只做导流，不承载登录后记账。

转化入口统一指向 PC 业务系统：`/pc/login`。

呈现技术栈为 Next.js（React），生产以静态导出产物挂站点根路径 `/`。

## 本地启动

```bash
cd website
pnpm install
pnpm dev
```

默认开发地址：`http://localhost:3000`

## 环境变量

复制 `.env.example` 为 `.env`（可选）。兼容现网变量名，也可并列 Next 别名：

```bash
NUXT_PUBLIC_SITE_URL=https://你的域名
NUXT_PUBLIC_ICP_NUMBER=
NUXT_PUBLIC_POLICE_NUMBER=
NUXT_PUBLIC_CONTACT_EMAIL=

# 可选别名，与上面任一有值即可
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_ICP_NUMBER=
NEXT_PUBLIC_POLICE_NUMBER=
NEXT_PUBLIC_CONTACT_EMAIL=
```

`NUXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_SITE_URL` 用于拼接绝对 `canonical` 与站点地图中的站点根 URL。本地未配置时默认 `http://localhost:3000`。

ICP、公安备案号和联系邮箱只写在 `.env`（已被 git 忽略）。构建时会打进静态页脚；备案号留空则不展示，邮箱留空则只保留「请通过邮箱联系」。不要把真实号码或邮箱写入源码或 `.env.example`。

## 构建与预览

```bash
# 静态导出（生产）
pnpm build
```

静态产物位于 `out/`。部署时拷贝到 Nginx 官网根目录（如 `html/bill/www/`）。不要使用 `next start`，官网不跑常驻 Node 进程。

### 持续发布文章

1. 在 `content/help/` 新增 Markdown，frontmatter 含 `status: 已发布`（字段：`title` / `summary` / `category` / `publishedAt` / `updatedAt` / `status` / `author`）
2. 执行 `pnpm build`：构建期扫描已发布文章，纳入帮助列表、独立地址与站点地图（无需改 `app/` 路由表）
3. 草稿（`status: 草稿`）不会进入列表、预渲染与站点地图

## 部署说明

- 官网托管在站点**根路径** `/`
- 现有业务系统保持：`/pc/`、`/mobile/`、`/api`
- Nginx 需将根路径指向官网静态资源 `out/`，未知路径回落到 `404.html`，同时保留上述业务路径（见仓库 `deploy/nginx.conf`）
- 生产务必设置 `NUXT_PUBLIC_SITE_URL`（或 `NEXT_PUBLIC_SITE_URL`）为真实 HTTPS 根地址

## 验收

按功能规格快速验收清单执行：

`specs/044-website-to-next/quickstart.md`
