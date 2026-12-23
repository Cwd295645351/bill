# 实现计划：登录口令加密与凭证组件升级

**功能分支**: `045-login-crypto-upgrade` | **日期**: 2026-12-23 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/045-login-crypto-upgrade/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

关掉口令传输加密组件的时序旁路（CVE-2024-21484）和访问凭证库 8.x 的公开漏洞，并让登录 RSA 密钥每天北京时间凌晨 2 点轮换（上一把私钥宽限 30 分钟）：

1. **换实现不换算法**：RSA-OAEP-SHA256 + Base64。服务端 Node `privateDecrypt`；PC / H5 Web Crypto；小程序 `rsa-oaep-encryption` + `wx.getRandomValues`。四端去掉 `jsrsasign`。
2. **jsonwebtoken 9.x**：直接依赖与 overrides 去掉 8.5.1；HS256 与 24 小时 TTL 不变，未过期令牌继续可用。
3. **密钥轮换**：`encryptions` 增加 `rotated_at` / `previous_private_key` / `previous_until`；管理员与自动走同一把带行锁的轮换函数；提交前再拉 `login_config`，失败不得用缓存公钥。

用户手册第 4 章可见流程不改。官网与旧 `mobile/` 不改。先发服务端，再发客户端。

详见 [research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)、[quickstart.md](./quickstart.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js ≥24（`server/`）。电脑 React（`frontend/`）。移动端 H5 React（`mobile-h5/`）。微信小程序原生 + TypeScript（`miniapp/`）。

**主要依赖**: 服务端 Node `crypto`、`jsonwebtoken@^9.0.3`、现有 `koa-jwt`（`algorithms: ['HS256']`）。PC / H5：`crypto.subtle`。小程序：`rsa-oaep-encryption`、`wx.getRandomValues`。移除四端 `jsrsasign`。

**存储**: PostgreSQL `encryptions` 扩列。JWT 吊销与刷新仍用现网 Redis。口令密文不入库。

**测试**: 无强制自动化门禁。按 [quickstart.md](./quickstart.md) 手工验收，含非英文口令（场景 A）与 039 回归（场景 F）。不另做 Marvin 时序实验。

**目标平台**: API `/api/v1`；电脑 `/pc/`；H5 `/mobile/`；小程序同一 API。官网、旧 `mobile/` 不改。

**项目类型**: monorepo 增量。

**性能目标**: 登录/改密体感与改造前一致；加密前多一次 `login_config` 为现网已有接口。凌晨 2 点轮换对家庭用户不可见。

**约束**: 公开契约不删字段、不改成功形状；滑块与 039 不变；不踢已有会话；标识符英文、规格/注释中文；密钥不进 Git。轮换周期写死北京时间 02:00，不做成环境变量。

**规模/范围**: auth 解密与轮换、一张表迁移、三端 `rsa` 工具与提交前拉钥、依赖升级。单人约 2～3 日。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.14.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只换口令传输实现、令牌库版本与密钥生命周期，不重做登录。 | 通过。手册默认不改（FR-016）；变更面见源码树。 |
| II. 多端边界不可混用 | 通过。点名后端、PC、H5、小程序；官网与旧 mobile 不改。 | 通过。无新工程；小程序仍原生，不把 Web Crypto 假设进小程序。 |
| III. 账本隔离与记账权限 | 通过。不改账本与一账号一微信。 | 通过。轮换不解绑、不改哈希、不踢会话。 |
| IV. 公开契约向后兼容 | 通过。路径与 JSON 字段不变；密文编码与现网 Base64 兼容以便先发服务端。 | 通过。见 [contracts/auth-crypto.md](./contracts/auth-crypto.md)。迁移可回滚。 |
| V. 密钥与部署约束 | 通过。不新增环境变量；私钥仍只在库内；JWT_SECRET 规则不变。 | 通过。自动轮换无新密钥配置项。 |
| 技术栈落点 | 通过。逻辑落 `server/modules/auth` 与 `server/database`；客户端只改各端口令工具与提交点。 | 通过。见源码树。 |

无未通过的门禁。宪章不必升版。

### 设计后复核

- 解密不得再 import `jsrsasign`；失败提示不得比现网多泄露。
- 自动轮换用「现在不早于当天 02:00，且 `rotated_at` 早于当天 02:00」判断，时区 Asia/Shanghai；上线回填 `rotated_at = 现在` 避免当天下午立刻换。
- 轮换必须 `SELECT FOR UPDATE`，避免 PM2 双写。
- 宽限期内再轮换只保留刚换下来的上一把。
- 加密前再拉公钥，失败中止；不得用 `publicKeyRef` 旧值提交。
- `koa-jwt` 已用 jsonwebtoken 9 验签；必须把直接依赖 8.5.1 也升到 9，并用 overrides 清掉锁文件中的 8.x。
- 小程序 OAEP 种子必须来自 `wx.getRandomValues`。
- 自动轮换只打日志；`action_logs` 仅管理员手动轮换。

## 项目结构

### 文档（本功能）

```text
specs/045-login-crypto-upgrade/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── auth-crypto.md
│   └── ui-clients.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 生成；本命令不创建
```

### 源码（仓库根）

```text
server/database/schema/auth.ts                 # encryptions 加 rotated_at / previous_*
server/database/migrations/0003_*.sql          # 扩列；现有行回填 rotated_at
server/database/ensureEncryption.ts            # 首次生成写入 rotated_at；导出带行锁的 rotate
server/modules/auth/encryption-rotate.ts       # 新建：02:00 调度、过期清上一把
server/modules/auth/service.ts                 # Node 解密（当前钥 + 宽限上一把）；手动轮换走同一函数
server/app.ts                                  # connectDB 后启动调度
server/package.json                            # 去掉 jsrsasign；jsonwebtoken ^9；overrides
server/types/untyped.d.ts                      # 删除 jsrsasign 声明

frontend/src/utils/rsa.ts                      # Web Crypto；async
frontend/src/routes/login.tsx                  # 加密前再拉配置
frontend/src/components/ProfileDialog.tsx      # 拉配置失败即停
frontend/package.json                          # 去掉 jsrsasign

mobile-h5/src/utils/rsa.ts
mobile-h5/src/views/login/LoginView.tsx
mobile-h5/src/views/mine/MineView.tsx
mobile-h5/package.json

miniapp/package.json                           # 去掉 jsrsasign；加入 rsa-oaep-encryption
miniapp/miniprogram/utils/rsa.ts               # 新库 + wx.getRandomValues
miniapp/miniprogram/pages/bind/index.ts        # 提交前再拉配置
miniapp/miniprogram/pages/mine/index.ts
miniapp/script/prune-npm.js                    # 去掉 jsrsasign 搬家
miniapp/miniprogram/app.json                   # 删除 packageCrypto（默认）
miniapp/project.config.json                    # 去掉 jsrsasign pack ignore
```

**结构决策**: 密钥生成与行锁轮换跟表放在 `ensureEncryption.ts`；日历调度单独 `encryption-rotate.ts`，对齐安全事件清理的启动方式。客户端各端继续自备 `rsa.ts`，不抽跨工程包。小程序默认删除 `packageCrypto`；仅当主包超过微信体积限制时才允许空占位，且不得再放入 jsrsasign。

## 复杂度跟踪

无宪章违规，本节不填。
