# 研究记录：电脑网页全量行为对等替换

**功能分支**: `043-pc-frontend-react`  
**日期**: 2026-12-22

技术上下文无「待澄清」。下列决策来自 grilling 锁定项、规格，以及对现行 `frontend/` 与临时 `frontend-react/` 脚手架的对照。

## 1. 同一客户端换栈，不新增一端

**决策**: 开发期在已有 `frontend-react/` 用 React 19 + TypeScript + Vite 重写电脑网页；全量对等验收通过后，用该工程覆盖 `frontend/`，`package.json` 名称保持现网电脑网页工程名，删除 Vue 源码与临时 `frontend-react/`。生产路径仍为 `/pc/`。不改 `server/`、`mobile-h5/`、`miniapp/`、`website/`。

**理由**: 规格要求取代而非并存；宪章要求规范目录仍是 `frontend/`。开发期临时目录只为对照冻结快照，不得写进长期约定。

**备选方案**:

- 长期保留 `frontend-react/` 与 Vue 并存：违反 FR-001 — 否决。
- 直接在 `frontend/` 原地改写：无法对照冻结快照，紧急线上修复也会互相踩踏 — 否决。

## 2. 宪章必须先改再实现

**决策**: 宪章 MINOR 升至 `3.13.0`（2026-12-22）：原则 II 表格中电脑网页为「React + Ant Design」（3.12.0 曾写 shadcn/ui，同日改口）；技术栈落点仍写 `frontend/src/`。把「每个页面自带 `api.ts` / `router.ts`，框架自动收集路由」改为「文件路由对齐现网路径，接口按领域模块封装」。临时对照目录规则与 H5 对称：切流前可用临时目录，切流后必须回到 `frontend/` 并删除临时工程；未齐不得切 `/pc/`；对照期冻结旧实现（紧急修复除外）。**不得**把 `frontend-react/` 写入长期端表。

**理由**: 修订前宪章 v3.11.0 写 PC = Vue 3，与本计划冲突。治理要求先改宪章再让后续工作生效。

**备选方案**:

- 只在 Constitution Check 写例外、不改宪章：后续 analyze/implement 会持续撞门禁 — 否决。
- 把临时目录 `frontend-react/` 写进宪章：切流后该目录会删除 — 否决。

## 3. 界面库与主题

**决策**: 组件库用 Ant Design（`antd` + `@ant-design/icons`），页面级布局与品牌色仍用 Tailwind CSS 4。`ConfigProvider` 主题 token 映射现网 `--ledger-*`：

| token | 值 |
|-------|-----|
| `--ledger-paper` | `#f6f5f2` |
| `--ledger-surface` | `#fffcf8` |
| `--ledger-accent` | `#1f6f5b` |
| `--ledger-accent-soft` | `#e7f3ef` |
| `--ledger-income` | `#1f7a4d` |
| `--ledger-expense` | `#c2413a` |

不追求像素级复刻 Element Plus。拼图滑块、概览/资产/年度图表、助手 Markdown、资产桑基图按现网交互合同用 React 重写或薄封装。不引入 Element Plus、不引入 shadcn/ui。

**理由**: 实现期用户改口，控件库从 shadcn/ui 换成 Ant Design；品牌语义色不变。页面 CSS 继续用 Tailwind。

**备选方案**:

- 继续用 shadcn/ui：用户明确要求替换 — 否决。
- Element Plus React：与现网 Vue 控件同族但不是本次指定库 — 否决。
- 像素级复刻 Element Plus：超出规格 — 否决。

## 4. HTTP 只用 ky

**决策**: `frontend-react/src/api/http.ts` 用 `ky.create({ prefixUrl: '/api/v1', timeout: 30000 })`。`beforeRequest` 注入 `Authorization: bearer <token>`；排除登录配置、滑块、登录、注册。若 `expiresAt` 已过，先单飞刷新再发业务请求（对齐现网 axios 拦截器）。`afterResponse` 处理业务 `retCode===401` 与 HTTP 401：共用同一把刷新锁，成功则重放，失败则清会话并跳登录（带安全 `redirect`）。`request<T>({ silent })` 非 silent 时网络错误提示「网络异常，请检查您的网络情况」或服务端 `message`。关闭 ky 默认 retry。JSON 走默认；`FormData` 不手动设 Content-Type。刷新 token 使用无 401 hook 的独立 ky 实例调用 `PUT /common/refreshToken`。导出记账与后台审计 CSV 用 `blob`。截图解析超时 5 分钟。不引入 axios / ofetch。

**理由**: grilling 锁定 ky。语义必须对齐现网 `frontend/src/utils/api-services`。

**备选方案**:

- 继续 axios：与锁定决策冲突 — 否决。
- 让 TanStack Query 负责 401 刷新：刷新是传输层职责，且登录/滑块不走 Query — 否决。

## 5. 服务端状态与客户端状态分开

