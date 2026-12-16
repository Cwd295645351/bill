# 契约：运营后台信息架构扩展

**基础路径**: `/api/v1`  
**响应形状**: `{ retCode, message, data }`；成功 `retCode === 0`。  
**管理鉴权**: 与 023 相同，`requireAdmin`；失败 `data` 为 `null`，`message` 为「未配置管理员」或「非管理员没有权限」。  
**改动端**: 后端扩展 `/admin`；PC 消费。H5 / 小程序 / 官网不调用新路径。  
**兼容**: 登录成功体形状不变。2026-12-16 起管理响应不再返回金额、成员名单，以及成功类安全事件的来源；这是对 023 管理字段的收窄，PC 后台与接口一并改。

分页：`page` 从 1，默认 20，上限 100。时间均为毫秒。东八区日界与 023 `shanghaiRange` 一致。

---

## `GET /api/v1/admin/overview`（扩展）

既有 `range=7|30` 行为不变。成功 `data` 不得含 `expenseSum`、`incomeSum`，记账趋势只含 `date` 与 `count`。**追加**：

| 字段 | 类型 | 说明 |
|------|------|------|
| todayLoginFailCount | number | 东八区今日 `password_mismatch` 条数 |
| todayPauseCount | number | 东八区今日 `login_paused` 条数 |
| activeStreamCount | number | 本进程在跑助手流路数，≥ 0 |

不得把过频、滑块错误、微信需绑定计入 `todayLoginFailCount`。

---

## `GET /api/v1/admin/security-events`

| 参数 | 说明 |
|------|------|
| beginDate / endDate | 可选，毫秒时间戳起止（与流水/概览区间字段同名）；缺省为东八区今日 |
| range | 可选 `7` / `30`；若提供则忽略 `beginDate` / `endDate`，取近 N 日（与总览日界相同） |
| action | 可选，单一种类 |
| outcome | 可选 `success` / `error` |
| keyword | 可选，匹配 loginName 或用户名/昵称 |
| userId | 可选，精确匹配；用于用户详情跳转 |
| page / pageSize | 分页，按 `createdAt` 倒序 |

成功 `data`: `{ list, total, page, pageSize }`。

列表项：`id`、`createdAt`、`action`、`outcome`、`loginName`、`userId`、`userName`、`channel`、`source`、`detail`。

`source` 仅在 `password_mismatch`、`login_paused`、`login_paused_reject`、`source_rate_limited`、`wechat_bind_error` 时为来源原文，其余种类必须为 `null`。超过 180 天的行必须已删除，列表中不得出现。

不得返回密码、openid、token、滑块坐标。非管理员不得拿到本列表。

---

## `GET /api/v1/admin/action-logs`

| 参数 | 说明 |
|------|------|
| scope | 可选 `admin`（缺省）/ `bill` |
| action | 可选 |
| billId | 可选；账本详情时间线必传 |
| beginDate / endDate 或 range | 同安全事件；缺省不限时间、仅分页 |
| page / pageSize | 分页，按 `createdAt` 倒序 |

成功 `data`: `{ list, total, page, pageSize }`。

列表项：`id`、`createdAt`、`scope`、`action`、`actorUserId`、`actorName`、`billId`、`targetUserId`、`targetUserName`、`targetKind`、`targetId`、`summary`。

不得返回密钥。管理操作页使用 `scope=admin`；账本详情使用 `scope=bill&billId=`。

---

## `GET /api/v1/admin/ai-audits`（扩展）

023 参数保留。**追加**：

| 参数 | 说明 |
|------|------|
| capability | 可选；如 `parse-batch` / `parse-one` / `parse-image` / `annual-narrative` / `chat` |
| errorCategory | 可选 |
| result | 可选 `success` / `error` / `aborted`。`aborted` 表示 `error_category=aborted`；`error` 表示失败且不是 aborted |
| billKeyword | 可选，匹配账本名称 |
| userId | 可选，精确匹配 |
| beginDate / endDate | 可选，毫秒时间戳（与流水/概览区间字段同名） |
| range | 可选 `7` / `30`，与总览窗口对齐 |

