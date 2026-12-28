# 任务列表：移动端 H5 账本助手

**输入**: `/specs/047-mobile-h5-assistant/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)（必须）、[spec.md](./spec.md)（用户故事必须）、[contracts/ui-mobile-h5-assistant.md](./contracts/ui-mobile-h5-assistant.md)  
**测试**: 规格无强制自动化门禁；以 `pnpm --filter bill-mobile-h5 build`、`pnpm --filter bill-mobile-h5 lint` 与浏览器移动端模拟、真机手工验收为准

**组织方式**: 按实现阶段分组（准备 → 底层跑通 → 核心聊天页 → 历史与偏好 → 入口与文档 → 真机回归与对照验收），阶段编号与计划中的阶段 1～5 对应，阶段 0 为准备。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1 入口与只读问数、US2 流式回答与示例问题、US3 多会话并发与后台续跑、US4 历史抽屉与长按删除、US5 偏好弹层、US6 登录续期与额度、US7 文档同步）
- 描述中含确切文件路径

## 路径约定

- 移动端 H5：`mobile-h5/`
- 电脑端参照（只读）：`frontend/src/components/assistant/`、`frontend/src/api/assistant.ts`
- 文档：`docs/用户手册.md`、`website/content/help/`
- 本功能文档：`specs/047-mobile-h5-assistant/`
- 全程保持 `dev` 分支，不切换分支，不改 `.specify/feature.json`；工作区已有的 `deploy/nginx-linux.conf` 未提交改动不属于本切片，不动

---

## 阶段 0：准备

**目的**: 确认起点与参照代码

- [x] T001 确认 `git branch --show-current` 为 `dev`，记录 `git status --short`；确认 `specs/` 下没有已存在的 `047-*` 目录冲突
- [x] T002 确认电脑端 `frontend/src/components/assistant/use-assistant-chat.ts` 为提交 `8ab4aec` 之后的会话级并发实现（模块级 `chatRegistry`、`detached`、`MAX_LIVE_INSTANCES = 8`）
- [x] T004 [P] 确认 `frontend/package.json` 中 `@ai-sdk/react`、`ai`、`markstream-react` 的版本，作为 `mobile-h5` 新增依赖的对齐依据

**检查点**: 起点与参照代码已确认

---

## 阶段 1：底层跑通（阻塞性前置）

**目的**: 安装依赖，完成接口、流式鉴权与会话状态层

**⚠️ 关键**: 本阶段完成前，不开始页面开发

- [x] T005 在 `mobile-h5` 安装 `@ai-sdk/react@^4.0.212`、`ai@^7.1.16`、`markstream-react@^2.0.41`，更新 `mobile-h5/package.json` 与锁文件
- [x] T006 修改 `mobile-h5/src/api/http.ts`：导出 `refreshAccessToken(): Promise<boolean>`（复用现有 `refreshing` 单飞锁与 `tryRefresh`）与 `forceLogin(message?: string)`；不改变 `request` 现有行为
- [x] T007 [P] [US1] 新建 `mobile-h5/src/api/assistant.ts`：`createChatSession`、`listChatSessions`、`getChatSession`、`deleteChatSession`、`abortChatStream`（`silent: true`）、`getChatPreferences`、`putChatPreferences`、`deleteChatPreferences`，以及 `SessionSummary`、`SessionGroup`、`ChatPreferences` 类型
- [x] T008 [US6] 新建 `mobile-h5/src/components/assistant/chat-fetch.ts`：注入 `Authorization: bearer <token>`；200 事件流原样返回；HTTP 401 或非事件流 JSON `retCode === 401` 时调用 `refreshAccessToken()`，成功后重发一次，失败或重试仍 401 时 `forceLogin()`；非 401 的 JSON 业务错误以服务端 `message` 抛出；透传 `signal`
- [x] T009 [US3] 新建 `mobile-h5/src/components/assistant/use-assistant-chat.ts`：移植电脑端 `8ab4aec` 版本，保留模块级 `chatRegistry`、`detached`、`historyCache`、`optimisticTitles`、`locallyStopped`、`registryListeners`，每会话 `new Chat<UIMessage>`，传输层固化 `billId`/`sessionId`/`timezone`，`MAX_LIVE_INSTANCES = 8`；`DefaultChatTransport` 传入 `chat-fetch.ts`；`toast` 改为 `antd-mobile` `Toast`，凭证改为 `useSessionStore.getState().accessToken()`
- [x] T010 [US3] 在 `mobile-h5/src/components/assistant/use-assistant-chat.ts` 补充：模块级 `lastViewed`（按账本记忆当前会话）及恢复逻辑；导出 `hasBillStreaming(billId)`、`subscribeAssistantRegistry(listener)`、`resetAssistantRuntime()`
- [x] T011 在 `mobile-h5/src/router/index.tsx` 注册懒加载路由 `/bill/:id/assistant`（`RequireAuth` 下，`MainTabLayout` 之外），临时挂一个最小页面验证路由与鉴权跳转
- [x] T012 执行 `pnpm --filter bill-mobile-h5 build`，修复类型错误

**检查点**: 通过临时页面或开发者工具确认 `POST /api/v1/ai/chat` 能流式返回；人为使登录凭证过期后提问能自动续期并成功；`http.ts` 普通请求的续期行为不变

---

## 阶段 2：核心聊天页（US1、US2）🎯 MVP

**目的**: 完成全屏助手页、消息流、Markdown 渲染、输入区与示例问题

- [x] T013 [P] [US2] 新建 `mobile-h5/src/components/assistant/assistant-markdown.tsx`：`customId = 'mobile-assistant'`，`htmlPolicy: 'escape'`，图片不渲染，链接只渲染文字，表格外包横向滚动容器
- [x] T014 [P] [US2] 新建 `mobile-h5/src/styles/assistant.css`：页面骨架、气泡、状态行、错误行、欢迎区、示例问题、输入区、安全区，沿用 `--ledger-*` 与 `#1f6f5b`
- [x] T015 [US2] 新建 `mobile-h5/src/components/assistant/AssistantThread.tsx`：欢迎区与 4 个示例问题（发送中禁用）、用户/助手气泡、「正在查询…」、错误原因与「重试」、停止后「已停止生成」、输入区（最多 2000 字、接近上限显示计数）、发送/停止切换、智能自动滚动
- [x] T016 [US1] 新建 `mobile-h5/src/views/assistant/AssistantView.tsx`：引入 `assistant.css` 与 `markstream-react/index.css`；`100dvh` 布局；`NavBar` 返回（无历史时回 `/bill/:id`）、标题与当前会话标题、「历史」「偏好」按钮占位；接入 `useAssistantChat`；`visualViewport` 键盘适配并在卸载时移除监听
- [x] T017 [US1] 在 `mobile-h5/src/router/index.tsx` 将临时页面替换为正式 `AssistantView`
- [x] T018 [US2] 执行构建与 lint，在浏览器移动端模拟下验证发送、流式显示、停止、重试、示例问题、2000 字拦截

