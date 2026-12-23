# 研究记录：登录口令加密与凭证组件升级

**功能分支**: `045-login-crypto-upgrade`  
**日期**: 2026-12-23

## 1. 口令加解密：去掉 jsrsasign，不升 11.x

**决策**: 四端移除 `jsrsasign`。服务端用 Node `crypto.privateDecrypt`（OAEP + SHA-256）解密。电脑网页与 H5 用 Web Crypto `crypto.subtle` 加密。小程序没有 `crypto.subtle`，用 `rsa-oaep-encryption`（node-forge 裁剪、仅公钥加密，输出与 Web Crypto 兼容）+ `wx.getRandomValues` 注入同步 `getRandomValues`。线格式保持 RSA-OAEP-SHA256 密文的标准 Base64，与现网 `hextob64` 等价，允许服务端先于客户端发布。

**理由**: CVE-2024-21484 是纯 JS 解密时序旁路。jsrsasign 11.x 的修复是删除 RSA/OAEP 加解密，升版本会直接报 `unsupported key or algorithm`。Marvin 要的是解密预言机；客户端只加密、不持有私钥。OpenSSL / Web Crypto 是该漏洞的官方替代。口令密文不落库，解开后立刻 scrypt，没有历史密文要迁。

**备选方案**:

- 升 jsrsasign 11.x 继续加解密 — 接口已删除 — 否决。
- 全端 node-forge — 体积大，服务端多一层 JS 解密， Marvin 类风险仍在服务端 — 否决。
- 改 PKCS#1 v1.5 — 比 OAEP 更弱 — 否决。
- 取消传输层之上的口令加密、只靠 HTTPS — 违反规格「不得只依赖传输层」— 否决。

## 2. 小程序随机数与分包

**决策**: 加密前 `await wx.getRandomValues`，把结果填进同步 `crypto.getRandomValues`，再调用 `rsa-oaep-encryption`。OAEP 种子不得用 `Math.random`。若微信「构建 npm」吃不下该包的 ESM/TS 产物，将其 `dist` 落到 `miniprogram/utils/` 再引用。默认从主包引用并删除 `packageCrypto` 分包、裁剪脚本里的搬家逻辑；仅当主包超过微信体积限制时才允许保留空占位，且不得再拷贝 jsrsasign。

**理由**: 小程序无 Web Crypto；弱随机会削弱「每次密文不同」。现有 `packageCrypto` 只为撑不下的 jsrsasign-all 服务。

**备选方案**:

- 继续 jsrsasign 分包只加密 — 扫描器仍报 CVE-2024-21484 — 否决。
- jsencrypt — 默认 PKCS#1 v1.5，且随机数在小程序上常退回 `Math.random` — 否决。

## 3. jsonwebtoken 升到 9.x

**决策**: `server` 直接依赖改为 `jsonwebtoken@^9.0.3`，`@types/jsonwebtoken` 对齐 9。`pnpm.overrides` 强制 `jsonwebtoken@^9`，避免锁文件里再出现 8.5.1。`jwt.sign` 已写死 `HS256`，`koa-jwt` 已写死 `algorithms: ['HS256']`，`JWT_SECRET` 不少于 32 字节。调用代码不改算法。现网 `koa-jwt@4.0.4` 已解析到 jsonwebtoken 9.0.3，真正还停在 8.5.1 的是 `tokens.ts` 的直接依赖。

**理由**: 8.x 的 CVE-2022-23540/23539/23541 均在 9.0.0 修复。本仓库只用 HS256，公开利用条件当前不成立，但直接依赖 8.5.1 会被扫描器报。9.x 对已签发 HS256 令牌仍可验。

**备选方案**:

- 只 overrides 不改直接依赖 — `package.json` 仍写 8.x，审查口径不清 — 否决。
- 换成非对称 JWT — 超出规格 — 否决。

## 4. 登录密钥表：当前钥 + 一把上一把私钥