`outcome` 查询参数保留为 023 的 `success` / `error`（`error` 含 aborted，以兼容旧客户端）；新 UI 用 `result`。

列表项追加：`intent`（可 null）、`billName`（023 已有则保持）。

界面：`errorCategory === 'aborted'` 显示「已停止」，不得显示「失败」。

---

## `GET /api/v1/admin/ai-audits/export`

查询参数与列表相同（忽略 page/pageSize）。  
响应：`text/csv; charset=utf-8`，`Content-Disposition: attachment; filename="ai-audits.csv"`。  
最多 5000 行数据（不含表头），按 `createdAt` 倒序。  
命中总数 > 5000 时仍返回前 5000 行，并设：

- `X-Export-Truncated: 1`
- `X-Export-Total: <命中总数>`

前端必须根据截断头提示，不得静默少导。  
CSV 列：时间、用户、账本、能力、结果（success/error/aborted）、错误分类、intent、耗时、用量三列、当日序号、是否打上游。不得含 prompt、正文、密钥。

鉴权失败时仍返回 JSON `ResModel`，不是 CSV。

---

## `GET /api/v1/admin/users/:id`（扩展）

`recentAi` 每项追加 `billName`（账本已删则空串或「已删除账本」类短文案，不得只留内部 id 而无名称尝试）。  
用户汇总不得含 `incomes`、`expenses`。  
**追加** `recentSecurity`: 最多 10 条安全事件摘要（字段同安全事件列表项子集，但 `source` 一律为 `null`）。仅 `userId` 匹配；不含无用户的过频。

---

## `GET /api/v1/admin/bills/:id`（扩展）

账本汇总不得含 `expenseSum`、`incomeSum`、`members`。  
**追加** `memberEvents`: 该账本全部 `scope=bill` 记录，按 `createdAt` 倒序一次返回（家庭规模，不设 50 条上限）。每项只含 `id`、`createdAt`、`action`，不得含操作者、对象姓名或用户编号。不得返回流水正文。不得提供移除成员的写接口。

---

## 内部写入行为（非新公开路径）

调用方在业务成功或规格要求的拒绝点调用 `writeSecurityEvent` / `writeActionLog`。失败只打日志。控制台 `[security-event]` 只含时间、种类、结果和端，不得含登录名或来源。库内仍保存来源原文，直到 180 天清理。

| 触发 | action |
|------|--------|
| `POST /common/login` 密码不匹配 | `password_mismatch` / error |
| 同上成功 | `login_password` / success |
| 达到失败上限写入暂停 | `login_paused` / error |
| 暂停期内再提交 | `login_paused_reject` / error |
| 来源过频：`login` / `register` / `wxBind` / `wxRegister`（`detail=pwd`）、`GET /captcha`（`detail=cap`）、`POST /wxLogin`（`detail=wx`） | `source_rate_limited` / error |
| `wxLogin` 成功 | `login_wechat` / success |
| `wxLogin` 需绑定 | `wechat_need_bind` / error |
| `wxBind` 密码不匹配 | `password_mismatch` / error |
| `wxBind` 成功 | `wechat_bind` / success |
| `wxBind` 其它失败 | `wechat_bind_error` / error |
| `POST /common/logout` | `logout` / success |
| 改密并吊销 | `tokens_revoked` / success |
| 默认类型增改删成功 | 对应 catalog_* |
| 密钥轮换成功 | `encryption_rotate` |
| `createBill` 成功 | `member_create` |
| `joinBill` 成功 | `member_join` |
| `quitBill` 成功 | `member_quit` |
| `removePerson` 成功 | `member_remove` |

滑块失败、用户名格式错误、注册成功路径：不写安全事件。注册/开户**过频拒绝**仍须写 `source_rate_limited`。  
`writeAiAudit` 可选 `intent`，仅 chat。

## 明确不改

| 项 | 说明 |
|----|------|
| 登录成功 JSON 形状 | 不变 |
| 暂停/过频 `message` 文案 | 不变 |
| Redis 失败计数与 TTL | 不变 |
| 总览 `range` 仅 7/30 | 不变 |
| H5 / 小程序 / 官网 | 无新管理调用 |
| 管理员解锁、解绑、改日额度 | 不提供 |
