# 契约：登录配置、口令密文与密钥轮换

**功能分支**: `045-login-crypto-upgrade`  
**基址**: `/api/v1`  
**兼容**: 不新增路径；不删字段；成功响应形状不变。失败仍为 `retCode != 0`，说明只放在 `message`。

算法与表字段见 [data-model.md](../data-model.md)、[research.md](../research.md)。

## 口令字段

下列接口的 `password`（改密则为旧/新两个口令字段）必须是当前（或宽限期内上一把）登录公钥加密后的 Base64 密文，**不得**为明文。

| 方法 | 路径 | 口令字段 |
|------|------|----------|
| POST | `/common/login` | `password` |
| POST | `/common/register` | `password` |
| POST | `/common/wxBind` | `password` |
| POST | `/common/wxRegister` | `password` |
| POST | `/common/changePassword` | 旧口令与新口令（现有字段名不变） |

解密失败、宽限外旧公钥、密文损坏：对终端用户与现网一致（登录/绑定为「账号密码不匹配」，改密为现有失败说明）。**不得**用 `message` 区分「密文坏了」与「密码错了」，不得出现「不支持的算法」。

滑块、039 暂停与来源限流判定顺序不变。静默 `wxLogin` 不提交口令，本切片不改其契约。

## GET `/common/login_config`

未登录可访问。成功 `data.publicKey` 为**当前**公钥 PEM。不得下发上一把公钥或私钥。

无可用密钥时仍按现网失败 `message`（获取登录配置失败类）。客户端提交前必须再调一次；本次失败不得带着旧 `publicKey` 去加密。

## PUT `/common/encryption`

仅管理员。无请求体。成功 `data` 为空，`message` 为现有「更新密钥成功」。

行为与自动轮换同一套：新当前钥、上一把宽限 30 分钟、只留刚换下来的那一把。必须写管理操作记录 `encryption_rotate`。

非管理员：现有无权限说明，不换钥。

## 访问凭证

`POST /common/login` 等成功签发的访问凭证形状、TTL、刷新与吊销不变。签发库升到 jsonwebtoken 9.x 后，升级前签发、未过期的 HS256 令牌仍须通过 `koa-jwt`（`algorithms: ['HS256']`）。

## 自动轮换

无新公开接口。每天北京时间 02:00 由服务端内部执行，对客户端只体现为之后 `login_config` 的 `publicKey` 变化。
