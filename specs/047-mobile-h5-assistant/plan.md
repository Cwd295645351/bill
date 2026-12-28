# 实现计划：移动端 H5 账本助手

**功能分支**: `047-mobile-h5-assistant` | **日期**: 2026-12-28 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/047-mobile-h5-assistant/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

在移动端 H5（`mobile-h5`）交付与电脑端账本助手一致的只读问数能力，包括电脑端提交 `8ab4aec` 恢复的「多会话同时提问、切换不打断、切走后台续跑」：

1. **入口**：账本内 5 个主页面（明细、概览、预算、计划、资产总览）顶部 `NavBar` 右侧放置共用组件 `AssistantNavAction`，当前账本有会话在后台回答时显示小圆点。
2. **页面**：新增懒加载全屏路由 `/bill/:id/assistant`，不显示账本底部页签；消息流、欢迎区示例问题、输入区、左侧历史抽屉、底部偏好弹层均用 `antd-mobile` 实现。
3. **状态层**：把电脑端 `frontend/src/components/assistant/use-assistant-chat.ts`（`8ab4aec`）移植到 `mobile-h5`，保留模块级 `chatRegistry`、`detached`、`historyCache`、`optimisticTitles`、`locallyStopped`，并补充按账本记忆「离开前正在看的会话」与 `hasBillStreaming(billId)`。
4. **传输层**：新增 `chat-fetch.ts`，供 `DefaultChatTransport` 使用；注入 bearer 凭证，200 流式响应原样透传，401 时复用 `http.ts` 的单飞续期并重试一次，失败回登录页。为此从 `mobile-h5/src/api/http.ts` 导出 `refreshAccessToken()` 与 `forceLogin()`。
5. **历史删除**：会话行不常显删除图标；长按约 500ms 高亮该行并在行附近弹出锚定浮层菜单卡片（圆角白底阴影，内含红色「删除」，点外部收起），点「删除」后 `Dialog.confirm` 二次确认。
6. **文档**：同步《用户手册》与官网两篇帮助文章。

服务端、数据库、Nginx、电脑端、微信小程序不改。文档编写期间保持 `dev` 分支，不切换分支，不改 `.specify/feature.json`。

## 技术上下文

**语言/版本**: TypeScript ~5.7（`mobile-h5/tsconfig.app.json` 开启 `strict`、`noUnusedLocals`、`noUnusedParameters`），React 19。

**主要依赖**:

- 现有：`react@^19.0.0`、`react-router@^8.5.5`、`antd-mobile@^5.43.0`、`ky@^2.3.0`、`zustand@^5.1.0`、`@tanstack/react-query@^5.108.9`。
- 新增（与 `frontend/package.json` 对齐）：`@ai-sdk/react@^4.0.212`、`ai@^7.1.16`、`markstream-react@^2.0.41`。

**存储**: 不涉及。会话、消息、偏好由既有服务端按 `(userId, billId)` 存 PostgreSQL；日额度仍在 Redis。前端仅在模块作用域内存中保留会话实例。

**测试**: 仓库无前端测试框架。以 `pnpm --filter bill-mobile-h5 build`（含 `tsc -b`）与 `pnpm --filter bill-mobile-h5 lint` 做静态检查，配合浏览器移动端模拟与 iOS Safari、Android Chrome、微信内置浏览器真机手工验收。

**目标平台**: 移动端 H5 `/mobile/`，手机浏览器与微信内置浏览器。

**项目类型**: monorepo 增量，仅 `mobile-h5/` 与文档。

**性能目标**: 助手依赖与样式只进入助手页懒加载分包；发送后沿用服务端「10s 内感知进度、整轮约 60s」的既有表现；线上流式不被缓冲。

**约束**: 服务端零改动；只读；`chat-fetch.ts` 保留；历史删除走「长按 → 行旁浮层菜单 → 二次确认」；标识符英文、注释与文档中文；不提交密钥。

