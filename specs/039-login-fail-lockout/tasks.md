# 任务列表：登录失败暂停与来源限流

**输入**: `/specs/039-login-fail-lockout/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)、[spec.md](./spec.md)、[research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)  
**测试**: 规格无强制自动化门禁；验收按 [quickstart.md](./quickstart.md) 手工冒烟（本列表不写单测任务）

**组织方式**: 按用户故事分组，以便每个故事可独立实现与测试。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1～US4）
- 描述中含确切文件路径

## 路径约定

- 后端：`server/`
- 电脑：`frontend/`
- 移动端 H5：`mobile-h5/`
- 小程序：`miniapp/`
- 手册：`docs/`

---

## 阶段 1：准备（共享基础设施）

**目的**: 确认落点文件与 Redis 可复用，不新增依赖

- [X] T001 确认 `server/utils/redis.ts` 已导出 `client`，本切片不新增 npm 包、不新建 PostgreSQL 表；在 `server/modules/auth/` 与 `server/http/` 预留将新增的 `limit.ts`、`client-source.ts` 落点（可先建空文件导出占位）。`router.ts` 直接 import `limit.ts`，**不改** `server/modules/auth/index.ts`

**检查点**: Redis 客户端可 import；auth 模块可加文件

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 来源识别、Redis 计数/窗口/文案与故障放行封装就绪；任意故事改路由前必须完成

**⚠️ 关键**: 本阶段完成前，不得开始用户故事的路由接入

- [X] T002 [P] 新建 `server/http/client-source.ts`：优先读请求头 `X-Real-IP`，否则套接字对端地址，都没有则字面量 `unknown`；IPv4 映射的 IPv6 收成 IPv4；不读请求体/查询串、不打开 Koa `app.proxy`
- [X] T003 新建 `server/modules/auth/limit.ts`：导出常量（失败上限 **5**、暂停 **900** 秒、失败计数 TTL **1 天**、来源窗口 **15** 分钟、密码类上限 **20**、拉题上限 **40**）；分钟取整 `max(1, ceil(剩余毫秒 / 60000))`；暂停文案 `该账号已暂停密码登录，请约 N 分钟后再试`；过频文案 `操作过于频繁，请约 N 分钟后再试`；Redis 读写失败须 try/catch 后打日志并当作「未暂停 / 未过频 / 未计数」放行，不得抛给路由变成全员拒绝
- [X] T004 在 `server/modules/auth/limit.ts` 实现失败计数：Key `bill:auth:fail:{username}` 存整数；仅供后续 login/wxBind 在滑块通过且验密不匹配时 `INCR` 并刷新 TTL 为 **1 天**；成功 `DEL`；达到 **5** 次时写暂停 Key，**保留** fail Key 并将 TTL 改为 **900 秒**；暂停期内不再 `INCR`；查询时若 lock 已不存在而 fail 仍在则 `DEL` fail
- [X] T005 在 `server/modules/auth/limit.ts` 实现暂停窗口：Key `bill:auth:lock:{username}` 值为 `lockedUntil`（进入暂停时刻 + 15 分钟的 Unix 毫秒），TTL **900** 秒；查询时存在且未到期则返回剩余毫秒；再提交不得延长或缩短窗口
- [X] T006 在 `server/modules/auth/limit.ts` 实现来源滑动窗口：密码类 Key `bill:auth:src:pwd:{source}`、拉题 Key `bill:auth:src:cap:{source}`，有序集合分值为毫秒时间戳；`ZADD` → 丢掉 15 分钟以前 → `ZCARD`；密码类 **大于 20**、拉题 **大于 40** 视为过频（第 21 / 41 次起拒绝）；集合 `EXPIRE` **900** 秒；返回是否过频与剩余等待毫秒

**检查点**: 可在 Node 侧对 `limit.ts` 函数注入假 Redis 或连本地 Redis 验证 INCR/暂停/滑动窗口与故障放行

---

## 阶段 3：用户故事 1 - 连续输错密码后暂停该登录名（优先级：P1）🎯 MVP

**目标**: `login` / `wxBind` 按登录名累计「滑块已过且密码不匹配」，满 5 次暂停 15 分钟；期内正确密码也拒绝；三端共用同一计数；未满 1 天的停手不清零；换来源不能绕过暂停

**独立测试**: 对已知密码账号连续 5 次错误（每次完成滑块），第 6 次正确密码仍被拒；间隔超过 15 分钟的第 5 次错误仍进入暂停；暂停后换来源再登录仍暂停。期间不要打满来源 20 次。见 [quickstart.md](./quickstart.md) 场景 A、B

### 用户故事 1 的实现

- [X] T007 [US1] 在 `server/modules/auth/router.ts` 的 `POST /login`：在 `consumeCaptcha` **之后**、`login()` 之前查询暂停；暂停则 `ResModel(null, 暂停文案, 'error')` 且不签发 JWT、不写 session（换来源同样命中该登录名暂停）；`login()` 返回「账号密码不匹配」时调用失败计数，满 5 进入暂停（fail 保留、TTL 改 900 秒）；成功则 `DEL` 失败计数。判定顺序不得把暂停放到滑块之前
- [X] T008 [US1] 在 `server/modules/auth/router.ts` 的 `POST /wxBind` 接入与 T007 相同的暂停查询、失败累计与成功清零；暂停或失败不得绑定成功、不得签发新登录态
- [X] T009 [US1] 确认 `server/modules/auth/router.ts` 的 `POST /register` 与 `POST /wxRegister` **不**增加失败计数、**不**因登录名暂停拒绝尚未占用的开户（用户名已存在仍走现有提示）
- [X] T010 [US1] 确认失败计数使用与验密相同的规范化登录名（现有 `xssData` 之后）；用户名格式不合法、未填密码、滑块失败不 `INCR`；不存在的登录名不匹配仍累计

**检查点**: PC 连续 5 次错密后正确密码也被拒；H5 / 小程序绑定同一登录名共用暂停（来源未过频时）

---

## 阶段 4：用户故事 4 - 同一来源短时间大量提交被限流（优先级：P1）

**目标**: 同一来源 15 分钟内密码类 20 次、拉题 40 次；换登录名不能绕过；过频不增加失败计数；静默进入不计入

**独立测试**: 第 21 次密码类提交被拒；第 41 次拉题无新题；换号仍过频；wxLogin 仍成功。见 quickstart 场景 D

### 用户故事 4 的实现

- [X] T011 [US4] 在 `server/modules/auth/router.ts` 的 `GET /captcha`：先从来源记一笔拉题窗口，**大于 40** 则 `retCode != 0`、`data` 为空、过频文案、不调用 `createCaptcha`；未超限再发新题
- [X] T012 [US4] 在 `server/modules/auth/router.ts` 的 `POST /login`、`/register`、`/wxBind`、`/wxRegister`：请求到达即记来源密码类次数（用户名不合法也计）；滑块通过后若未暂停且窗口 **大于 20** 则过频拒绝：不签发 JWT、不新建用户、不绑定，且 **不得** `INCR` 失败计数
- [X] T013 [US4] 确认 `server/modules/auth/router.ts` 的 `POST /wxLogin`、`PUT /password` 以及改密以外的已登录业务 **不**调用来源窗口；密码类与拉题两个 Key 分开计数

**检查点**: 同一来源第 21 次 login/register/bind 失败且换号无效；拉题第 41 次失败；wxLogin 不受影响。另抽测 15 分钟内密码类 **≤10**、拉题 **≤20** 时正确密码一次登录成功（SC-008）

---

## 阶段 5：用户故事 2 - 暂停或过频时给出可读等待提示（优先级：P1）

**目标**: 暂停与过频文案可区分且含剩余分钟；登录/绑定在两者同时成立时只显示暂停；未完成滑块仍为滑块文案；三端界面能看到服务端 `message`

**独立测试**: 暂停账号三端看到暂停+分钟；来源过频看到过频+分钟；同时成立时登录/绑定为暂停。见 quickstart 场景 E

### 用户故事 2 的实现

- [X] T014 [US2] 在 `server/modules/auth/router.ts` 落实提示优先级：滑块失败 → 015 原文 `请完成滑块验证` / `滑块验证失败或已过期`；滑块通过后登录或绑定已有账号且暂停 → 暂停文案（即使来源过频）；否则来源过频 → 过频文案；未暂停未过频的不匹配仍为 `账号密码不匹配`。`N = max(1, ceil(剩余毫秒 / 60000))`
- [X] T015 [P] [US2] 核对 `frontend/src/components/login/hooks/use-login.ts` 与 `frontend/src/components/login/SliderCaptcha.vue`：登录/注册失败与拉题失败必须展示服务端 `res.message`，不得吞掉或改写成仅「账号密码不匹配」
- [X] T016 [P] [US2] 核对 `mobile-h5/src/views/login/LoginView.vue` 与 `mobile-h5/src/components/SliderCaptcha.vue`：页面错误区与滑块错误行展示完整 `res.message`
- [X] T017 [P] [US2] 核对 `miniapp/miniprogram/pages/bind/index.ts` 与 `miniapp/miniprogram/components/slider-captcha/index.ts`：绑定/注册并绑定与拉题失败展示 `res.message`；暂停期内绑定不得进入账本

**检查点**: 三端暂停提示一致；过频提示不点名账号；同时触发时登录/绑定只见暂停

---

## 阶段 6：用户故事 3 - 到期或成功登录后恢复，已登录与静默登录不受影响（优先级：P2）

**目标**: 暂停到期与成功登录清零；已有会话不踢；wxLogin 完全绕过本层；本层 Redis 故障放行

**独立测试**: 到期后正确密码一次登录成功；错 2 次再对则清零；已登录窗口不被踢；暂停或过频时静默进入仍成功；本层故障不出现暂停/过频提示。见 quickstart 场景 C、F

### 用户故事 3 的实现

- [X] T018 [US3] 回归核对（不重写 T004/T007 逻辑）：暂停到期后 fail 已随 900 秒 TTL 消失（或 lock 不在时已 `DEL` fail），正确密码可登录且**不会**因残留 5 次立刻再暂停；`login`/`wxBind` 成功路径仍须 `DEL` fail
- [X] T019 [US3] 确认 `server/modules/auth/router.ts` 的 `POST /wxLogin` 不查询暂停、不记来源次数；暂停或过频不得 `ctx.session = null` 或改已有 JWT；`PUT /password` 失败不计入本层
- [X] T020 [US3] 回归核对 T003 的故障放行：Redis 命令失败时登录/注册/拉题不返回暂停或过频文案，继续既有滑块与密码；注释写明与 AI 日额度失败关闭不同（不必再改控制流）

**检查点**: quickstart 场景 C、F 可通过

---

## 阶段 7：打磨与横切

**目的**: 手册与全路径验收

- [X] T021 [P] 更新 `docs/用户手册.md` 第 4.2 登录、4.5 滑块附近及常见问题中与登录失败相关的条目：写清连续 **5** 次错误后暂停约 **15** 分钟、同一网络短时间提交过多须等待、已绑定小程序静默进入不受影响（FR-013）
- [X] T022 按 [quickstart.md](./quickstart.md) 跑场景 A–F：含三端暂停、**换来源仍暂停**、来源过频、**15 分钟内 ≤10 次密码类且 ≤20 次拉题时合法登录成功（SC-008）**、提示优先级、静默进入、到期恢复且到期后不会立刻再锁；确认成功响应形状未改、官网与旧 `mobile/` 未动

**检查点**: 手册可读；quickstart 全部场景通过

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞**全部用户故事
- **用户故事 1（阶段 3）**: 依赖基础能力——MVP
- **用户故事 4（阶段 4）**: 依赖基础能力；与 US1 改同一 `router.ts`，建议 US1 之后串行
- **用户故事 2（阶段 5）**: 依赖 US1 的暂停文案已从路由返回；过频文案建议 US4 之后验收最完整
- **用户故事 3（阶段 6）**: 依赖 US1（清零/到期）与 US4（过频不伤静默进入）
- **打磨（阶段 7）**: 依赖所需用户故事均已完成

### 用户故事依赖

- **用户故事 1（P1）**: 基础能力完成后即可开始——不依赖其他故事
- **用户故事 4（P1）**: 基础能力完成后即可开始；与 US1 同改 `server/modules/auth/router.ts`，不宜并行改该文件
- **用户故事 2（P1）**: 三端 UI 核对可与后端并行；完整优先级验收依赖 US1+US4
- **用户故事 3（P2）**: 确认项为主，依赖 US1/US4 的路由已接入

### 每个用户故事内部

- 无自动化测试任务
- 先 `limit.ts` 能力后路由接入
- 先后端文案后三端展示核对
- 本故事完成后再进入下一优先级（P1 之中 US1 → US4 → US2）

### 并行机会

- T002 与 T003 可并行（不同文件）
- T015、T016、T017 三端核对可并行
- T021 手册可与 T022 前的收尾并行起草，但须等文案冻结

---

## 并行示例：用户故事 2

```bash
# 三端同时核对 message 展示（不同工程文件）：
任务: T015 frontend/src/components/login/hooks/use-login.ts 与 SliderCaptcha.vue
任务: T016 mobile-h5/src/views/login/LoginView.vue 与 SliderCaptcha.vue
任务: T017 miniapp/miniprogram/pages/bind/index.ts 与 slider-captcha/index.ts
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1：准备
2. 完成阶段 2：基础能力（含来源窗口函数，路由可暂不调用）
3. 完成阶段 3：用户故事 1（login/wxBind 暂停）
4. **停下来验收**：quickstart 场景 A、B
5. 若就绪可演示「连错 5 次暂停」

### 增量交付

1. 准备 + 基础能力 → Redis 工具就绪
2. US1 登录名暂停 → MVP
3. US4 来源限流 → 换号也拦得住
4. US2 三端提示 → 用户能看懂等多久
5. US3 恢复与静默进入 → 不误伤家人
6. 手册 + quickstart A–F

### 多人并行策略

1. 共同完成准备 + 基础能力
2. 一人改 `router.ts`（US1→US4→US3 串行）
3. 其他人并行核 PC / H5 / 小程序展示与手册

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- 规格未要求自动化测试，故无契约/集成测试任务
- `router.ts` 上 US1 与 US4 不要两人同时改
- 失败计数未暂停时 TTL 是 **1 天**；进入暂停后改为 **900 秒** 与 lock 对齐
- `router.ts` 直接 import `limit.ts`，不改 `index.ts`
- 每完成一个任务或逻辑组即提交
- 可在 US1 检查点停下独立验收 MVP