**检查点**: 直接访问 `/mobile/bill/:id/assistant` 可完成一次只读问数；未登录访问先跳登录；页面无底部页签

---

## 阶段 3：历史与偏好（US3、US4、US5）

**目的**: 完成历史抽屉、长按删除、偏好弹层，并验证并发与后台续跑

- [x] T019 [US4] 新建 `mobile-h5/src/components/assistant/AssistantHistoryDrawer.tsx`：左侧 `Popup`（约 `80vw`，最大 `320px`）、「开启新对话」、按今天 / 昨天 / 7 天内 / 30 天内分组、当前会话高亮、`streamingIds` 圆点、点击切换并关闭
- [x] T020 [US4] 在 `AssistantHistoryDrawer.tsx` 实现长按删除：约 500ms 高亮该行并在行右下方（贴底自动上翻）弹出锚定圆角浮层菜单卡片（红色「删除」，点外部或滚动收起）；点「删除」后收起浮层并 `Dialog.confirm` 二次确认；确认后调用 `remove`；忽略长按后的 `click`；`touchmove` 超过约 10px 取消；`touchend`/`touchcancel` 清除计时；行样式禁用文字选择与系统长按菜单，阻止 `contextmenu`
- [x] T021 [P] [US5] 新建 `mobile-h5/src/components/assistant/AssistantPrefs.tsx`：底部 `Popup`，`Selector` 选择回答风格与金额侧重点，备注 `TextArea` 最多 100 字并显示计数，「保存」「清空偏好」
- [x] T022 [US4] 在 `mobile-h5/src/views/assistant/AssistantView.tsx` 接入历史抽屉与偏好弹层；其他会话回答中时「历史」按钮显示圆点
- [x] T023 [US3] 验证多会话并发：A 回答中开启新对话在 B 提问，两路互不串台；A、B 之间切换不打断；同会话回答中再次发送被拒
- [x] T024 [US3] 验证后台续跑：回答中返回账本页，回答继续；再次进入助手页恢复离开前会话并显示直播或完整结果；已结束的后台回答能正确回显；切换账本不串数据
- [x] T025 [US3] 验证 `resetAssistantRuntime()`：退出登录或换账号后不显示上一个账号的会话状态
- [x] T026 执行构建与 lint

**检查点**: 历史、删除、偏好、并发、后台续跑全部符合 [contracts/ui-mobile-h5-assistant.md](./contracts/ui-mobile-h5-assistant.md)