**规模/范围**: 新增 10 个文件，修改 `mobile-h5` 7 个文件与文档 3 个文件。单人约 3～4 日（含真机回归）。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.14.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。在既有 H5 上增量加入助手，复用电脑端已验证的会话逻辑；范围与不做项已在规格写明。 | 通过。只新增助手相关文件并在 5 个页面加入口；手册与官网帮助同步更新。 |
| II. 多端边界不可混用 | 通过。只点名移动端 H5；小程序明确不做。 | 通过。代码只落在 `mobile-h5/src/`；电脑端组件只作为移植参照，不修改、不跨端引用。 |
| III. 账本隔离与记账权限 | 通过。助手只读，成员校验由服务端完成。 | 通过。所有请求都带当前路由的 `billId`，传输层固化 `billId`/`sessionId`，切账本不串数据。 |
| IV. 公开契约向后兼容 | 通过。复用既有 `/api/v1/ai/chat*` 接口，不改契约。 | 通过。`http.ts` 只新增导出，不改变现有 `request` 行为。 |
| V. 密钥与部署约束 | 通过。不新增环境变量与密钥；不改 Nginx。 | 通过。文档中文、标识符英文；需求与验收用语符合中文规范。 |
| 技术栈落点 | 通过。H5 改动落在 `mobile-h5/src/`。 | 通过。接口封装在 `mobile-h5/src/api/`，组件在 `mobile-h5/src/components/assistant/`，页面在 `mobile-h5/src/views/assistant/`。 |

无未通过的门禁。宪章不必升版。

### 设计后复核

- 移植电脑端 hook 时把 `toast` 换成 `antd-mobile` 的 `Toast`，把 `accessToken()` 换成 `useSessionStore.getState().accessToken()`；清理未使用变量以满足 `noUnusedLocals`。
- `http.ts` 的 `refreshing` 单飞锁保持唯一，`refreshAccessToken()` 只是对它的公开包装，不另建刷新逻辑。
- `chat-fetch.ts` 判断 401 时只在响应不是事件流（`Content-Type` 不含 `text/event-stream`）时克隆解析 JSON 检查 `retCode`，避免读取流式正文。
- 助手页样式与 `markstream-react/index.css` 只在 `AssistantView.tsx` 中引入。
- 退出登录会清空会话存储并跳登录页；模块级注册表需在检测到登录用户变化或未登录时清空（见风险表）。

## 项目结构

### 文档（本功能）

```text
specs/047-mobile-h5-assistant/
├── spec.md                          # 功能规格
├── plan.md                          # 本文件
├── tasks.md                         # 任务列表
└── contracts/
    └── ui-mobile-h5-assistant.md    # 移动端 H5 助手 UI 与交互契约
```

服务端接口契约沿用 `specs/038-pc-readonly-assistant/contracts/` 下的 `ai-chat.md`、`ai-chat-sessions.md`、`ai-chat-preferences.md`，本切片不重复编写。

### 源码（仓库根）

```text
mobile-h5/
├── package.json                                   # 修改：新增 3 个依赖
└── src/
    ├── api/
    │   ├── http.ts                                # 修改：导出 refreshAccessToken、forceLogin
    │   └── assistant.ts                           # 新增：会话、偏好、中止接口与类型
    ├── components/assistant/
    │   ├── chat-fetch.ts                          # 新增：流式 fetch，401 单飞续期重试
    │   ├── use-assistant-chat.ts                  # 新增：移植 8ab4aec 会话并发 hook
    │   ├── assistant-markdown.tsx                 # 新增：安全 Markdown 渲染
    │   ├── AssistantNavAction.tsx                 # 新增：5 个主页面共用入口
    │   ├── AssistantThread.tsx                    # 新增：欢迎区、消息流、输入区
    │   ├── AssistantHistoryDrawer.tsx             # 新增：左侧历史抽屉与长按删除
    │   └── AssistantPrefs.tsx                     # 新增：底部偏好弹层
    ├── views/
    │   ├── assistant/AssistantView.tsx            # 新增：全屏助手页
    │   ├── bill-detail/BillDetailView.tsx         # 修改：搜索旁加入口
    │   ├── overview/OverviewView.tsx              # 修改：NavBar 右侧加入口
    │   ├── budget/BudgetView.tsx                  # 修改：NavBar 右侧加入口
    │   ├── plan/PlanView.tsx                      # 修改：NavBar 右侧加入口
    │   └── asset/OverviewView.tsx                 # 修改：NavBar 右侧加入口
    ├── router/index.tsx                           # 修改：注册懒加载路由
    └── styles/assistant.css                       # 新增：助手页样式

docs/用户手册.md                                   # 修改：7.6、第 12 章、附录 C
website/content/help/ledger-assistant.md           # 修改：补充手机浏览器入口
website/content/help/which-client.md               # 修改：对比表

frontend/src/components/assistant/                 # 只读参照，不改
server/                                            # 不改
miniapp/                                           # 不改
deploy/                                            # 不改
```