**决策**: `encryptions` 仍一行。新增 `rotated_at`（毫秒）、`previous_private_key`、`previous_until`。不存上一把公钥。迁移时现有行 `rotated_at` 回填为迁移时刻，避免上线立刻轮换。解密先当前私钥，失败且 `previous_until > now` 再试上一把；都失败对用户仍是「账号密码不匹配」。宽限 30 分钟后把 `previous_*` 置空。再次轮换时用当前私钥覆盖上一把（只留刚换下来的那一把）。

**理由**: 规格实体是单数「上一把」。连换两次可丢掉被泄漏的钥。双钥链（宽限期内全留）会让泄漏钥最多再活 30 分钟 — 已否决。

**备选方案**:

- 多行历史表 — 过重，规格只要一把上一把 — 否决。
- 宽限期内禁止再轮换 — 紧急更换被挡住 — 否决。

## 5. 轮换互斥与凌晨 2 点调度

**决策**: 轮换（管理员与自动）走同一函数：事务内 `SELECT … FOR UPDATE`，生成新钥，当前私钥写入 `previous_*` 且 `previous_until = now + 30min`，写入新公私钥与 `rotated_at`。自动任务在 `connectDB` 成功后启动，风格对齐 `startSecurityEventRetention`：启动先检查一次，之后每 10 分钟检查。时区 **Asia/Shanghai**。规则：若「现在 ≥ 当天北京时间 02:00」且 `rotated_at` **早于当天 02:00**，则轮换。因此：

- 上线回填 `rotated_at = 现在`（下午上线则已过当天 02:00）→ 等到**明天** 02:00。
- 管理员 01:50 手动换 → `rotated_at` 仍早于当天 02:00 → 02:00 再自动换（到点必换）。
- 管理员 03:00 手动换 → 已过当天 02:00 → 当天不再自动换。
- 进程在 02:30 才起来且当天 02:00 尚未轮过 → 补跑一次，避免停机错过整天。

自动轮换只打服务日志，不写 `action_logs`（该表 `actor_user_id` 非空）。管理员 `PUT /encryption` 继续 `writeActionLog(encryption_rotate)`。

**理由**: 规格写死北京时间凌晨 2 点、到点必换、上线不立刻换。用日历日 02:00 比较比「距上次 24 小时」更贴墙钟。数据行锁避免 PM2 多进程各写一把新钥。

**备选方案**:

- 距上次满 24 小时再换 — 与「凌晨 2 点 / 到点必换」不符 — 否决。
- 每进程 `setTimeout` 对准 02:00 只跑一次 — 重启与多进程容易漏或重 — 弱于「每 10 分钟 + 行锁」。
- 自动轮换假造操作人写入 `action_logs` — 污染管理员审计 — 否决。

## 6. 客户端：加密前再拉公钥

**决策**: 登录、注册、绑定、改密在**调用加密函数之前**立刻 `GET /common/login_config`。失败则中止，提示无法获取登录配置，不得回退进页缓存。电脑/H5 的 `encryptPassword` 改为 `async`，内部用 Web Crypto。小程序绑定页不再只在 `onLoad` 缓存一把钥。改密三端已经当场拉配置，改为拉失败即停、成功才加密。

**理由**: 规格 FR-009。滑块过程由 30 分钟宽限兜；真正要防的是过夜开着的登录页。加密前再拉一次，宽限主要吃「config 与 login 两次请求之间」的竞态。

**备选方案**: 进页拉一次、提交失败再用缓存重试 — 规格已否决回退缓存。

## 7. 发布顺序与手册

**决策**: 先发服务端（原生解密 + JWT 9 + 表结构 + 调度），再发 PC / H5 / 小程序。旧 jsrsasign 密文在新解密下仍应能解开。用户手册第 4 章可见流程不改；仅当实现后文案与手册冲突才改手册。

**理由**: 规格边界与 FR-016。密文不落库，没有批量重加密。

**备选方案**: 四端同时发 — 窗口更短但无法回滚服务端单独验证解密 — 不取为首选。