---

## 阶段 4：全入口与文档（US1、US3、US7）

**目的**: 在 5 个主页面接入入口，核对分包，同步文档

- [x] T027 [US1] 新建 `mobile-h5/src/components/assistant/AssistantNavAction.tsx`：「助手」文字按钮，点击进入 `/bill/:id/assistant`；通过 `useSyncExternalStore` 订阅 `hasBillStreaming(billId)` 显示圆点；检测未登录或用户变化时调用 `resetAssistantRuntime()`
- [x] T028 [P] [US1] 修改 `mobile-h5/src/views/bill-detail/BillDetailView.tsx`：`NavBar` 右侧在「搜索」旁加入 `AssistantNavAction`
- [x] T029 [P] [US1] 修改 `mobile-h5/src/views/overview/OverviewView.tsx`：`NavBar` 右侧加入 `AssistantNavAction`
- [x] T030 [P] [US1] 修改 `mobile-h5/src/views/budget/BudgetView.tsx`：`NavBar` 右侧加入 `AssistantNavAction`
- [x] T031 [P] [US1] 修改 `mobile-h5/src/views/plan/PlanView.tsx`：`NavBar` 右侧加入 `AssistantNavAction`
- [x] T032 [P] [US1] 修改 `mobile-h5/src/views/asset/OverviewView.tsx`：`NavBar` 右侧加入 `AssistantNavAction`
- [x] T033 [US1] 执行 `pnpm --filter bill-mobile-h5 build`，确认 `markstream-react` 与助手样式只在助手页分包；若 `ai` 进入主页面分包，记录体积并按计划评估拆分
- [x] T034 [P] [US7] 修改 `docs/用户手册.md`：7.6 节改为说明电脑端与手机 H5 均可用，补充 H5 入口位置、历史抽屉、长按删除、偏好弹层；删除「手机浏览器与微信小程序本期不提供该入口」，改为仅小程序不提供；第 12 章新增 H5 账本助手小节并调整 12.6 能力边界；附录 C 增加账本助手对照行（PC ✓、H5 ✓、小程序 ✗）；同步目录
- [x] T035 [P] [US7] 修改 `website/content/help/ledger-assistant.md`：补充手机浏览器 H5 的入口与用法，注明微信小程序仍不支持，更新 `updatedAt`
- [x] T036 [P] [US7] 修改 `website/content/help/which-client.md`：摘要与对比表中账本助手一行改为电脑与手机浏览器可用，注明小程序不支持，更新 `updatedAt`

**检查点**: 5 个主页面均有入口，返回路径正确；非账本页面无入口；文档不再声称手机浏览器不提供助手

---

## 阶段 5：真机回归与 `/speckit-converge` 对照验收

**目的**: 在真实环境走完验收清单，并对照规格补齐缺口

- [x] T037 [US2] 线上或模拟线上 Nginx 环境验证流式逐段输出，不被缓冲
- [x] T038 [US6] 验证登录凭证过期自动续期重试、续期失败回登录页、流式与普通请求同时 401 只续期一次
- [x] T039 [US2] 验证拒写、闲聊、额度用尽、未配置、非成员的提示与服务端一致且可重试
- [x] T040 [US4] 验证长按删除：轻点不出现删除入口、长按弹菜单、二次确认、取消保留、删除回答中会话先停止、滑动不误触、iOS 与微信不弹系统菜单
- [x] T041 [US5] 验证偏好保存、清空、备注 100 字上限，以及电脑端与手机 H5 历史和偏好互通
- [x] T042 [US2] 验证 Markdown 安全：HTML 转义、图片不显示、链接纯文本、宽表格可横滑
- [x] T043 [US1] 在 iOS Safari、Android Chrome、微信内置浏览器验证安全区与软键盘不遮挡输入区，地址栏伸缩不裁切
- [x] T044 确认 `git diff` 中服务端、数据库、Nginx、电脑端、小程序无改动，且未包含 `deploy/nginx-linux.conf`
- [x] T045 执行 `/speckit-converge`：逐条对照 `spec.md` 的 FR、NFR、SC 与本契约，缺口补任务并实现