**结构决策**: 沿用仓库「各端独立维护」的现状，不新建共享包；电脑端助手逻辑以复制移植方式进入 `mobile-h5`，之后两端各自演进。

## 设计

### 1. 总体架构

```mermaid
flowchart TB
    subgraph Entry["入口层：账本内 5 个主页面"]
        E1["BillDetailView / OverviewView / BudgetView / PlanView / asset OverviewView"]
        E2["AssistantNavAction：NavBar 右侧「助手」+ 后台回答圆点"]
        E1 --> E2
    end

    subgraph View["视图层：懒加载路由 /bill/:id/assistant"]
        V0["AssistantView：NavBar + 100dvh 布局"]
        V1["AssistantThread：欢迎区与示例问题 / 消息流 / 输入区"]
        V2["assistant-markdown：markstream-react 安全渲染"]
        V3["AssistantHistoryDrawer：左侧 Popup + 长按行旁浮层菜单"]
        V4["AssistantPrefs：底部 Popup"]
        V0 --> V1
        V0 --> V3
        V0 --> V4
        V1 --> V2
    end

    subgraph State["状态层：模块级单例"]
        S1["use-assistant-chat.ts"]
        S2["chatRegistry：每会话一个 Chat，最多 8 个"]
        S3["detached：离开助手页或切账本后后台续跑"]
        S4["historyCache / optimisticTitles / locallyStopped"]
        S5["lastViewed：按账本记忆离开前会话"]
        S6["hasBillStreaming(billId)"]
        S1 --> S2
        S1 --> S3
        S1 --> S4
        S1 --> S5
        S2 --> S6
        S3 --> S6
    end

    subgraph Transport["传输与鉴权层"]
        T1["DefaultChatTransport + chat-fetch.ts"]
        T2["api/assistant.ts：ky request"]
        T3["api/http.ts：refreshAccessToken / forceLogin，共用 refreshing 单飞锁"]
        T1 --> T3
        T2 --> T3
    end

    subgraph Backend["既有服务端：零改动"]
        B1["POST /api/v1/ai/chat"]
        B2["POST /api/v1/ai/chat/abort"]
        B3["/api/v1/ai/chat/sessions 与 /preferences"]
    end

    E2 -->|navigate| V0
    E2 -.->|订阅| S6
    V0 --> S1
    S2 --> T1
    S1 --> T2
    T1 --> B1
    T2 --> B2
    T2 --> B3
```

### 2. 会话并发与后台续跑（对齐 `8ab4aec`）

电脑端 hook 的关键结构原样保留：

