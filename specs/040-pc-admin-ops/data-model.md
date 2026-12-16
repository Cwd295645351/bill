# 数据模型：PC 运营后台信息架构升级

**功能分支**: `040-pc-admin-ops` | **日期**: 2026-12-16

时间列一律非空毫秒（东八区日界由查询层用既有 `shanghaiRange` 计算）。标识符 UUID `char(36)`。禁止存密码、openid、token、滑块坐标、prompt、响应正文、密钥。

## 实体

### 安全事件（新表 `security_events`）

| 字段 | 类型意向 | 说明 |
|------|----------|------|
| id | CHAR(36) PK | UUID |
| created_at | BIGINT NOT NULL | 写入毫秒 |
| action | VARCHAR(32) NOT NULL | 种类，见 research 第 3 节 |
| outcome | VARCHAR(16) NOT NULL | `success` / `error` |
| login_name | VARCHAR(64) | 规范化登录名；微信静默成功等可空 |
| user_id | CHAR(36) | 已确认用户；密码不匹配且账号不存在时可空 |
| channel | VARCHAR(16) NOT NULL | `pc` / `h5` / `miniapp` / `unknown` |
| source | VARCHAR(128) NOT NULL | 与限流相同的来源原文 |
| detail | VARCHAR(128) | 短中文或过频种类（`pwd`/`cap`/`wx`）；无则空 |

索引：`(created_at)`、`(user_id, created_at)`、`(action, created_at)`、`(login_name, created_at)`。

**今日失败**: `action = 'password_mismatch'` 且 `created_at` 落在东八区今日。  
**今日暂停**: `action = 'login_paused'` 且同上。  
**用户详情最近安全事件**: `user_id = 该用户`，倒序最多 10 条；`user_id` 为空的过频不得出现。

**校验**: `action` 仅允许 research 枚举；写入失败不回滚登录事务。

### 操作记录（新表 `action_logs`）

产品侧「管理操作」与「成员变更」共用此表，用 `scope` 区分，不拆第二张表。

| 字段 | 类型意向 | 说明 |
|------|----------|------|
| id | CHAR(36) PK | UUID |
| created_at | BIGINT NOT NULL | 写入毫秒 |
| scope | VARCHAR(16) NOT NULL | `admin` / `bill` |
| action | VARCHAR(32) NOT NULL | 见下 |
| actor_user_id | CHAR(36) NOT NULL | 操作者 |
| bill_id | CHAR(36) | `scope=bill` 时必填 |
| target_user_id | CHAR(36) | 被加入/退出/移除的用户 |
| target_kind | VARCHAR(16) | 默认类型 `cost` / `income` / `pay_method` |
| target_id | VARCHAR(32) | 默认类型编号 |
| summary | VARCHAR(256) | 如「餐饮 → 吃饭」；密钥轮换固定短句、不含密钥 |

`scope=admin` 的 action：`catalog_create` / `catalog_rename` / `catalog_delete` / `encryption_rotate`。  
`scope=bill` 的 action：`member_create` / `member_join` / `member_quit` / `member_remove`。

索引：`(created_at)`、`(scope, created_at)`、`(bill_id, created_at)`。

**界面文案**: `member_create` → 「创建」；`member_join` → 「加入」。不得混用。

**校验**: 仅成功的业务写之后插入；上线前账本不补 `member_create`。

### AI 调用审计（既有 `ai_call_audits`，增量）

| 字段 | 说明 |
|------|------|
| （既有列） | 不变 |
| intent | **新增，可空 VARCHAR(64)**；仅 chat 且已分类时写入白名单 intent |

`outcome` 仍为 `success` / `error`。`error_category = aborted` 表示用户停止。总览成功率分母仍包含这些行。

### 在跑助手流（非表）

进程内 Map，键 `userId|billId|sessionId`。总览只读 `size`。不持久化。

## 派生视图

### 总览安全摘要

`todayLoginFailCount`、`todayPauseCount`、`activeStreamCount`。趋势窗口字段保持 023，不加自定义起止。

### 安全事件列表行

时间、action、outcome、loginName、userName（有 userId 时昵称优先）、channel、detail。`source` 仅对 `password_mismatch`、`login_paused`、`login_paused_reject`、`source_rate_limited`、`wechat_bind_error` 返回原文，其余为 null。用户详情最近 10 条的 `source` 恒为 null。无 prompt/密钥。超过 180 天的行已删除。

### 管理操作列表行

时间、action、操作者展示名、对象摘要（`summary`）、targetKind/targetId。默认 `scope=admin`。

### 成员时间线行

时间、action。仅该 `bill_id` 且 `scope=bill`。账本详情一次返回该账本全部此类记录，不返回操作者或对象姓名。库内仍可有 `actor_user_id` 与 `target_user_id`。

## 状态与生命周期

- 安全事件：只追加，不改。写入超过 180 天的行由服务启动后按天删除。
- 操作记录：只追加，不改、不删。账本详情读取成员变更时不带出姓名。
- 暂停 Redis 到期：不写解除事件。
- 导出：最多 5000 条快照，不是实体状态。