**决策**: 列表、详情、概览、预算、计划、资产、后台等服务端数据走 TanStack Query；`queryFn` 只调 `api/`。默认 `retry: 0`、`refetchOnWindowFocus: false`。mutation 成功后按带 `billId` 的 key 失效。退出登录 `queryClient.clear()`。token、当前账本、页签不进 Query：账本 ID 与页签以 URL 为准，并同步写入 `sessionStorage` 的 `billId` / `tabValue`。登录、注册、滑块、刷新 token 直接调 ky。不引入 Zustand / Pinia。

**理由**: grilling 锁定 Query。电脑端账本已在地址栏，不必再复制一份全局店。避免窗口聚焦反复拉取叠出多次提示。

**备选方案**:

- 全部放客户端店：会复制服务端缓存 — 否决。
- 全部放 Query（含 token）：会话不是服务端列表资源，且切流必须读写现网键 — 否决。

## 6. 本机键名保持不变

**决策**: 下列键名与读写位置保持与现网一致，切流后同一标签页可续上：

| 键 | 位置 | 用途 |
|----|------|------|
| `userInfo` | sessionStorage | 登录会话 JSON（含 accessToken、refreshToken、isAdmin 等） |
| `expiresAt` | sessionStorage | 过期毫秒时间戳 |
| `billId` | sessionStorage | 当前账本 |
| `tabValue` | sessionStorage | 当前页签（如 `record` / `overview` / `bills`） |

电脑网页现网无 `localStorage` 的自加建议或 `lastRecordPref`；本切片不新增这些键。

**理由**: FR-007、FR-007a。改键名会让切流后同一标签页掉登录。

**备选方案**: 改用新键名再做迁移：切流窗口更容易丢会话 — 否决。

## 7. 路由用 TanStack Router，路径一一对应

**决策**: 保留临时工程已有的 TanStack Router 文件路由，不做 React Router。`base`：生产 `/pc/`，本地开发 `/`（对齐现网 Vite）。路径与现网一致：`/login`、`/layout/bill`、`/layout/bill/$billId/{record,overview,annual-report,budget,plan,asset}`、`/layout/admin`。查询参数 `redirect`、`costTypeId` 含义不变。未登录跳 `/login?redirect=`（只允许站内相对路径）。已登录访问登录页则回合法 `redirect` 或账本墙。非管理员进 `/layout/admin` 提示「非管理员没有权限」并回 `/layout/bill`。未知路径落地 404「页面不存在」，可回账本墙。启动时若 `location.hash` 为 `#/...`，`history.replaceState` 到无 `#` 路径。

**理由**: grilling 要求路径与现网一致；脚手架已是 TanStack Router；FR-008 要求 hash 书签回退。

**备选方案**:

- 改成 react-router（与 H5 相同）：要拆掉已有文件路由，无产品收益 — 否决。
- 改信息架构或改路径：违反换皮不换规则 — 否决。
- TanStack Start SSR：违反静态 `/pc/` 部署合同 — 否决。

## 8. 工具、图表与助手流式

**决策**: `jsrsasign` RSA-OAEP-256、dayjs、echarts、现网 iconfont 继续用。无框架工具（日期、分类图标、RSA）按文件平移。助手用 `@ai-sdk/react`（或与现网 `ai` 包对等的 React 传输）对接 `POST /api/v1/ai/chat` 的 UI Message Stream；停止标注文案对齐「已停止生成」。Markdown 用 React 渲染，不引入 `markstream-vue`。Nginx 对该路径关闭缓冲的现网约定不变。

**理由**: 密码加密、图表口径、助手流式与现网必须一致。

**备选方案**: 换加密库或图表库：增加对等风险 — 否决。

## 9. 开发端口、包管理与切流回退

**决策**: 包管理用 pnpm。开发期 `script/dev.js` 的 pc 任务改跑 `frontend-react`，端口 **4000**，代理 `/api` 到 `127.0.0.1:8000`（对齐现网 `frontend/vite.config.ts`）。去掉脚手架 README 中的 TanStack Start 假设与默认 3000 端口。冻结的 Vue 快照如需对照，另开预览端口，不占用生产路径。切流后 `install.js` / `dev.js` 仍指向 `frontend`。切流失败时，用切流前的 `frontend` 构建产物回滚静态资源；在全量对等完成前不得覆盖生产 `/pc/`。

**理由**: 规格要求未齐之前生产仍走现行完整入口。本地端口与现网开发习惯一致。

**备选方案**: 开发期改生产 Nginx 指向临时工程：违反 FR-024 — 否决。

## 10. 测试方式

**决策**: 不新增测试框架。以 `pnpm build`、类型检查（及现有 Biome check），以及浏览器按手册第 4–10、17 章对照冻结快照做主路径验收。实现阶段必须实机走主路径，不只看截图。

**理由**: 宪章禁止编造当前不存在的覆盖率标准。现行电脑网页也以手工验收为主。

**备选方案**: 为本切片补全套 E2E：超出本次规格，且不能替代手册对照 — 不作为门禁。