- **模块作用域**：`chatRegistry`、`detached`、`historyCache`、`optimisticTitles`、`locallyStopped` 与监听集合 `registryListeners` 放在模块顶层。H5 的 `/bill/:id/assistant` 是独立路由，返回账本页时 `AssistantView` 卸载；实例放在模块作用域才不会随卸载中止。
- **每会话一个实例**：`createLiveEntry` 为每个 `sessionId` 执行 `new Chat<UIMessage>(init)`，`DefaultChatTransport` 的 `body` 在创建时固化 `billId`、`sessionId` 与 `timezone`，切换界面不改变写回目标。
- **回收**：`MAX_LIVE_INSTANCES = 8`；超出时只回收 `finished && !streaming` 的最旧实例，消息快照写入 `historyCache`。
- **切账本**：`billId` 变化时 `detachInstances()` 把仍在回答的实例移入 `detached`，其余释放；进入目标账本时 `adoptDetached(billId)` 领回仍在回答的实例；`mergeLiveSessions` 把尚未落库但在回答的会话补进「今天」分组。
- **停止与删除**：`stop()` 调 `chat.stop()` 并 `abortChatStream`，记入 `locallyStopped` 以补「已停止生成」；`remove()` 先停流并中止，再删除会话并清理各缓存。

H5 需要的补充：

1. **离开助手页不等于切账本**。电脑端 hook 在 `billId` 变化或挂载时调用 `detachInstances()`。H5 返回账本页只是卸载 `AssistantView`，再次进入时 hook 重新挂载，`billId` 相同，仍会执行一次 `detachInstances()` + `adoptDetached(billId)`：仍在回答的实例进入 `detached` 后被同账本领回；已结束的实例被释放，内容从 `historyCache` 或服务端重新加载。因此卸载本身不会中止流，但需要确认已结束实例的结果能正确回显（验收项）。
2. **记忆离开前会话**。`sessionId` 是 hook 内的 `useState`，重新挂载会回到空「新对话」。新增模块级 `lastViewed = new Map<billId, sessionId>()`：切换、发送、新建时更新；助手页挂载并完成历史加载后，若该账本有记录且会话仍存在（在历史列表、`chatRegistry` 或 `detached` 中），恢复为当前会话；记录的会话已被删除则回到空新对话。
3. **入口圆点**。导出 `hasBillStreaming(billId): boolean`，检查 `chatRegistry` 与 `detached` 中 `billId` 相同且状态为 `submitted`/`streaming` 的实例；同时导出 `subscribeAssistantRegistry(listener)`（复用 `registryListeners`）。`AssistantNavAction` 用 `useSyncExternalStore` 订阅，不引入助手页的重依赖。`use-assistant-chat.ts` 会静态引入 `@ai-sdk/react` 与 `ai`，因此把注册表与订阅函数拆到独立的轻量模块并不可行时，可接受入口组件静态依赖 `ai`，但必须确认 `markstream-react` 不进入主包；以构建产物核对为准（见分包策略）。
4. **退出登录清理**。导出 `resetAssistantRuntime()`，清空全部模块级状态并释放实例；在 `AssistantNavAction` 与 `AssistantView` 中发现未登录或 `userId` 与上次记录不同时调用，避免换账号后看到上一个账号的内容。

### 3. 流式鉴权：`chat-fetch.ts`

**为什么需要**：`mobile-h5/src/api/http.ts` 的 `request()` 固定调用 `.json<ResModel<T>>()`，会把响应整体读成 JSON，无法消费 `/api/v1/ai/chat` 的流，且默认超时 30s。`DefaultChatTransport` 默认使用浏览器原生 `fetch`，可以正常流式，但遇到 401 不会续期重试。Wade 已确认保留 `chat-fetch.ts`。

**`http.ts` 改动**：

- 导出 `refreshAccessToken(): Promise<boolean>`：若 `refreshing` 为空则发起 `tryRefresh()` 并在结束时置空，返回同一个 `refreshing`，与 `afterResponse` 共用单飞锁。
- 导出 `forceLogin(message?: string)`：原函数改为 `export`，行为不变。

**`chat-fetch.ts` 行为**：

1. 签名兼容 `typeof fetch`，作为 `DefaultChatTransport({ fetch })` 传入。
2. 发送前复制请求头，若有 `accessToken` 则写入 `Authorization: bearer <token>`。
3. 响应为 200 且为事件流：原样返回，不读取正文。
4. 判定 401：`response.status === 401`，或非事件流 JSON 响应中 `retCode === 401`。
5. 401 时调用 `refreshAccessToken()`；成功则用新凭证重发一次原请求（请求体为字符串，可重复发送）；重试仍 401 或续期失败则调用 `forceLogin()` 并抛出错误。
6. 非 401 的 JSON 业务错误（额度用尽、未配置、非成员、参数错误等 `ResModel`）：解析出 `message`，以该文案抛出错误，使 `chat.error.message` 能在消息区显示服务端原文并提供「重试」。
7. 尊重 `init.signal`，停止生成时能取消请求。

