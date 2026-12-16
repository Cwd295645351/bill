# 研究记录：PC 运营后台信息架构升级

**功能分支**: `040-pc-admin-ops`  
**日期**: 2026-12-16

## 1. 两张业务表，不把登录防护 Redis 当历史

**决策**: 新建 PostgreSQL 表 `security_events`（安全事件）与 `action_logs`（管理操作 + 成员变更，用 `scope` 区分）。登录失败计数与暂停 TTL 仍只在 Redis，总览「今日失败 / 今日暂停」从 `security_events` 按东八区自然日计数，不扫 Redis。

**理由**: 规格要可翻历史；Redis 有 TTL，暂停最多约 15 分钟，无法支撑「今日」对账。成员变更与管理操作量小，与安全事件分表避免高基数登录行拖慢管理操作查询。

**备选方案**:

- 只扫 Redis 做快照：过了暂停窗口数字归零，违反 US1 — 否决。
- 一张 `ops_events` 用 category 混存：实现少一张表，但安全事件筛选与管理操作索引互相干扰 — 不取。
- 三张表（安全 / 管理 / 成员）：查询账本详情仍要单独表，收益有限 — 不取。

## 2. 写入失败不影响主流程

**决策**: `writeSecurityEvent` / `writeActionLog` 对齐 `writeAiAudit`：先打控制台前缀（`[security-event]` / `[action-log]`），再异步入库；捕获错误只 `console.error`，调用方不 await 失败、不改返回值。暂停判定、登录、建账、改默认类型仍按现网成功或失败。

**理由**: FR-006；家庭账不能因为审计库抖动把全员锁在门外。

**备选方案**: 同步写入失败则拒绝登录 — 可用性差于规格 — 否决。

## 3. 安全事件 `action` 枚举与今日口径

**决策**: `action` 即种类，列表筛选直接用它。与澄清对齐：

| action | 含义 | 计入今日失败 | 计入今日暂停 |
|--------|------|--------------|--------------|
| `password_mismatch` | 密码登录或绑定已有账号「账号密码不匹配」 | 是 | 否 |
| `login_password` | 密码登录成功 | 否 | 否 |
| `login_paused` | 失败次数达到上限，暂停开始 | 否 | 是 |
| `login_paused_reject` | 已在暂停期内被拒绝 | 否 | 否 |
| `source_rate_limited` | 来源过频拒绝。现网三种窗口都记：密码类 `pwd`（login / register / wxBind / wxRegister）、拉题 `cap`（GET /captcha）、微信静默 `wx`（POST /wxLogin）。`detail` 为 `pwd` / `cap` / `wx` | 否 | 否 |
| `login_wechat` | 微信静默登录成功 | 否 | 否 |
| `wechat_need_bind` | 微信需要绑定 | 否 | 否 |
| `wechat_bind` | 绑定已有账号成功 | 否 | 否 |
| `wechat_bind_error` | 绑定已有账号失败且不是密码不匹配（如账号已绑其他微信） | 否 | 否 |
| `logout` | 退出登录 | 否 | 否 |
| `tokens_revoked` | 改密等导致凭证失效（与 logout 同时发生时各写一条或 logout 兼记，实现时 logout 路径只写 `logout`，改密路径写 `tokens_revoked`） | 否 | 否 |

滑块校验失败、用户名格式错误**不写**安全事件（规格未列入，且今日失败不含滑块错误）。暂停到期不写解除事件。

**理由**: 总览两个数字必须可点进单一筛选；把「密码不匹配」从笼统的登录失败里拆出来，避免暂停拒绝把失败数打满。

**备选方案**: `action=login_password` + `outcome=error` 表示一切登录失败 — 暂停拒绝会混进今日失败 — 否决。

## 4. 来源与端

**决策**: `source` 存 `readClientSource(ctx)` 的原文（IP 或 `unknown`）。管理列表只对 `password_mismatch`、`login_paused`、`login_paused_reject`、`source_rate_limited`、`wechat_bind_error` 返回该原文，其余种类返回 null。用户详情最近安全事件一律不返回来源。控制台 `[security-event]` 只打时间、种类、结果和端。`channel` 尽力从 User-Agent / Referer / Origin 推断 `pc` / `h5` / `miniapp`，无法判断则为 `unknown`。不新增必填请求头，不改三端登录契约。安全事件保留 180 天，服务启动后按天删除更早的行；管理操作不清理。

