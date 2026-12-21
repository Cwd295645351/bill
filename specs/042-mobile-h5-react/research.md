# 研究记录：移动端 H5 全量行为对等替换

**功能分支**: `042-mobile-h5-react`  
**日期**: 2026-12-21

技术上下文无「待澄清」。下列决策来自 grilling 锁定项、规格澄清，以及对现行 `mobile-h5/` 的对照。

## 1. 同一客户端换栈，不新增一端

**决策**: 开发期在已有 `mobile-react/` 用 React 19 + TypeScript + Vite 重写手机网页；全量对等验收通过后，用该工程覆盖 `mobile-h5/`，`package.json` 名称保持 `bill-mobile-h5`，删除 Vue 源码与临时 `mobile-react/`。生产路径仍为 `/mobile/`。不恢复旧 `mobile/`，不改 `server/`、`frontend/`、`miniapp/`、`website/`。

**理由**: 规格要求取代而非并存；宪章要求规范目录仍是 `mobile-h5/`。开发期临时目录只为对照冻结快照，不得写进长期约定。

**备选方案**:

- 长期保留 `mobile-react/` 与 Vue 并存：违反 FR-001 — 否决。
- 直接在 `mobile-h5/` 原地改写：无法对照冻结快照，紧急线上修复也会互相踩踏 — 否决。

## 2. 宪章必须先改再实现

**决策**: 宪章已 MINOR 升至 `3.11.0`（2026-12-21）：原则 II 表格中移动端 H5 由「Vue 3」改为「React + antd-mobile」；技术栈落点仍写 `mobile-h5/src/`。不把 `mobile-react/` 写入长期宪章。切流完成后再把 `readme.md`、`deploy/`、`docs/用户手册.md` 中的「Vue3 + Vant」改为与宪章一致。

**理由**: 原宪章 v3.10.1 与本计划栈冲突。治理要求先改宪章再让后续工作生效。该门禁已完成。

**备选方案**:

- 只在 Constitution Check 写例外、不改宪章：后续 analyze/implement 会持续撞门禁 — 否决。
- 把临时目录 `mobile-react/` 写进宪章：切流后该目录会删除 — 否决。

## 3. 界面库与主题

**决策**: 组件库用 antd-mobile。根上 `ConfigProvider` 绑定品牌绿 `#1f6f5b`。保留 `--ledger-*` / `--bill-*`；原 `--van-*` 改为 antd-mobile 主题 token。不追求像素级一致。金额键盘、拼图滑块、记账表单、分类宫格、ECharts 封装按现网交互合同用 React 重写。账本列表左滑可改为 `SwipeAction`，业务结果必须相同。

**理由**: 无官方 Vant React。规格允许换皮不换规则。

**备选方案**:

- 继续用 Vant 的非官方 React 移植：维护风险高 — 否决。
- 像素级复刻 Vant：超出规格，成本高 — 否决。

## 4. HTTP 只用 ky

**决策**: `mobile-react/src/api/http.ts` 用 `ky.create({ prefixUrl: '/api/v1', timeout: 30000 })`。`beforeRequest` 注入 `Authorization: bearer <token>`。`afterResponse` 处理业务 `retCode===401` 与 HTTP 401：共用单飞刷新锁，成功则重放原请求，失败则清会话并跳登录。`request<T>({ silent })` 在非 silent 时对网络错误 Toast。关闭 ky 默认 retry，避免与 401 刷新叠加重试。JSON 走默认；`FormData` 不手动设 Content-Type。刷新 token 使用无 401 hook 的独立 ky 实例。不引入 axios / ofetch。截图解析超时保持现网 5 分钟。

**理由**: grilling 锁定 ky。语义必须对齐现网 `mobile-h5/src/api/http.ts`。

**备选方案**:

- 继续 axios：与锁定决策冲突 — 否决。
- 让 TanStack Query 负责 401 刷新：刷新是传输层职责，且登录/滑块不走 Query — 否决。

## 5. 服务端状态与客户端状态分开