### 4. 接口封装：`api/assistant.ts`

与 `frontend/src/api/assistant.ts` 对齐，改用 `mobile-h5` 的 `request`：

| 函数 | 方法与路径 |
|------|------------|
| `createChatSession` | `POST ai/chat/sessions` |
| `listChatSessions` | `GET ai/chat/sessions` |
| `getChatSession` | `GET ai/chat/sessions/:sessionId` |
| `deleteChatSession` | `DELETE ai/chat/sessions/:sessionId` |
| `abortChatStream` | `POST ai/chat/abort`（`silent: true`） |
| `getChatPreferences` | `GET ai/chat/preferences` |
| `putChatPreferences` | `PUT ai/chat/preferences` |
| `deleteChatPreferences` | `DELETE ai/chat/preferences` |

类型：`SessionSummary`、`SessionGroup`、`ChatPreferences`（`answerStyle: 'concise' | 'detailed'`、`amountFocus: 'consumption' | 'expense'`、`note: string | null`）。

### 5. 路由与页面

- `router/index.tsx`：新增 `const AssistantView = lazy(() => import('@/views/assistant/AssistantView'))`，在 `RequireAuth` 下、`MainTabLayout` 之外注册 `<Route path="/bill/:id/assistant" element={<AssistantView />} />`，与 `/bill/:id` 同级，因此天然没有底部页签。
- `AssistantView`：
  - 从 `useParams` 取 `id` 作为 `billId`，调用 `useAssistantChat(billId)`。
  - 引入 `@/styles/assistant.css` 与 `markstream-react/index.css`。
  - 布局：外层 `height: 100dvh`（前置 `height: 100vh` 兜底），纵向 flex：顶部 `NavBar`、中间可滚动消息区、底部输入区。
  - 返回：`navigate(-1)`；若 `window.history.state?.idx` 为 0 或无历史，则 `navigate('/bill/' + billId, { replace: true })`。
  - 顶部右侧「历史」「偏好」分别打开抽屉与弹层；其他会话在回答时「历史」按钮可带小圆点。
- **软键盘与安全区**：输入区 `padding-bottom: calc(原间距 + env(safe-area-inset-bottom))`。监听 `window.visualViewport` 的 `resize`/`scroll`，计算键盘遮挡高度 `window.innerHeight - visualViewport.height - visualViewport.offsetTop`，写入 CSS 变量 `--assistant-kb`，外层高度取 `visualViewport.height`，保证 iOS Safari 与微信内置浏览器键盘弹出时输入区仍可见。卸载时移除监听。

### 6. 入口组件 `AssistantNavAction`

- 属性 `billId: string`。渲染文字「助手」，样式与明细页「搜索」一致（15px，`#1f6f5b`），点击 `navigate('/bill/' + billId + '/assistant')`。
- 通过 `useSyncExternalStore` 订阅 `hasBillStreaming(billId)`，为真时在文字右上角显示小圆点。
- 明细页 `right` 改为 `搜索` 与 `AssistantNavAction` 横向排列，间距约 12px；其余 4 页直接设置 `right={<AssistantNavAction billId={billId} />}`。

### 7. 消息流 `AssistantThread`

