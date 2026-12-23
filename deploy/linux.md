# 记账管理系统部署文档

**React + Ant Design（电脑端）+ React（移动端 H5）+ Koa 2 + PostgreSQL + Redis**，通过 Nginx 托管静态资源并反向代理 API。微信小程序不经 Nginx 托管。

适用于 **Ubuntu 22.04 LTS**（腾讯云等）。其他发行版请将 `apt` 换成对应包管理器。

---

## 目录

1. [架构与目录](#1-架构与目录)
2. [系统准备](#2-系统准备)
3. [安装 Node.js 与 pnpm](#3-安装-nodejs-与-pnpm)
4. [安装 PostgreSQL](#4-安装-postgresql)
5. [安装 Redis](#5-安装-redis)
6. [安装 Nginx](#6-安装-nginx)
7. [上传代码](#7-上传代码)
8. [配置数据库连接](#8-配置数据库连接)
9. [本地构建并推送前端](#9-本地构建并推送前端)
10. [启动后端（PM2）](#10-启动后端pm2)
11. [配置 Nginx](#11-配置-nginx)
12. [开放防火墙端口](#12-开放防火墙端口)
13. [验证部署](#13-验证部署)
14. [后续维护](#14-后续维护)
15. [常见问题排查](#常见问题排查)

---

## 1. 架构与目录

仓库里要部署到这台服务器的是电脑端和后端：

| 本地目录 | 说明 | 服务器落点 |
|----------|------|------------|
| `frontend/` | PC 端，**源码留在本地** | `frontend/dist` → `/var/www/bill/pc/` |
| `server/` | 后端 API（Koa 2） | `~/bill/server/`，PM2 进程 `bill-manage`，端口 `3000` |
| `deploy/nginx-linux.conf` | Nginx 模板 | `~/bill/nginx-linux.conf`，再拷到 `/etc/nginx/conf.d/bill.conf` |

下文路径均按腾讯云 Ubuntu 默认用户 `ubuntu` 书写：`~` 即 `/home/ubuntu`。

```
开发机（源码仓库，例如 E:\my-codes\bill）
├── frontend/                 # 只在本地构建
├── server/
└── deploy/nginx-linux.conf

服务器
├── /home/ubuntu/bill/        # 即 ~/bill
│   ├── server/               # 后端源码
│   ├── backup/               # pg_dump
│   └── nginx-linux.conf      # 从本地 deploy/ 上传
├── /var/www/bill/
│   └── pc/                   # 本地 frontend/dist
└── /etc/nginx/conf.d/bill.conf
```

访问关系：

- `https://你的域名/pc/` → `/var/www/bill/pc/`
- `https://你的域名/api/v1/...` → Nginx 反代到 `127.0.0.1:3000`

生产环境前端与 API **同源**：电脑网页请求写死 `/api/v1`，由 Nginx 转发，无需再让 Koa 提供静态页。

运行时依赖：

- **PostgreSQL**：业务数据（库名默认 `bill`，端口 5432。启动时若库不存在则创建，编码 UTF8；再按迁移记录建尚未应用的表）
- **Redis**：Session 存储（源码 `~/bill/server/app.ts` 通过 `koa-redis` 连接；运行的是编译结果）

Node 版本：**24 及以上**，包管理器：**pnpm 11 及以上**。

---

## 2. 系统准备

腾讯云 Ubuntu 镜像通常**禁止 root SSH**，用 `ubuntu` 账号登录即可。需要管理员权限时在命令前加 `sudo`（会提示输入 ubuntu 的密码），不必也不应切到 root 登录。

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl wget vim unzip
```

## 3. 安装 Node.js 与 pnpm

推荐用 `nvm` 安装 Node.js，再全局安装 pnpm。

```bash
# 安装 nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc

# 安装 Node 24 或更高
nvm install 24
nvm alias default 24

# 验证
node -v   # 应 >= v24
npm -v

# 安装 pnpm 11 或更高
npm install -g pnpm
pnpm -v   # 应 >= 11
```

## 4. 安装 PostgreSQL

```bash
sudo apt install -y postgresql
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

单独建一个能登录、能建库的业务账号。应用通过本机 TCP（`127.0.0.1:5432`）连接，并会先连维护库 `postgres` 再建 `bill`，所以这个账号需要 `LOGIN` 和 `CREATEDB`。口令写进口令认证，不要用 peer 把系统用户当成数据库账号。

```bash
sudo -u postgres psql
```

```sql
CREATE ROLE bill LOGIN PASSWORD '你的强密码' CREATEDB;
\q
```

Ubuntu 22.04 默认的 `pg_hba.conf` 对 `127.0.0.1` 使用 `scram-sha-256`，本机口令登录即可，不必改监听地址。库名 `bill` 可在首次启动后端时自动创建（编码 UTF8），也可手动执行：

```sql
CREATE DATABASE bill ENCODING 'UTF8';
```

> 不要把 5432 暴露到公网。

## 5. 安装 Redis

后端 Session 与登录拼图滑块题目都依赖 Redis，必须安装并保持运行。

```bash
sudo apt install -y redis-server
sudo systemctl start redis-server
sudo systemctl enable redis-server   # Ubuntu 上 redis.service 只是别名，enable 必须用 redis-server
redis-cli ping   # 应返回 PONG
```

默认只监听本机。**生产必须开 `requirepass`**，并在 `~/bill/server/.env` 填写同一份 `REDIS_PASSWORD`。不要把 6379 暴露到公网。`requirepass` 是 Redis 自己的登录口令：开了之后，没带这个口令的客户端（含本机 `redis-cli`）一律 `NOAUTH`。本项目只要把同一份口令写进 `REDIS_PASSWORD`，Koa 连 Redis 时就会带上。

### 开启 requirepass

1. 准备一段足够长的随机口令（建议 ≥16 位），不要写进 Git。

2. 编辑配置：

```bash
sudo nano /etc/redis/redis.conf
```

确认或改成（`requirepass` 前面不能有 `#`）：

```conf
bind 127.0.0.1 -::1
protected-mode yes
requirepass 你的强口令
```

`bind` 必须仍是本机，不要 `0.0.0.0`。口令里避免 `#` 和空格，以免被配置解析截断。

3. 重启 Redis：

```bash
sudo systemctl restart redis-server
```

4. 验证。开了口令后，裸 `ping` 会失败：

```bash
redis-cli ping
# (error) NOAUTH Authentication required.

redis-cli
AUTH 你的强口令
PING
# PONG
```

不要用 `redis-cli -a 口令`（会进 shell 历史）。

5. 后端对齐后重启 Node。**顺序必须是：先 Redis 开口令 → 再改 `.env` → 最后重启后端**。否则滑块、登录、刷新令牌都会挂。

```dotenv
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_PASSWORD=你的强口令
```

```bash
cd ~/bill/server && pnpm run prd
```

改口令等于旧会话、滑块题、刷新令牌全作废，用户需要重新登录。

## 6. 安装 Nginx

```bash
sudo apt install -y nginx
sudo systemctl start nginx
sudo systemctl enable nginx
sudo systemctl status nginx
```

此时访问公网 IP 应能看到 Nginx 默认页。

## 7. 上传代码

**前端源码不放到服务器**。后端和配置在 `~/bill/`，前端静态包在 `/var/www/bill/`。

```bash
mkdir -p ~/bill/server ~/bill/backup
sudo mkdir -p /var/www/bill/pc
# /var/www 属 root，改给当前用户后 SFTP 才能上传
sudo chown -R "$USER:$USER" /var/www/bill
```

用 Tabby SFTP：

- 本地 `server/`（不要带 `node_modules`、`logs`）→ `~/bill/server/`
- 本地 `deploy/nginx-linux.conf` → `~/bill/nginx-linux.conf`
- 前端 `dist` 见第 9 节 → `/var/www/bill/pc/`

依赖在服务器上执行：

```bash
cd ~/bill/server
pnpm install
```

前端静态包见 [第 9 节](#9-本地构建并推送前端)。

## 8. 配置数据库连接

数据库账号和密钥都写在 **`~/bill/server/.env`**。`PG_USER`、`PG_PASSWORD` 必填。`JWT_SECRET`（至少 32 字节）、`SESSION_SECRET`（至少 32 字节，且不要与 JWT 相同）、`AES_KEY`（16 字节）也必填。生产建议填写 `PUBLIC_ORIGIN` 为站点公网地址（含协议，例如 `https://www.example.com`）。主机、端口、库名不填时分别为 `127.0.0.1`、`5432`、`bill`：

```dotenv
PG_HOST=127.0.0.1
PG_PORT=5432
PG_USER=bill
PG_PASSWORD=你的强密码
PG_DATABASE=bill
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_PASSWORD=你的 Redis requirepass
```

首次启动时，编译产物会执行源码 `~/bill/server/database/index.ts` 里的 `connectDB()`：

1. 先连维护库 `postgres`。目标库不存在则创建，编码 `UTF8`
2. 只按迁移记录执行 `server/database/migrations` 里尚未应用的迁移。不根据 `users` 表是否存在另走一条路径
3. 按表定义写上中文表注释
4. 登录密钥或默认分类为空才补上，并按未删除流水重算累计

若 PostgreSQL 连不上，进程会直接退出。先核对账号口令，以及 `systemctl status postgresql`。

改表结构在开发机进行：改 `server/database/schema` 后，在 `server` 目录执行 `pnpm db:generate`，审过生成的 SQL 再发布。服务器上不要用它改线上库。不想启动服务、只想把库准备好时，先 `pnpm build`，再 `pnpm db:init`。日常发布后执行 `pnpm run prd` 即可，启动时会自己跑尚未应用的迁移。

## 9. 本地构建并推送前端

在**开发机**上构建，不要把 `frontend/` 源码放到服务器。

仓库根目录的 `pnpm run install_all` 会安装 `frontend`、`server` 和 `miniapp`。本页只构建电脑端。

```bash
# 以下均在本地仓库根目录执行
pnpm install --prefix frontend

cd frontend && pnpm build   # 产物 frontend/dist
```

构建前确认：

- Vite 生产 `base` 为 `/pc/`（`frontend/vite.config.ts`），挂在 `/pc/` 子路径下
- 接口前缀写死 `/api/v1`，由 Nginx 同源转发；电脑网页没有 `.env.production`，也不读取 `VITE_BASEURL`

把 `dist` 推到 `/var/www/bill/pc/`（与 `deploy/nginx-linux.conf` 一致）。目录已在第 7 节建好则跳过：

```bash
sudo mkdir -p /var/www/bill/pc
sudo chown -R "$USER:$USER" /var/www/bill
```

本机用 rsync / scp / SFTP 上传 **dist 目录内的文件**（不是整个 frontend 工程）：

```bash
# 在开发机仓库根目录执行，公网 IP 换成实际值
rsync -a --delete frontend/dist/ ubuntu@公网IP:/var/www/bill/pc/
```

也可用 Tabby SFTP：本地 `frontend/dist/*` → `/var/www/bill/pc/`。上传后确认目录里有 `index.html`。

## 10. 启动后端（PM2）

`server` 已把 `pm2` 作为依赖，生产脚本会读取 `~/bill/server/pm2.conf.json`。

```bash
cd ~/bill/server
pnpm install
pnpm run build        # 编译失败就不要启动
pnpm run prd          # 进程名 bill-manage，fork 模式跑 dist/server.js
```

`pnpm run prd` 即 `pm2 start pm2.conf.json`。`NODE_ENV=production` 写在配置的 `env` 里。编译失败时不要执行这一步。已在跑时用 `npx pm2 restart bill-manage`，不要再 `prd` 一次。

调试连通性可用 `pnpm start`（前台 `node dist/bin/www.js`，Ctrl+C 退出）。生产不要跑它。

**时区：** `pm2.conf.json` 已为各环境写入 `TZ=Asia/Shanghai`。Ubuntu 云镜像默认常是 UTC，因此首次部署或改过配置后，请确认：

```bash
timedatectl                 # 系统时区应为 Asia/Shanghai；若不是，执行 sudo timedatectl set-timezone Asia/Shanghai
npx pm2 delete bill-manage  # 环境变量只在进程重新拉起时生效，已在运行的进程要先删除
pnpm run prd
npx pm2 env 0 | grep TZ     # 进程 id 以 npx pm2 status 为准，应输出 TZ: Asia/Shanghai
npx pm2 save
```

常用命令：

```bash
npx pm2 status
npx pm2 logs bill-manage
npx pm2 restart bill-manage
npx pm2 save
npx pm2 startup          # 开机自启，按提示复制执行生成的命令
```

日志文件：`~/bill/server/logs/err.log`、`~/bill/server/logs/out.log`；生产访问日志：`~/bill/server/logs/access.log`。

> 不要把源码直接交给 pm2。正确入口是 `dist/server.js`（拉起 `dist/bin/www.js`），进程名是 `bill-manage`，执行模式是 **fork**（不要用 cluster）。源码在 `app.ts`、`server.ts`。生产不要开 `watch`。

## 11. 配置 Nginx

仓库已提供 Linux 模板：[nginx-linux.conf](nginx-linux.conf)。

行为：

- `80` → `301` 跳转到 HTTPS
- `443` 提供站点
- `/pc/` → `/var/www/bill/pc/`
- `/api/` → `http://127.0.0.1:3000`（**不要**改成 `http://localhost:3000/` 带尾斜杠的写法，否则会把 `/api` 前缀剥掉）

将本地 `deploy/nginx-linux.conf` 先传到 `~/bill/nginx-linux.conf`，再拷进 Nginx 配置目录：

```bash
sudo cp ~/bill/nginx-linux.conf /etc/nginx/conf.d/bill.conf
sudo vim /etc/nginx/conf.d/bill.conf
```

必须修改：

1. 模板里的 `example.com` / `www.example.com` 全部改成你的域名
2. `ssl_certificate` / `ssl_certificate_key` 改成真实证书路径（模板里的 `www.example.com.pem` 只是占位）

启用站点并重载：

```bash
# 若存在 default 站点且占用 80/443，可先关掉以免冲突
sudo rm -f /etc/nginx/sites-enabled/default

sudo nginx -t
sudo systemctl reload nginx
```

### SSL（Let's Encrypt）

有域名时：

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your_domain.com
```

证书路径一般是：

```nginx
ssl_certificate     /etc/letsencrypt/live/your_domain.com/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/your_domain.com/privkey.pem;
```

暂无证书、需要先用 HTTP 验证时：删掉 80 端口的 `return 301`，把 443 的 `server` 改成 `listen 80;` 并去掉全部 `ssl_*`，验证通过后再切回 HTTPS。

## 12. 开放防火墙端口

腾讯云控制台 → 安全组中放行：

| 端口 | 用途 | 建议 |
|------|------|------|
| 22 | SSH | 已开 |
| 80 | HTTP（跳转 HTTPS / 申请证书） | 必须开 |
| 443 | HTTPS | 必须开 |
| 3000 | Koa | **不要对公网开放**，只给本机 Nginx 反代 |

## 13. 验证部署

1. 浏览器打开 `https://你的域名/pc/`，应看到 PC 端页面。
2. 开发者工具 → Network：登录等请求应为 `/api/v1/common/...`，状态码正常。
4. 出 404 / 502 时检查：
   - `sudo nginx -t` 与站点是否生效
   - `npx pm2 status`（在 `~/bill/server` 下）进程是否 online
   - `npx pm2 logs bill-manage`
   - 安全组是否放行 80/443
   - `~/bill/server/.env` 中的 `PG_USER` / `PG_PASSWORD`、PostgreSQL 与 Redis 是否可达

## 14. 后续维护

### 代码更新

```bash
# 前端：开发机仓库根目录重新 pnpm build，再覆盖静态目录
rsync -a --delete frontend/dist/ ubuntu@公网IP:/var/www/bill/pc/

# 后端：更新 ~/bill/server 后
cd ~/bill/server
pnpm install
pnpm run build        # 编译失败就不要重启
npx pm2 restart bill-manage
```

改了 `~/bill/server/.env` 也必须重启 PM2。

### 监控与日志

```bash
npx pm2 monit
npx pm2 logs bill-manage
journalctl -u nginx -f
df -h
```

### 数据库备份与恢复

备份（在服务器上执行，文件落到 `~/bill/backup/`）：

```bash
mkdir -p ~/bill/backup
pg_dump -h 127.0.0.1 -p 5432 -U bill -d bill --clean --if-exists --no-owner --no-privileges -f ~/bill/backup/bill-$(date +%F).sql
```

命令会提示输入 `bill` 账号密码。`--clean` 让恢复时先删再建，避免和已有表撞名。建议把 `.sql` 再拷到本机，不要只留在云服务器上。

`>` 会立刻创建目标文件，即使 dump 失败目录里也会有一个文件。备份成功后应能看到 `CREATE TABLE`，且文件不是几十字节的空壳：

```bash
ls -lh ~/bill/backup/
tail -n 20 ~/bill/backup/bill-$(date +%F).sql
```

恢复会**覆盖**当前 `bill` 库中的表数据，先确认备份文件无误，并暂停后端以免写入冲突：

```bash
cd ~/bill/server
npx pm2 stop bill-manage

# 将 bill-2026-08-26.sql 换成实际文件名
psql -h 127.0.0.1 -p 5432 -U bill -d bill -f ~/bill/backup/bill-2026-08-26.sql

npx pm2 start bill-manage
```

库不存在时，可先让后端启动一次自动建库，或手动执行：

```sql
CREATE DATABASE bill ENCODING 'UTF8';
```

再跑上面的 `psql -f ...sql`。

### 优化建议

- 模板已开启 Gzip（`deploy/nginx-linux.conf`）
- 可用 Redis 缓存热点查询
- 静态资源可再接 CDN

---

## 常见问题排查

| 问题现象 | 可能原因 | 解决方法 |
|----------|----------|----------|
| 访问 IP 仍是 Nginx 默认页 | `conf.d/bill.conf` 未生效，或 default 站点占用 | 检查配置、关掉 default、`nginx -t` 后 reload |
| 打开根路径 `/` 没有页面 | 站点只挂了 `/pc/` | 访问 `/pc/` |
| 前端空白 / 静态资源 404 | `dist` 未同步到 `/var/www/bill/pc` | 确认有 `index.html`，且 Nginx 可读（目录属主为 ubuntu 即可） |
| API 502 Bad Gateway | 后端未启动或端口不是 3000 | `npx pm2 status`、看 `~/bill/server/logs` |
| API 404 且路径少了 `/api` | `proxy_pass` 写成了 `http://localhost:3000/`（带尾斜杠） | 使用仓库模板：`proxy_pass http://bill_api;` |
| PostgreSQL connect failed，进程退出 | `.env` 中 `PG_USER` / `PG_PASSWORD` 错误或 PostgreSQL 未启动 | 修正后重启，`systemctl status postgresql` |
| `pnpm prd` 里 `bill-manage` 为 cluster / errored、pid 为 0 | 旧配置 `instances: 1` 会让 PM2 走 cluster；生产开了 `watch` 会连着重启打满 | 同步新配置后 `npx pm2 delete bill-manage`（守护进程仍异常则 `npx pm2 kill`），再 `pnpm run prd`。看 `~/bill/server/logs/err.log` 与 `npx pm2 logs bill-manage` |
| `pnpm prd` 后登录 500，err.log 写 `Cannot send secure cookie over unencrypted connection` | 生产 Session Cookie 为 Secure；Node 只听明文 `127.0.0.1:3000`，请求没经 Nginx 或 Nginx 没带 `X-Forwarded-Proto: https` | 本地用 **https://localhost/pc/**，线上用站点 HTTPS。确认 `proxy_set_header X-Forwarded-Proto $scheme` 已加载，`pnpm run build` 后再 `pnpm run prd`。不要用 Vite 开发地址访问生产进程 |
| Redis 相关报错 / 登录态异常 | Redis 未启动，或已开 `requirepass` 但 `.env` 未填 `REDIS_PASSWORD` | `sudo systemctl start redis-server`；`redis-cli` 里 `AUTH` 后再 `PING`；核对 `.env` 与 `redis.conf` 口令一致后重启 `bill-manage` |
| 登录页拉滑块失败 / 提示请重新登录 | Redis 不可用，或 `/common/captcha` 未免鉴权 | 先确认 Redis 能 `AUTH` + `PING`；确认后端 JWT unless 含 captcha；重启 `bill-manage` |
| HTTPS 证书错误 | 仍使用模板里的 localhost 证书路径 | 换成 Let's Encrypt 或自有证书 |
| 助手提问长时间无出字 / 一次吐完整段 | Nginx 缓冲了 `/api/v1/ai/chat` 流式响应 | 确认已加载模板里 `location = /api/v1/ai/chat`（`proxy_buffering off`，超时 ≥60s），`nginx -t` 后 reload |

---

部署完成后，PC 走 `/pc/`，API 走同源 `/api/v1/`。

## 移动端 H5 `/mobile/`

- 构建：`cd mobile-h5 && pnpm build`
- 发布目录：Windows `html/bill/mobile/`；Linux `/var/www/bill/mobile/`
- Nginx 模板已含 `location /mobile/`
