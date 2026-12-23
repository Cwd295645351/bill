# 部署文档

部署说明和 Nginx 配置都放在本目录。仓库根目录的 [readme.md](../readme.md) 只保留项目简介和入口链接。

| 文档 | 说明 |
|------|------|
| [linux.md](linux.md) | Linux / 腾讯云 Ubuntu 完整部署 |
| [windows.md](windows.md) | Windows 官方 nginx.exe 本机部署 |
| [nginx-linux.conf](nginx-linux.conf) | Linux Nginx 模板 |
| [nginx.conf](nginx.conf) | Windows Nginx 模板 |

## 电脑网页（`/pc/`）

源码在仓库 `frontend/`（React + Ant Design）。构建产物部署到 `pc/` 目录，对外路径 `/pc/`。接口前缀写死 `/api/v1`，构建时不需要 `.env` 或 `.env.production`。会话键仍为 `userInfo`、`expiresAt`、`billId`、`tabValue`，切流后同一标签页未过期即可续登。

1. 在 `frontend/` 执行 `pnpm install` 后 `pnpm build`
2. 把 `frontend/dist/` 全部内容复制到：
   - Windows：`nginx/html/bill/pc/`
   - Linux：`/var/www/bill/pc/`
3. 确认 Nginx 已包含 `location /pc/`
4. `nginx -t` 后 reload；访问 `https://<host>/pc/` 应打开电脑网页

切流失败时：不要改 Nginx 路径。用 git 恢复切流前的 `frontend/` 后重新 `pnpm build` 并覆盖发布目录，或直接回滚已发布的 `pc/` 静态资源；用户仍走 `/pc/`。

## 移动端 H5（`/mobile/`）

源码在仓库 `mobile-h5/`（React + antd-mobile）。构建产物部署到与 PC 对称的 `mobile/` 目录，对外路径 `/mobile/`。

1. 在 `mobile-h5/` 执行 `pnpm install` 后 `pnpm build`
2. 把 `mobile-h5/dist/` 全部内容复制到：
   - Windows：`nginx/html/bill/mobile/`
   - Linux：`/var/www/bill/mobile/`
3. 确认 `deploy/nginx.conf` / `deploy/nginx-linux.conf` 已包含 `location /mobile/`
4. `nginx -t` 后 reload；访问 `https://<host>/mobile/` 应打开 H5

切流失败时：不要改 Nginx 路径。用 git 恢复切流前的 `mobile-h5/` 后重新 `pnpm build` 并覆盖发布目录，或直接回滚已发布的 `mobile/` 静态资源；用户仍走 `/mobile/`。


## 微信小程序

小程序源码在仓库 `miniapp/`，不经过 Nginx 托管静态页，只请求现有 `/api`。

1. 服务器 `.env`（或进程环境变量）增加 `WX_APPID`、`WX_SECRET`，重启 `bill-manage`。空库由迁移建出 `user_wechats`；已有库若缺这张表，会在第一次对齐时补上，不重建已有表。
2. 确认 Nginx 已启用 HTTPS，且证书域名已完成 ICP 备案。
3. 微信公众平台 -> 开发管理 -> 服务器域名，将 `request`、`uploadFile`、`downloadFile` 合法域名都填现有接口的 HTTPS 域名（与 `request` 相同，不带路径和端口）。不要把对象存储域名写进该步骤。
4. 复制 `miniapp/.env.example` 为 `miniapp/.env`，把 `MINIAPP_BASE_URL` 写成 `https://你的域名`，在 `miniapp` 目录执行 `npm run sync-env`。`project.config.json` 的 `appid` 改成正式 AppID。`.env` 与生成的 `env.local.ts` 不要提交。
5. 用微信开发者工具打开 `miniapp/`，菜单「工具 -> 构建 npm」，再在 `miniapp` 目录执行 `pnpm prune-npm`，然后编译并上传体验版。开发版可在工具中勾选「不校验合法域名」，直连本机 `http://127.0.0.1:3000`。
6. 服务端 `.env` 配置 `OSS_REGION`、`OSS_BUCKET`、`ALIYUN_ACCESS_KEY_ID`、`ALIYUN_ACCESS_KEY_SECRET`、`OSS_URL_SECRET`（只放服务端，禁止提交真实密钥）。旧名 `OSS_ACCESS_KEY_*` 已作废且无回落。重启后由启动流程补齐尚未建立的 `transaction_images`。已有账本不重建。


## 助手问数流式（`/api/v1/ai/chat`）

PC「更好问」使用 UI Message Stream。Nginx 须对该路径关闭 response buffering，且读写超时 ≥ **60s**（模板已设 90s）：

- `deploy/nginx-linux.conf` / `deploy/nginx.conf` 中的 `location = /api/v1/ai/chat`（`proxy_buffering off`）
- 改完后 `nginx -t` 再 reload；否则客户端可能长时间无出字或整段缓冲后才返回

## 登录滑块校验（015）

无新数据库脚本。滑块题目写在现有 Redis（TTL 约 2 分钟）。发布含 captcha 的后端后，确认：

1. Redis 可达（与 Session 同一实例即可）。
2. `GET /api/v1/common/captcha` **无需登录**即可返回题目（JWT 白名单已放行）；若返回「请重新登录」，检查服务端 `unless` 与电脑网页免刷新名单。
3. PC `/pc/` 登录与注册、H5 `/mobile/` 登录、小程序绑定页：点提交后弹窗滑块；已绑定用户静默登录无滑块。
4. 同步发布三端前端 / 小程序，旧客户端缺 `captchaId`/`captchaX` 时 login/register/wxBind 会被拒绝。