**理由**: 撞库排查仍要对上同一公网来源；成功登录的来源和长期留存对排障没有必要。控制台日志的读者比后台更宽，不打印来源和登录名。

**备选方案**: 要求客户端传 `X-Client-Channel` — 破坏「不改契约」— 否决。全部种类都返回来源并长期保留 — 超出排障需要 — 不取。哈希来源 — 管理员无法判断失败是否来自同一公网 — 否决。

## 5. `action_logs` 用 scope 兼管后台写操作与成员时间线

**决策**:

- `scope=admin`：`catalog_create` / `catalog_rename` / `catalog_delete` / `encryption_rotate`
- `scope=bill`：`member_create`（新建账本，界面文案「创建」）/ `member_join` / `member_quit` / `member_remove`

管理操作页默认 `scope=admin`。账本详情时间线 `scope=bill` 且 `billId=` 该账本，响应只含时间与动作，不含操作者或对象姓名。上线前账本不补 `member_create`。

**理由**: FR-013 默认只看后台写操作；FR-014 要求「创建」与「加入」文案不同。

**备选方案**: 成员变更只存在账本详情内存计算 — 无法满足可检索与退出后仍可见 — 否决。

## 6. AI 审计：`intent` 列、「已停止」筛选、导出 5000 行 CSV

**决策**:

- `ai_call_audits` 增加可空 `intent`（varchar 64）。仅 `capability=chat` 且已完成意图分类（含规则快拒）时写入白名单值；`writeAiAudit` 增加可选字段。仍不落 prompt/正文。控制台 `[ai-audit-intent]` 可保留。
- 库内 `outcome` 仍为 `success` | `error`。`error_category=aborted` 时界面结果为「已停止」。列表增加 `result=aborted`（或等价 `errorCategory=aborted`）筛选；`outcome=error` 不含已停止时由前端或服务端排除 `aborted`。
- 导出：`GET /api/v1/admin/ai-audits/export`，筛选与列表相同，`text/csv`，最多 **5000** 行（按时间倒序取前 5000）。若命中总数大于 5000，响应头 `X-Export-Truncated: 1` 与 `X-Export-Total`，前端必须提示已截断。列与列表一致，另加 `intent`；不含 prompt/密钥。

**理由**: 规格把导出上限交给本计划；5000 足够家庭账对账。`aborted` 已是 038 写入口径，不必改 outcome 枚举以免破坏总览成功率分母（失败仍含已停止）。

**备选方案**: 改 `outcome=aborted` — 总览成功率公式要改 023 口径 — 否决。前端纯客户端导出当前页 — 只能 20 条，对不上对账 — 否决。

## 7. 在跑流与跨 Tab 跳转

**决策**: 总览 `activeStreamCount` 直接调用现有 `activeStreamCount()`（本进程 Map 大小）。PC 运营页仍单路由多 Tab；`Admin.vue` provide 跳转载荷（目标 Tab + 筛选），总览点失败/暂停、用户详情点最近 AI / 最近安全事件时切换 Tab 并带筛选。不改 URL 结构（现网后台无多路由）。

**理由**: 规格要跳转且「不改 URL」来自实现方案；家庭单实例部署下进程内计数足够。

**备选方案**: 独立路由 `/layout/admin/security` — 要动 023 路由约定，非必须 — 不取。把在跑流写入 Redis — 多一跳且本切片无多实例需求 — 不取。

## 8. 迁移

**决策**: 新增 `server/database/migrations/0002_admin_ops.sql` 与对应 `.down.sql`，并登记 `_journal.json`。启动仍 `runMigrations`。禁止无迁移改表。

**理由**: 宪章 IV 与现网 0000/0001 方式一致。

**备选方案**: 启动 `ensureXxxSchema` 手写 DDL — 031 之后已废弃 — 否决。
