# 任务列表：登录口令加密与凭证组件升级

**输入**: `/specs/045-login-crypto-upgrade/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)、[spec.md](./spec.md)、[research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)  
**测试**: 规格无强制自动化门禁；验收按 [quickstart.md](./quickstart.md) 手工冒烟（本列表不写单测任务）

**组织方式**: 按用户故事分组，以便每个故事可独立实现与测试。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1～US3）
- 描述中含确切文件路径

## 路径约定

- 后端：`server/`
- 电脑：`frontend/`
- 移动端 H5：`mobile-h5/`
- 小程序：`miniapp/`

---

## 阶段 1：准备（共享基础设施）

**目的**: 确认落点与现网接口，不新增环境变量、不改公开路径

- [x] T001 核对现网落点：`server/modules/auth/service.ts` 的 `decryptPasswordCipher` / `updateEncryptionKey`、`server/database/ensureEncryption.ts`、`server/modules/auth/tokens.ts` 的 `jwt.sign`、`server/app.ts` 的 `koa-jwt({ algorithms: ['HS256'] })`、三端 `utils/rsa.ts` 与登录/改密调用；确认 `POST /wxLogin`、`server/utils/cryp.ts` 口令哈希与邀请码不在本切片改动面；本切片不新增环境变量、不改 `/api/v1` 路径与 JSON 字段名、不在换库或轮换时全员吊销已有会话

**检查点**: 改动文件清单与 [plan.md](./plan.md) 源码树一致

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 服务端用 Node 解密口令、签发库升到 9.x；此后客户端换加密实现仍能解开密文，未过期 HS256 令牌仍能验

**⚠️ 关键**: 本阶段完成前，不得开始用户故事的客户端换库

- [x] T002 在 `server/package.json` 一次性完成依赖变更：`jsonwebtoken` 改为 `^9.0.3`、`@types/jsonwebtoken` 对齐 9.x、增加 `pnpm.overrides` 强制 `jsonwebtoken@^9`、移除 `jsrsasign`；执行 `pnpm install` 后锁文件不得再出现 `jsonwebtoken@8` 或 `jsrsasign`；`server/modules/auth/tokens.ts` 保持 `algorithm: 'HS256'` 与现有 TTL
- [x] T003 [P] 把 `server/modules/auth/service.ts` 的 `decryptPasswordCipher` 改为 Node `crypto.privateDecrypt`：`padding` 为 `RSA_PKCS1_OAEP_PADDING`，`oaepHash` 为 `sha256`，密文按 Base64 解码；失败时对用户仍返回现有「账号密码不匹配」或改密失败说明，不得区分「密文损坏」与「密码不对」，不得出现「不支持的算法」；删除本文件对 `jsrsasign` 的 import。本切片不另做时序旁路实验
- [x] T004 删除 `server/types/untyped.d.ts` 中的 `declare module 'jsrsasign'`；在 T002、T003 之后于 `server/` 执行 `pnpm run typecheck` 须通过

**检查点**: 旧 jsrsasign 客户端密文仍能登录；升级前签发的未过期 JWT 仍能访问需登录接口。可先发服务端。

---

## 阶段 3：用户故事 1 - 各端口令入口行为保持可用（优先级：P1）🎯 MVP

**目标**: 三端用当前登录公钥加密口令（OAEP+SHA-256，每次密文不同）；提交前再拉 `login_config`，失败中止且不得用缓存公钥；登录/注册/绑定/改密可见行为与现网一致

**独立测试**: 见 [quickstart.md](./quickstart.md) 场景 A、C。请求体无明文口令；配置接口断开时不得发出登录请求。

### 用户故事 1 的实现

- [x] T005 [P] [US1] 重写 `frontend/src/utils/rsa.ts`：`encryptPassword` 改为 `async`，用 `crypto.subtle` 以 SPKI 导入公钥、`RSA-OAEP` + `SHA-256` 加密，输出标准 Base64；去掉 `jsrsasign`
- [x] T006 [P] [US1] 按 T005 同样规则重写 `mobile-h5/src/utils/rsa.ts`
- [x] T007 [US1] 在 `miniapp/package.json` 移除 `jsrsasign`、加入 `rsa-oaep-encryption`；重写 `miniapp/miniprogram/utils/rsa.ts`：加密前 `await wx.getRandomValues` 注入同步 `crypto.getRandomValues`，再用 `importPublicKey` + `sha256` 加密并转 Base64；OAEP 种子不得用 `Math.random`。微信构建 npm 失败则把该包 `dist` 落到 `miniapp/miniprogram/utils/`
- [x] T008 [US1] 改 `frontend/src/routes/login.tsx`：登录/注册在加密**之前**立刻 `getLoginConfig`；失败提示无法获取登录配置并中止，不得使用 `publicKeyRef` 进页缓存；成功后再 `await encryptPassword`（依赖 T005）
- [x] T009 [US1] 改 `frontend/src/components/ProfileDialog.tsx`：改密拉配置失败即停；成功才加密旧/新口令（依赖 T005）
- [x] T010 [P] [US1] 改 `mobile-h5/src/views/login/LoginView.tsx`：与 T008 相同的提交前拉钥规则（依赖 T006）
- [x] T011 [P] [US1] 改 `mobile-h5/src/views/mine/MineView.tsx`：改密拉配置失败即停（依赖 T006）
- [x] T012 [US1] 改 `miniapp/miniprogram/pages/bind/index.ts`：绑定已有账号与注册并绑定在加密前再拉配置，不得只用 `onLoad` 缓存（依赖 T007）
- [x] T013 [US1] 改 `miniapp/miniprogram/pages/mine/index.ts`：改密拉配置失败即停（依赖 T007）
- [x] T014 [P] [US1] 从 `frontend/package.json` 与 `mobile-h5/package.json` 移除 `jsrsasign` 与 `@types/jsrsasign` 并更新锁文件

**检查点**: 三端正确密码可登录/绑定/改密；错误密码仍为现有中文说明；提交前断网配置接口则不发出密文请求

---

## 阶段 4：用户故事 2 - 关闭口令解密与令牌组件的已知公开漏洞（优先级：P1）

**目标**: 四端交付依赖不再包含 CVE-2024-21484 的口令加解密组件，也不再包含 jsonwebtoken 8.x；小程序不再加载 jsrsasign 分包

**独立测试**: 见 quickstart 场景 B。锁文件与 `miniprogram_npm` / `packageCrypto` 中搜不到 jsrsasign 与 jsonwebtoken@8。

### 用户故事 2 的实现

- [x] T015 [US2] 默认删除加密分包：改 `miniapp/script/prune-npm.js` 去掉 jsrsasign 搬家；从 `miniapp/miniprogram/app.json` 删除 `packageCrypto` 及其 preload；从 `miniapp/project.config.json` 去掉 `miniprogram_npm/jsrsasign` 的 pack ignore；删除 `miniapp/miniprogram/packageCrypto/jsrsasign/`。仅当主包体积超过微信限制时才允许保留空的 `packageCrypto` 占位，且**不得**再拷贝 jsrsasign
- [x] T016 [US2] 全仓库检索确认 `frontend/`、`mobile-h5/`、`miniapp/`、`server/` 的 `package.json` 与锁文件均无 `jsrsasign`、`server` 锁文件无 `jsonwebtoken@8`；`server/app.ts` 的 `koa-jwt` 仍为 `algorithms: ['HS256']`

**检查点**: 依赖审查对应 CVE 检出为 0；升级前未过期登录态仍可用（与 T002 一并回归）

---

## 阶段 5：用户故事 3 - 登录密钥定时轮换且宽限期内提交仍成功（优先级：P2）

**目标**: 每天北京时间 02:00 自动轮换；上一把私钥最多一把、宽限 30 分钟；管理员手动轮换同一套规则；多进程行锁；上线不立刻换。提交前拉钥已由 T008–T013 交付，本阶段只验轮换窗口与宽限。

**独立测试**: 见 quickstart 场景 D、E。宽限内旧公钥密文能登录；过期不能；01:50 手动换后 02:00 仍自动再换。

### 用户故事 3 的实现

- [x] T017 [US3] 扩展 `server/database/schema/auth.ts` 的 `encryptions`：新增 `rotatedAt`（毫秒，非空）、`previousPrivateKey`（可空）、`previousUntil`（可空）；约束「`public_key` / `private_key` 非空；模数不少于 2048 位；`previous_private_key` 与 `previous_until` 必须同空或同有；不存上一把公钥」
- [x] T018 [US3] 新增 `server/database/migrations/0003_encryption_rotate.sql` 与对应 `.down.sql`：`ALTER TABLE encryptions` 加三列；现有行 `rotated_at` 回填为迁移时刻（避免上线立刻轮换）；回滚删除三列
- [x] T019 [US3] 扩展 `server/database/ensureEncryption.ts`：首次生成当前钥时写入 `rotated_at = now`、`previous_*` 为空；导出带事务 `SELECT … FOR UPDATE` 的 `rotateEncryptionKey`：生成新 2048 位密钥对，`previous_private_key ←` 原私钥，`previous_until ← now + 30 分钟`，写入新公私钥与 `rotated_at ← now`（再次轮换覆盖更早的上一把）
- [x] T020 [US3] 改 `server/modules/auth/service.ts`：`decryptPasswordCipher` 先解当前私钥，失败且 `previous_until > now` 再解上一把；`previous_until <= now` 时把 `previous_*` 置空；`updateEncryptionKey` 调用 `rotateEncryptionKey`，管理员成功路径继续 `writeActionLog({ action: 'encryption_rotate' })`
- [x] T021 [US3] 新建 `server/modules/auth/encryption-rotate.ts`：时区 `Asia/Shanghai`；若现在不早于当天 02:00 且 `rotated_at` 早于当天 02:00 则轮换（当天 02:00 之后才起来的进程须补跑）；每 10 分钟检查一次，启动先跑一次；过期则清 `previous_*`；自动轮换只打日志，不写 `action_logs`
- [x] T022 [US3] 在 `server/app.ts` 的 `connectDB().then` 中与 `startSecurityEventRetention` 一起启动 `startEncryptionRotate`

**检查点**: 迁移后未到下一个 02:00 时公钥不变；到点后 `login_config` 换新钥；宽限 30 分钟行为符合规格

---

## 阶段 6：打磨与横切

**目的**: 类型检查与全路径验收；手册默认不改

- [x] T023 [P] 在 `server/` 执行 `pnpm run typecheck`；确认 `frontend/`、`mobile-h5/` 现有 check/lint 脚本可通过；小程序至少保证 `miniapp/miniprogram/utils/rsa.ts` 及绑定/改密页在微信开发者工具中能编译
- [x] T024 对照 `docs/用户手册.md` 第 4 章：可见流程无需改写则不改文件；仅当实现后文案与手册冲突才同步（FR-016）
- [ ] T025 按 [quickstart.md](./quickstart.md) 跑场景 A–F：三端口令入口（含非英文口令）、依赖审查、提交前公钥、轮换宽限、上线不立刻换、039 暂停/过频与静默进入回归；确认失败提示仍不区分密文损坏与密码不对；`GET /common/login_config` 只下发当前公钥、`PUT /common/encryption` 仍仅管理员；`wxLogin` 与 `server/utils/cryp.ts` 未被改动；轮换或换库不得全员吊销已有会话；官网与旧 `mobile/` 未动

**检查点**: quickstart 全部场景通过；公开契约形状未改

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞**全部用户故事
- **用户故事 1（阶段 3）**: 依赖基础能力（服务端已能解开新密文）——MVP
- **用户故事 2（阶段 4）**: 依赖 US1 已去掉三端 jsrsasign 引用；锁文件清理可紧随其后
- **用户故事 3（阶段 5）**: 依赖基础能力（解密函数已在 `service.ts`）；可与 US1 并行改不同文件，但解密「上一把」须在 T003 之后改同一 `decryptPasswordCipher`
- **打磨（阶段 6）**: 依赖所需用户故事均已完成

### 用户故事依赖

- **用户故事 1（P1）**: 基础能力完成后即可开始——客户端换加密；不依赖轮换表
- **用户故事 2（P1）**: 依赖 US1 的换库落地，做依赖清场与分包删除
- **用户故事 3（P2）**: 依赖 T003 的 Node 解密；表结构与调度可与 US1 并行（不同文件），但 T020 与 T003 改同一解密函数，须串行

### 每个用户故事内部

- 无自动化测试任务
- 先工具函数后页面调用
- 先 PC/H5 后小程序（小程序有 npm 构建风险）
- 本故事完成后再进入下一优先级（P1 之中 US1 → US2，然后 P2 的 US3；US3 表迁移可提前到 US1 之后插入）

### 并行机会

- T002（`package.json`）与 T003（`service.ts`）可并行；T004 依赖二者完成后再 typecheck
- T005、T006 可并行；T007 小程序可同时进行
- T008 与 T009 在 T005 之后可并行
- T010 与 T011 在 T006 之后可并行
- T012 与 T013 在 T007 之后可并行
- T014 可与页面改动并行（package.json）
- T023 可与手册判断并行

---

## 并行示例：用户故事 1

```bash
# 三端同时改 rsa 工具（不同工程）：
任务: T005 frontend/src/utils/rsa.ts
任务: T006 mobile-h5/src/utils/rsa.ts
任务: T007 miniapp/miniprogram/utils/rsa.ts