- 参照电脑端 `AssistantThread.tsx`：用户气泡右对齐、助手气泡左对齐；`submitted`/`streaming` 显示「正在查询…」；错误行显示原因与「重试」。
- 欢迎区：标题「账本助手」、说明「想查本账本的花销、预算或年度数据，直接问我。助手只读，不会改账。」、4 个示例问题按钮：「这个月花了多少」「本月餐饮支出明细」「今年预算还剩多少」「近几个月开销对比」。点击调用 `onSend(text)`；`busy` 或正在创建会话时禁用。
- 输入区：`antd-mobile` `TextArea`，`autoSize` 1～4 行，最多 2000 字；接近上限（如 ≥1800）显示「已输入 n / 2000」；回答中禁用输入并把按钮换成「停止」。手机键盘回车用于换行，发送只通过按钮。
- 自动滚动：记录用户是否接近底部（距底 < 40px）；接近时新内容自动滚底，否则不强制滚动。

### 8. Markdown 安全渲染 `assistant-markdown.tsx`

- 与电脑端一致：`ASSISTANT_RENDER_OPTIONS = { final: true, htmlPolicy: 'escape', typewriter: false }`；自定义 `image` 返回 `null`，`link` 只渲染文字 `span`；`customId` 使用 `'mobile-assistant'`，避免与其他页面冲突。
- 宽表格：通过自定义 `table` 组件或外层容器包裹 `overflow-x: auto`，表格本身保持内容宽度。

### 9. 历史抽屉 `AssistantHistoryDrawer`

- `Popup position="left"`，宽度约 `80vw`、最大 `320px`；顶部「开启新对话」，列表按服务端返回的分组展示，当前会话高亮，`streamingIds` 中的会话显示脉动圆点。
- **长按删除**：
  - 行绑定 `onTouchStart`/`onTouchMove`/`onTouchEnd`/`onTouchCancel`，同时兼容鼠标 `onMouseDown` 等以便桌面调试。
  - `touchstart` 记录起点并启动 500ms 定时器；到时高亮该行，按该行位置（默认右下方，贴近视口底部时自动向上翻转防溢出）弹出圆角白色带轻阴影的锚定浮层菜单卡片（含红色「删除」项），并设置 `longPressTriggered = true`；点击菜单外部或滚动列表自动收起。
  - `touchmove` 位移超过 10px 时清除定时器；`touchend`/`touchcancel` 清除定时器。
  - 行的 `onClick` 若发现 `longPressTriggered`，则阻止切换并复位标记。
  - 行样式 `user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;`，并阻止 `contextmenu` 默认行为。
  - 浮层菜单中点击「删除」后收起浮层并调用 `Dialog.confirm({ title: '删除确认', content: '确定删除该对话？删除后无法从列表恢复。', confirmText: '删除', cancelText: '取消' })`，确认后调用 `remove(id)`。

### 10. 偏好弹层 `AssistantPrefs`

- `Popup position="bottom"`，顶部圆角；`Selector` 选择回答风格（简洁 / 详细）与金额侧重点（总消费 / 总支出），`TextArea` 备注最多 100 字并显示计数；「保存」成功后关闭弹层并 `Toast` 提示；「清空偏好」调用清空并恢复默认。
- 打开弹层时以 hook 中的 `prefs` 初始化；保存失败保留弹层并提示服务端文案。

### 11. 分包策略

- 路由懒加载保证 `AssistantView` 及其依赖进入独立分包。
- `assistant.css` 与 `markstream-react/index.css` 在 `AssistantView.tsx` 引入，随助手分包加载，不改 `main.tsx`。
- 入口组件 `AssistantNavAction` 位于主页面，会被主页面分包引用；它只能依赖轻量订阅函数。构建后检查 `mobile-h5/dist/assets`：主包与 5 个主页面分包中不应出现 `markstream-react` 的代码；若 `ai` 因入口订阅被带入主页面分包，记录体积变化并评估是否把注册表订阅拆成独立模块。
- 记录改造前后构建产物体积，作为对照。

### 12. 文件级改动清单

**新增（10）**