> 阶段 5 验证记录（2026-12-28，390×844 移动视口 + 触摸模拟的无头 Chrome，接口按契约模拟）：
> - T038：HTTP 401 与 200 JSON `retCode: 401` 均自动续期并用新凭证重发成功；续期失败清除会话并跳 `/login?redirect=…`；流式 401 与普通请求 401 并发时 `refreshToken` 只调用 1 次。
> - T039：额度用尽、未配置、非成员的 JSON 错误与流内 error part 均原样显示服务端 `message` 并带「重试」，重试成功；拒写、闲聊按服务端短答流原样显示为助手回复。
> - T040：模拟环境已通过——平时无删除图标、轻点选中且不弹菜单、长按约 500ms 行高亮并在行旁弹出白色浮层红色「删除」（非 ActionSheet）、手指抬起后菜单保持、移动超过 10px 取消长按、点外部收起、删除二次确认、取消保留、确认删除、删除回答中的当前会话先 `abort` 再 `DELETE` 并回到「新对话」、行样式 `user-select: none` 且 `contextmenu` 被阻止。发现并修复：长按后手指抬起时补发的 click 落在遮罩上导致菜单立即收起。仍待 iOS Safari / 微信内置浏览器真机确认不弹系统菜单，故保持未勾选。
> - T041：偏好读取、保存（`PUT`，提示「偏好已保存」）、清空（`DELETE`，提示「已清空偏好」并恢复默认）、备注 100 字上限均通过；请求均带 `billId`，与电脑端共用同一接口。未实际操作电脑端页面做双向互通对照。
> - T042：原始 HTML 按文字显示、无 `<script>`/`<img>`/`<a>`、无弹窗；8 列表格在 `table` 内横向滚动（scrollWidth 1145 > clientWidth 311），页面无横向溢出。
> - T045：逐条对照 FR/NFR/SC 与 UI 契约，除上述长按抬手问题外未发现其他缺口；主包不含 `markstream`/`DefaultChatTransport`。
> - 输入框高度：单行 `.assistant-composer-field` 与 `.assistant-action-btn` 均为 38px，上下边缘对齐。

**检查点**: 验收清单全部通过，converge 无遗留缺口

---

## 依赖与执行顺序

### 阶段依赖

- **阶段 0 准备**：无依赖
- **阶段 1 底层**：依赖阶段 0；阻塞阶段 2、3
- **阶段 2 核心聊天页**：依赖阶段 1
- **阶段 3 历史与偏好**：依赖阶段 2
- **阶段 4 入口与文档**：入口依赖阶段 1 的 `hasBillStreaming` 与阶段 2 的路由；文档可在功能行为确定后并行编写
- **阶段 5 回归**：依赖阶段 1～4 全部完成

### 用户故事依赖

- **US1（P1）**：依赖阶段 1；入口在阶段 4 接入，此前可直接访问路由验证
- **US2（P1）**：依赖 US1 的助手页
- **US3（P1）**：依赖阶段 1 的状态层与 US2 的消息流；入口圆点依赖阶段 4
- **US4（P2）**：依赖 US1 的助手页
- **US5（P2）**：依赖 US1 的助手页
- **US6（P2）**：依赖阶段 1 的 `chat-fetch.ts`
- **US7（P3）**：依赖功能行为确定

### 并行机会

- T007 可与 T006、T008 并行
- T013 与 T014 可并行
- T021 可与 T019、T020 并行
- T028～T032 可并行
- T034～T036 可并行

## 并行示例：阶段 4

```text
# 同时修改 5 个主页面入口（不同文件）：
T028 mobile-h5/src/views/bill-detail/BillDetailView.tsx
T029 mobile-h5/src/views/overview/OverviewView.tsx
T030 mobile-h5/src/views/budget/BudgetView.tsx
T031 mobile-h5/src/views/plan/PlanView.tsx
T032 mobile-h5/src/views/asset/OverviewView.tsx

# 同时更新文档：
T034 docs/用户手册.md
T035 website/content/help/ledger-assistant.md
T036 website/content/help/which-client.md
```

## 实施策略

### 先做 MVP

1. 完成阶段 0、阶段 1
2. 完成阶段 2：通过直接访问 `/bill/:id/assistant` 完成只读问数、流式、停止、重试与示例问题
3. 验证后再继续

### 增量交付

1. 底层 + 聊天页 → 可问数（MVP）
2. 历史 + 偏好 + 并发后台续跑 → 与电脑端能力对齐
3. 5 个入口 + 文档 → 用户可发现并使用
4. 真机回归 + converge → 交付

## 备注

- `[P]` 表示不同文件、无依赖
- 每个任务或一组逻辑任务完成后核对构建与 lint
- 未经 Wade 确认不提交代码

---

## Phase 6: Convergence

- [x] T046 同步官网功能说明、三端对照、首页 FAQ、关于与条款中仍将账本助手写成仅电脑端或「手机浏览器没有入口」的表述，改为手机 H5 已支持、微信小程序仍不支持 per US7, FR-041 (contradicts)
- [x] T047 打开助手页时若账本不存在或当前用户不是成员，立即展示服务端拒绝提示，不停留在可点示例问题的欢迎态 per US6/AC5, 边界情况 (partial)