# T005/T006 完成后同时改页面：
任务: T008 frontend/src/routes/login.tsx 与 T009 ProfileDialog.tsx
任务: T010 mobile-h5 LoginView.tsx 与 T011 MineView.tsx
```

---

## 实施策略

### 先做 MVP（用户故事 1 + 基础解密）

1. 完成阶段 1：准备
2. 完成阶段 2：服务端 Node 解密 + JWT 9（可先发）
3. 完成阶段 3：三端换加密与提交前拉钥
4. **停下来验收**：quickstart 场景 A、C
5. 若就绪可演示「换库后仍能登录」

### 增量交付

1. 准备 + 基础能力 → 服务端消 Marvin、JWT 9
2. US1 三端加密 → MVP
3. US2 依赖清场与小程序分包 → 扫描器过关
4. US3 02:00 轮换与 30 分钟宽限
5. quickstart A–E

### 多人并行策略

1. 共同完成准备 + 基础能力
2. 一人改 `service.ts` 解密与后续 US3 轮换（避免同文件冲突）
3. 其他人并行改 PC / H5 / 小程序 `rsa.ts` 与提交点

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- 规格未要求自动化测试，故无契约/集成测试任务
- `service.ts` 上 T003 与 T020 不要两人同时改
- 轮换判断：现在不早于当天北京时间 02:00，且 `rotated_at` 早于当天 02:00
- 上一把最多一把；宽限 30 分钟；`previous_*` 必须同空或同有
- 用户手册第 4 章默认不改
- 每完成一个任务或逻辑组即提交
- 可在 US1 检查点停下独立验收 MVP