| 文件 | 内容 |
|------|------|
| `mobile-h5/src/api/assistant.ts` | 8 个接口与类型 |
| `mobile-h5/src/components/assistant/chat-fetch.ts` | 流式 fetch 与 401 续期重试 |
| `mobile-h5/src/components/assistant/use-assistant-chat.ts` | 会话并发 hook、`hasBillStreaming`、`subscribeAssistantRegistry`、`lastViewed`、`resetAssistantRuntime` |
| `mobile-h5/src/components/assistant/assistant-markdown.tsx` | 安全 Markdown 渲染 |
| `mobile-h5/src/components/assistant/AssistantNavAction.tsx` | 共用入口与圆点 |
| `mobile-h5/src/components/assistant/AssistantThread.tsx` | 欢迎区、示例问题、消息流、输入区 |
| `mobile-h5/src/components/assistant/AssistantHistoryDrawer.tsx` | 历史抽屉与长按删除 |
| `mobile-h5/src/components/assistant/AssistantPrefs.tsx` | 偏好弹层 |
| `mobile-h5/src/views/assistant/AssistantView.tsx` | 全屏助手页 |
| `mobile-h5/src/styles/assistant.css` | 助手样式，沿用 `--ledger-*` 变量与主色 `#1f6f5b` |

**修改（10）**

| 文件 | 内容 |
|------|------|
| `mobile-h5/package.json`（及锁文件） | 新增 3 个依赖 |
| `mobile-h5/src/api/http.ts` | 导出 `refreshAccessToken`、`forceLogin` |
| `mobile-h5/src/router/index.tsx` | 注册 `/bill/:id/assistant` |
| `mobile-h5/src/views/bill-detail/BillDetailView.tsx` | 「搜索」旁加入口 |
| `mobile-h5/src/views/overview/OverviewView.tsx` | `NavBar` 右侧加入口 |
| `mobile-h5/src/views/budget/BudgetView.tsx` | `NavBar` 右侧加入口 |
| `mobile-h5/src/views/plan/PlanView.tsx` | `NavBar` 右侧加入口 |
| `mobile-h5/src/views/asset/OverviewView.tsx` | `NavBar` 右侧加入口 |
| `docs/用户手册.md` | 7.6、第 12 章、附录 C |
| `website/content/help/ledger-assistant.md`、`website/content/help/which-client.md` | 补充手机浏览器支持说明 |

### 13. 风险与应对

| 风险 | 影响 | 应对 |
|------|------|------|
| 重新进入助手页时 hook 挂载执行 `detachInstances()`，已结束实例被释放 | 后台已完成的回答可能短暂空白或丢失直播状态 | 已结束实例的内容保存在 `historyCache` 或服务端；恢复 `lastViewed` 会话时若无实例则从服务端加载；列入验收 |
| `sessionId` 为组件状态，重新挂载回到空新对话 | 再次进入看不到离开前的会话 | 模块级 `lastViewed` 按账本记忆并恢复 |
| 入口组件把 `ai` 或 `markstream-react` 带入主页面分包 | 首屏体积增大 | 入口只订阅轻量状态；构建后核对产物，必要时拆分注册表模块 |
| iOS Safari / 微信内置浏览器键盘遮挡输入区 | 无法看到正在输入的内容 | `100dvh` + `visualViewport` + 安全区；三种浏览器真机验证 |
| 长按触发系统文字选择或复制菜单，或滑动误触 | 删除交互不可用或误弹 | 禁用选择与 callout、移动阈值取消、拦截后续 click |
| React `StrictMode` 开发环境重复执行挂载副作用 | 历史重复加载或会话被重置 | 副作用保持幂等；`detachInstances` + `adoptDetached` 对同账本可重复执行 |
| 换账号后模块级状态残留 | 看到上一个账号的会话内容 | `resetAssistantRuntime()` 在用户变化或未登录时清空 |
| 流式 401 判断误读事件流 | 流被提前消费 | 仅非事件流响应才克隆解析 JSON |
| 手机与电脑共用每日额度 | 手机使用后电脑端更快达到上限 | 沿用既有规则，文档中说明共用 |
| 工作区已有未提交改动 `deploy/nginx-linux.conf` | 误改或误提交无关文件 | 本切片不触碰该文件，提交时只包含本切片文件 |

## 复杂度跟踪

> 无宪章违规，无需填写。