**决策**: 列表、详情、概览、预算、计划、资产等服务端数据走 TanStack Query；queryFn 只调 `api/`。默认 `retry: 0`、`refetchOnWindowFocus: false`。mutation 成功后按带 `billId` 的 key 失效。退出登录 `queryClient.clear()`。Zustand 只保留 `session`、`bill-context`、`asset-view`。token 与当前账本不进 Query。登录、注册、滑块、刷新 token 直接调 ky。

**理由**: 避免把接口列表再缓存一份到客户端店；也避免窗口聚焦反复拉取叠出多次 Toast。

**备选方案**:

- 全部放 Zustand：会复制服务端缓存，难与现网单次拉取对齐 — 否决。
- 全部放 Query：会话与资产页开关不是服务端资源 — 否决。

## 6. 本机键名保持不变

**决策**: 下列键名与读写位置保持与现网一致，切流后同一浏览器可续上：

| 键 | 位置 | 用途 |
|----|------|------|
| `userInfo` | sessionStorage | 登录会话 |
| `expiresAt` | sessionStorage | 过期时间 |
| `lastBillId` | sessionStorage | 上次账本 |
| `editingRecord` | sessionStorage | 进入编辑页的当前流水 |
| `contentSuggestions` | localStorage | 自加内容建议 |
| `lastRecordPref` | localStorage | 上次分类与归属默认值 |

**理由**: FR-007、FR-007a、FR-012。`lastRecordPref` 与自加建议、上次账本同属切流必须续上的本机习惯。

**备选方案**: 改用新键名再做迁移脚本：切流窗口更容易丢数据 — 否决。

## 7. 路由与守卫一一对应

**决策**: 使用 react-router，history basename `/mobile/`。路径与 name 对齐现网：`/login`、`/join`、`/bills`、`/record-add`、`/mine`、`/bill/:id`、`/bill/:id/budget|plan|overview|asset...`、`/record/create|edit|search`。未登录跳 `/login?redirect=`；已登录访问登录页则回合法 `redirect` 或账本列表；未知路径回 `/bills`。离开资产路径时 `asset-view.reset()`。

**理由**: grilling 要求页面路径与现网一致；SC-005 要求刷新业务页可重开。

**备选方案**: 改信息架构或改路径：违反换皮不换规则 — 否决。

## 8. 工具与图表原样复用

**决策**: `jsrsasign` RSAOAEP256、dayjs、echarts、iconfont 继续用。`rsa`、`date`、`records`、`category-icon`、`money-key`、`upload-photos`、`content-suggestions`、`record-pref` 等无框架工具按文件平移。

**理由**: 密码加密、备注拼装、分类图标与现网必须一致。

**备选方案**: 换加密库或图表库：增加对等风险 — 否决。

## 9. 开发端口、包管理与切流回退

**决策**: 包管理用 pnpm。开发期 `script/dev.js` 的 h5 任务改跑 `mobile-react`，端口 4100，代理 `/api` 到 `127.0.0.1:3000`。冻结的 Vue 快照如需对照，另开预览端口，不占用生产路径。切流后 `install.js` / `dev.js` 仍指向 `mobile-h5`。切流失败时，用切流前的 `mobile-h5` 构建产物回滚静态资源；在全量对等完成前不得覆盖生产 `/mobile/`。

**理由**: 规格要求未齐之前生产仍走现行完整入口。仓库脚本最终仍认规范目录。

**备选方案**: 开发期改生产 Nginx 指向临时工程：违反 FR-022 — 否决。

## 10. 测试方式

**决策**: 不新增测试框架。以 `pnpm build`、类型检查，以及浏览器按手册第 12 章对照冻结快照做主路径验收。实现阶段必须实机走主路径，不只看截图。

**理由**: 宪章禁止编造当前不存在的覆盖率标准。本仓库 H5 现行也以手工验收为主。

**备选方案**: 为本切片补全套 E2E：超出本次规格，且不能替代第 12 章对照 — 不作为门禁。
