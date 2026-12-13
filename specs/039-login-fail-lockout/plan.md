# 实现计划：登录失败暂停与来源限流

**功能分支**: `039-login-fail-lockout` | **日期**: 2026-12-13 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/039-login-fail-lockout/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

在现有拼图滑块之上叠加两层服务端防护，三端共用：

1. **登录名暂停**：`login` / `wxBind` 在滑块通过且密码不匹配时按登录名累计，连续 5 次后暂停 15 分钟；期内即使用对的密码也不能登录或绑定。未满 5 次时 1 天内无新错误可回收；暂停期内保留计数，到期删除。
2. **来源限流**：同一网络来源任意 15 分钟内，密码类提交（登录/注册/绑定/注册并绑定）最多 20 次，拉滑块最多 40 次。

静默 `wxLogin`、已有会话、改密与登录后业务不纳入。本层 Redis 读不到则放行，仍靠滑块和密码。暂停与过频同时出现时，登录/绑定只提示暂停。响应不改形状，说明写在 `message`。同步用户手册。

技术路径：Redis 计数 + 滑动窗口；来源认 Nginx `X-Real-IP`；判定顺序为「先记来源次数 → 格式校验 → 滑块 → 暂停 → 过频 → 业务」。落在 `server/modules/auth`，PC/H5/小程序核对应有错误展示。

详见 [research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)、[quickstart.md](./quickstart.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js + Koa 2（`server/`）。电脑 Vue 3（`frontend/`）。移动端 H5 Vue 3（`mobile-h5/`）。微信小程序原生 + TypeScript（`miniapp/`）。

**主要依赖**: 现有 `server/utils/redis` 的 `client`、`server/utils/captcha`、`server/modules/auth`。不新增 npm 包、不引入验证码 SaaS。

**存储**: Redis Key `bill:auth:fail:*` / `bill:auth:lock:*` / `bill:auth:src:pwd:*` / `bill:auth:src:cap:*`。不新增 PostgreSQL 表。

**测试**: 无强制自动化门禁。按 [quickstart.md](./quickstart.md) 手工验收。

**目标平台**: API `/api/v1`；电脑 `/pc/` 登录注册；H5 `/mobile/` 登录注册；小程序绑定/注册页。官网、旧 `mobile/` 不改。

**项目类型**: monorepo 增量。

**性能目标**: 登录/拉题在现网常规网络下体感与改造前一致；每次请求对本层 Redis 为有限几次原子命令，不引入额外用户可感知等待。

**约束**: 公开契约不删字段、不改成功形状；滑块规则保持 015；本层故障不得全员拒绝；不踢已有会话；标识符英文、规格/手册/注释中文。

**规模/范围**: auth 路由接入一层限流工具；三端核对应有 `message` 展示；用户手册 4.2 / 4.5 / FAQ。单人约 1～2 日。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.9.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只叠加暂停与来源限流，不重做登录。 | 通过。手册同步列为 FR-013；变更面见源码树。 |
| II. 多端边界不可混用 | 通过。后端统一判定；PC / H5 / 小程序只展示 `message`；官网与旧 mobile 不改。 | 通过。无新工程、无跨端塞职责。 |
| III. 账本隔离与记账权限 | 通过。不改账本数据与一账号一微信。 | 通过。暂停不解绑、不改资料。 |
| IV. 公开契约向后兼容 | 通过。无新路径；失败仍 `message`；成功形状不变。 | 通过。见 [contracts/auth-lockout.md](./contracts/auth-lockout.md)。 |
| V. 密钥与部署约束 | 通过。不新增密钥；复用 Redis；来源用现网 Nginx `X-Real-IP`。 | 通过。不打开全局 `app.proxy`。 |
| 技术栈落点 | 通过。逻辑落 `server/modules/auth`，来源头读取可放 `server/http`。 | 通过。见源码树。 |

无未通过的门禁。宪章不必升版。

### 设计后复核

- 失败计数未暂停时 TTL **1 天**（规格：1 天内无新的不匹配可回收）。进入暂停后 fail Key TTL 改为 **900 秒**，与 lock 一起到期，避免残留 5 次立刻再锁。未暂停时不得把 TTL 改成 15 分钟。
- `server/modules/auth/router.ts` 直接 import `limit.ts`，不必改 `index.ts`。
- 滑块消耗仍在暂停/过频判定之前，避免未完成滑块时误显示暂停文案。
- `wxLogin` 必须完全绕过本层，否则家庭 NAT 过频会误伤静默进入。
- 本层 Redis 异常放行，不得抄 AI 日额度的失败关闭。

## 项目结构

### 文档（本功能）

```text
specs/039-login-fail-lockout/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── auth-lockout.md
│   └── ui-clients.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 生成；本命令不创建
```

### 源码（仓库根）

```text
server/http/client-source.ts          # 新建：从 ctx 读 X-Real-IP / 套接字地址
server/modules/auth/limit.ts          # 新建：失败计数、暂停、来源窗口、文案、分钟取整
server/modules/auth/router.ts         # 改：captcha / login / register / wxBind / wxRegister 接入；wxLogin 不接入
server/modules/auth/index.ts          # 不改；router 直接 import limit.ts

frontend/src/components/login/        # 核对 ElMessage / SliderCaptcha 已展示 res.message
mobile-h5/src/views/login/            # 核对页面 error 已展示 res.message
mobile-h5/src/components/SliderCaptcha.vue
miniapp/miniprogram/pages/bind/       # 核对绑定/注册提示
miniapp/miniprogram/components/slider-captcha/

docs/用户手册.md                      # 4.2、4.5、登录失败 FAQ
```

**结构决策**: 计数与判定属账号领域，放 `server/modules/auth/limit.ts`，与滑块工具 `server/utils/captcha.ts` 分开。来源头解析与 HTTP 上下文相关，放 `server/http/client-source.ts`。客户端不新开页面。

## 复杂度跟踪

无宪章违规，本节不填。
