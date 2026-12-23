# 记账管理系统

此项目支持多人联合记账，拥有记账、预算、概览等功能。

面向终端用户的完整操作说明见 [docs/用户手册.md](docs/用户手册.md)。

功能开发遵循规格驱动（SDD）。项目宪章见 `.specify/memory/constitution.md`。在 Cursor Agent 输入 `/` 调用 `speckit-*` 技能：先 `/speckit-specify` 写清变更，再 plan / tasks / implement，最后 `/speckit-converge` 对照规格验收。每个功能一份目录，位于 `specs/`。

## 一、项目结构

`frontend` 为电脑网页，通过 `Vite` + `React` + `TypeScript` + `Ant Design` 编写，生产入口 `/pc/`。页面按文件路由组织，领域请求放在 `frontend/src/api/`。

`server` 为后端服务，使用 `koa2` 框架进行开发

`miniapp` 为微信小程序（原生 + TypeScript + Vant Weapp），面向家庭成员记账。用微信开发者工具打开 `miniapp/` 目录，在工具里执行「工具 -> 构建 npm」，再在 `miniapp` 目录执行 `pnpm prune-npm`，然后编译。构建 npm 会铺满 Vant，不裁会撑体积；裁完脚本会补回微信仍会探测的组件，并把 `rsa-oaep-encryption` 的 CJS 落到 `miniprogram/utils/`（该包 ESM 微信构建 npm 吃不下）。开发版直连本机；体验版和正式版的接口根地址写在 `miniapp/.env` 的 `MINIAPP_BASE_URL`（参考 `miniapp/.env.example`），然后在 `miniapp` 目录执行 `npm run sync-env`。该文件和生成的 `env.local.ts` 都不提交。

mobile-h5 为手机浏览器移动端 H5（React + Vite + antd-mobile），生产入口 /mobile/，账号密码登录，能力与小程序日常记账对等（邀请为复制邀请码）。用户操作见 [docs/用户手册.md](docs/用户手册.md) 第 12 章。 登录提交前弹出拼图滑块（与 PC 共用校验）。

## 二、安装依赖

```js
pnpm run install_all
```

## 三、运行调试

```js
// 运行
npm run dev
```

## 四、数据库脚本

两条命令都在 `server` 目录执行。

`pnpm db:generate` 用在改了 `server/database/schema` 之后。它对照表定义，把差异写成 `server/database/migrations` 里的 SQL。这一步不连接数据库，也不改正在使用的库。生成后先看 SQL，再提交。

`pnpm db:init` 用在不想把服务留在运行中、只想把库准备好的时候，例如新机器第一次装库。先 `pnpm build`，再 `pnpm db:init`。它会建库；空库执行迁移建表；已有账本且还没记过迁移时做一次对齐并记下基线；然后补登录密钥和默认分类，重算累计。做完就退出。

日常改业务、本地调试直接启动服务。`pnpm dev` 和正式启动都会自己走同一套初始化，不必再跑这两个脚本。

## 五、AI 批量解析配置

后端支持 OpenAI Chat Completions 兼容接口，默认使用硅基流动。首次使用时复制示例配置，并填写 API Key：

```bash
cd server
cp .env.example .env
```

```dotenv
AI_API_KEY=替换为新密钥
```

`server/.env` 已被 Git 忽略，禁止把真实密钥写入源码或提交到仓库。同一份文件还要配置 `JWT_SECRET`（至少 32 字节）、`SESSION_SECRET`（至少 32 字节）、`AES_KEY`（必须 16 字节），以及 `PG_USER`、`PG_PASSWORD`。缺任意一项后端会拒绝启动。生产建议再配 `PUBLIC_ORIGIN`、`REDIS_PASSWORD`（须与 Redis `requirepass` 相同，步骤见 [deploy/linux.md](deploy/linux.md#5-安装-redis)）；管理后台用 `ADMIN_USER_ID`。主机、端口、库名和 Redis 地址有默认值，需要时再改 `PG_HOST`、`PG_PORT`、`PG_DATABASE`、`REDIS_HOST`、`REDIS_PORT`。账本库是 PostgreSQL，默认端口 5432。生产环境也可以直接通过进程环境变量注入。如需切换其他兼容服务，可设置 `AI_BASE_URL` 和 `AI_MODEL`；不设置时默认使用硅基流动及 DeepSeek V3.2。

小程序登录还需要在同一份 `.env` 中配置 `WX_APPID` 与 `WX_SECRET`（微信公众平台的小程序密钥）。首次使用小程序时用账号密码绑定微信，之后静默登录。一个账号只能绑定一个微信，不提供解绑；如需换绑，由管理员直接修改 `user_wechats` 表。登录 RSA 密钥每天北京时间 02:00 自动轮换（上一把私钥宽限 30 分钟）；发布本身不会立刻换钥。管理员手动轮换走同一套规则，接口只允许 `ADMIN_USER_ID` 对应用户调用，未配置时该接口拒绝所有请求。自动轮换只打日志，不写管理操作记录。

登录 / 注册 / 小程序绑定账号时需完成拼图滑块：服务端提供公开接口 `GET /api/v1/common/captcha`（**无需登录**），答案存 Redis（约 2 分钟、一次性）。`POST /common/login`、`/register`、`/wxBind` 须带 `captchaId` 与 `captchaX`。已绑定用户的静默 `wxLogin` **不**要求滑块。Redis 不可用时无法拉题或登录。

## 六、生产部署

完整步骤见 [deploy/README.md](deploy/README.md)。摘要如下：

1. 构建前端

```bash
cd frontend && pnpm build   # 产物在 frontend/dist
```

2. 将构建产物部署到服务器（路径与 `deploy/nginx-linux.conf` 一致，可按需调整）：

| 来源 | 部署目录（示例） |
|------|------------------|
| `frontend/dist/*` | `/var/www/bill/pc/` |

3. 在 `~/bill/server/.env` 或进程环境变量中配置 `AI_API_KEY`、`JWT_SECRET`、`SESSION_SECRET`、`AES_KEY`、`PG_USER`、`PG_PASSWORD`，再启动后端（生产默认只监听 127.0.0.1:3000，进程名 `bill-manage`）：

```bash
cd ~/bill/server && pnpm run prd
```

4. 使用 Nginx 托管静态资源并反向代理 `/api`：
   - **Linux**：见 [deploy/linux.md](deploy/linux.md)，配置模板 [deploy/nginx-linux.conf](deploy/nginx-linux.conf)。
   - **Windows**：见 [deploy/windows.md](deploy/windows.md)，配置复制到 `nginx/conf/bill.conf`，静态文件放到 `nginx/html/bill/`。

访问地址：PC 为 `/pc/`，API 为 `/api/v1/...`。电脑网页接口前缀写死 `/api/v1`，与 Nginx 同源，无需 `.env.production` 或 `VITE_BASEURL`，也无需再经 Koa 提供静态页面。

## node版本

使用 Node.js 24 及以上、pnpm 11 及以上进行安装
