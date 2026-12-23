# Windows 部署说明

适用于本机用官方 `nginx.exe` 包部署。

## 架构要点

- PC：`frontend/dist` → Nginx `/pc/`
- API：Koa（`server`，默认 `127.0.0.1:3000`）→ Nginx `/api/`
- 电脑网页接口前缀写死 `/api/v1`，与 Nginx 同源；构建无需 `.env.production`，也不要读 `VITE_BASEURL`。不要把 `/api` 前缀用 `proxy_pass .../` 剥掉
- 助手问数 `/api/v1/ai/chat` 为流式响应：须使用模板中的专用 `location`（`proxy_buffering off`，读写超时 ≥60s），否则 PC 端可能长时间无出字

## 目录结构

在 **nginx 安装根目录**（与 `nginx.exe` 同级）下放置前端产物：

```
nginx/                          ← 例如 D:\tools\nginx
├── conf/
│   ├── nginx.conf              ← 主配置
│   └── bill.conf               ← 从本项目 deploy/nginx.conf 复制过来
├── html/
│   └── bill/
│       └── pc/                 ← frontend/dist 全部文件
├── ssl/                        ← ssl 证书文件（模板使用 localhost.pem / localhost.key）
├── logs/
└── nginx.exe
```

后端 API 由 Node 提供，默认 `http://127.0.0.1:3000`。数据库账号和密钥都写在 `server/.env`。

## 部署步骤

**1. 构建前端**

```bash
cd E:/my-codes/bill/frontend && pnpm build
```

**2. 复制静态文件到 nginx**

```bash
# 将 D:\tools\nginx 替换为你的 nginx 安装路径
mkdir D:\tools\nginx\html\bill\pc
xcopy /E /Y E:\my-codes\bill\frontend\dist\* D:\tools\nginx\html\bill\pc\
```

**3. 启用站点配置**

```bash
copy E:\my-codes\bill\deploy\nginx.conf D:\tools\nginx\conf\bill.conf
```

编辑 `conf/nginx.conf`，在 `http { ... }` 块**末尾**增加一行：

```nginx
include bill.conf;
```

**4. 启动后端**

确保本机 PostgreSQL、Redis 已运行，且 `server/.env` 中已配置 `JWT_SECRET`、`SESSION_SECRET`、`AES_KEY`、`PG_USER`、`PG_PASSWORD`。账本库默认端口 5432。连不上时先看账号口令是否正确、PostgreSQL 服务是否已启动。登录拼图滑块题目也写在同一 Redis；`GET /api/v1/common/captcha` 须免登录可访问。

生产或本机 Redis 不只自己用时，应开启 `requirepass`：在 Redis 安装目录的 `redis.windows.conf`（或 `redis.conf`）写入：

```conf
bind 127.0.0.1
requirepass 你的强口令
```

重启 Redis 服务，再在 `server/.env` 填同一份 `REDIS_PASSWORD`，最后重启 `bill-manage`。顺序必须是先 Redis 开口令、再改 `.env`、再重启后端。Memurai / Docker 同理：容器用 `--requirepass` 或环境变量，和 `.env` 保持一致。不要把 6379 放到公网。详情也可对照 [linux.md 第 5 节](linux.md#5-安装-redis)。

```bash
cd E:/my-codes/bill/server
pnpm install
pnpm run build
pnpm run prd
```

`pnpm run build` 编译失败时不要执行 `pnpm run prd`。进程名：`bill-manage`（见 `server/pm2.conf.json`，入口 `dist/server.js`，**fork** 单进程）。已在跑时用 `npx pm2 restart bill-manage`。列表若是 `errored`，`npx pm2 delete bill-manage` 后再 `pnpm run prd`。

本地验证 `pnpm prd` 必须走本机 Nginx，与线上相同：浏览器打开 **https://localhost/pc/**，API 同源 `/api`。不要用 Vite 开发地址打生产进程。前端须已按第 1、2 步构建并拷到 `html/bill/pc/`。

`pnpm run prd` 启动时会自己建库、执行尚未应用的迁移，并为已有账本做一次性对齐。空库按迁移建表，已有账本不重建。不想把服务留在运行中、只想先把库准备好时，在 `build` 之后执行 `pnpm db:init`。

改表结构时，在开发机的 `server` 目录执行 `pnpm db:generate`。它只生成 `database/migrations` 里的 SQL，不连接数据库。生成后先看 SQL，再随版本发布。服务器上不要用它改正在使用的库。

**5. 启动 / 重载 Nginx**

在 nginx 安装目录打开终端：

```bash
cd D:\tools\nginx
nginx.exe -t
nginx.exe
# 修改配置后重载：
nginx.exe -s reload
# 停止：
nginx.exe -s stop
```

> Windows 下 Nginx 路径请使用**正斜杠** `/`，不要用反斜杠 `\`。

## 访问地址

当前 [nginx.conf](nginx.conf) 将 80 强制 301 到 HTTPS：

| 端 | 地址 |
|----|------|
| PC | https://localhost/pc/ |
| API | https://localhost/api/v1/... |

根路径 `/` 没有页面，请走 `/pc/`。

## 移动端 H5 `/mobile/`

- 构建：`cd mobile-h5 && pnpm build`
- 发布目录：Windows `html/bill/mobile/`；Linux `/var/www/bill/mobile/`
- Nginx 模板已含 `location /mobile/`
