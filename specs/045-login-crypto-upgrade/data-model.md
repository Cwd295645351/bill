# 数据模型：登录口令加密与凭证组件升级

**功能分支**: `045-login-crypto-upgrade` | **日期**: 2026-12-23

口令密文与访问凭证不入库。本切片只扩展登录密钥表。口令哈希、邀请码、JWT 载荷形状不变。

## 实体

### 当前登录密钥（`encryptions` 一行）

现网已有表，仍全局一行。同一时刻只有一对当前公钥/私钥。

| 字段 | 说明 |
|------|------|
| id | 现有主键 |
| public_key | 当前公钥 PEM（SPKI），仅此字段经 `GET /common/login_config` 下发 |
| private_key | 当前私钥 PEM（PKCS#1），只留服务端 |
| rotated_at | 当前钥生效毫秒时间戳。迁移时现有行回填为迁移时刻；新建钥为生成时刻 |
| previous_private_key | 刚换下来的上一把私钥，可空 |
| previous_until | 上一把失效毫秒时间戳，可空 |

**校验**:

- `public_key` / `private_key` 非空；模数不少于 2048 位（沿用现有 `ensureEncryptionKey`）。
- `previous_private_key` 与 `previous_until` 必须同空或同有。
- 不存上一把公钥。

**轮换（管理员与自动同一函数）**:

1. 事务内锁定该行。
2. 生成新 2048 位密钥对。
3. `previous_private_key ←` 原 `private_key`，`previous_until ← now + 30 分钟`。
4. 写入新公私钥，`rotated_at ← now`。
5. 更早的上一把被覆盖，立即不可再解密。

**清除上一把**:

- 解密或定时检查时，若 `previous_until <= now`，将 `previous_private_key` 与 `previous_until` 置空。
- 不得把过期上一把留在可检索存储里。

**自动轮换是否该跑**（时区 Asia/Shanghai）:

- 记 `todayTwo =` 当天 02:00:00。
- 若 `now >= todayTwo` 且 `rotated_at < todayTwo` → 执行轮换。
- 否则不换。上线回填使当天下午部署不会立刻换；停机错过 02:00 则稍后补跑。

**首次生成**: 表空或钥损坏/不足 2048 位时，现有 `ensureEncryptionKey` 生成当前钥并设 `rotated_at = now`，`previous_*` 为空。第一次自动轮换仍等下一个 02:00。弱钥替换不是本切片的「上线立刻轮换」。

### 口令密文

一次性请求字段。算法：RSAES-OAEP，MGF1 与摘要均为 SHA-256。编码：密文字节的标准 Base64。不入库。同一明文每次编码结果必须不同。

### 访问凭证

现有 JWT（HS256，约 24 小时）+ Redis 刷新凭证。本切片只换签发库版本，不改载荷字段、TTL、吊销前缀。

## 状态

```text
无密钥 --首次生成--> 仅当前钥
仅当前钥 --轮换--> 当前钥 + 上一把（宽限 30 分钟）
当前钥 + 上一把 --宽限到期清掉上一把--> 仅当前钥
当前钥 + 上一把 --再次轮换--> 当前钥 + 新的上一把（更早的丢掉）
```

## 迁移与回滚

- 新迁移接 `0002_admin_ops`：`ALTER TABLE encryptions` 加三列；现有行 `rotated_at` 回填为当前毫秒。
- 回滚：删三列。回滚窗口内不要依赖上一把解密。
- 禁止无迁移改表。
