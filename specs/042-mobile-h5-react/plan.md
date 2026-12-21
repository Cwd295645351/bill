# 实现计划：移动端 H5 全量行为对等替换

**功能分支**: `042-mobile-h5-react` | **日期**: 2026-12-21 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/042-mobile-h5-react/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

把现行手机浏览器入口按冻结快照与用户手册第 12 章做全量行为对等替换。开发期在 `mobile-react/` 用 React 19 + antd-mobile 重写；全量验收通过后覆盖 `mobile-h5/`，生产仍只保留 `/mobile/`。路由、文案、校验、权限、滑块、密码加密、接口字段、错误提示、本机键名必须与现网一致；控件外观可以换，不追求像素级一致。

不改后端契约，不改电脑网页、小程序、官网。未齐之前不得切生产流量。

技术路径见 [research.md](./research.md)；本机与业务对象见 [data-model.md](./data-model.md)；HTTP 与界面合同见 [contracts/](./contracts/)；验收见 [quickstart.md](./quickstart.md)。

## 技术上下文

**语言/版本**: TypeScript。开发期 `mobile-react/` 为 React 19 + Vite；切流后规范目录仍为 `mobile-h5/`。Node.js >= 24，pnpm >= 11。

**主要依赖**: react、react-dom、react-router、antd-mobile、zustand、@tanstack/react-query、ky、echarts、dayjs、jsrsasign。不引入 axios / ofetch。

**存储**: 不改 PostgreSQL / Redis。浏览器继续使用现网 `sessionStorage` / `localStorage` 键名。

**测试**: 无新测试框架。`pnpm build` + 类型检查；按 [quickstart.md](./quickstart.md) 在浏览器对照手册第 12 章验收。

**目标平台**: 手机浏览器，生产路径 `/mobile/`。开发端口 4100，代理 `/api` 到本机 3000。

**项目类型**: monorepo 增量。主改手机网页客户端；切流时同步宪章、手册、部署说明与根脚本指向。

**性能目标**: 不低于现行手机网页的日常体验。列表与概览打开后应在可感知的短时间内看到结果；失败有可读说明。不另立新的毫秒级指标。

**约束**: 全量对等后才切流；冻结 Vue 快照（紧急线上修复除外）；HTTP 语义对齐现网 401 单飞刷新；Query 不做鉴权刷新；密钥不进源码；规格与注释用简体中文。

**规模/范围**: 手册第 12 章全部页面，含登录注册、三主 Tab、记账主路径、预算/计划/概览、家庭资产全套。约二十余个路由。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.11.0，2026-12-21 已修订）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。规格只描述这一次替换的行为对等与不能动的现网习惯。 | 通过。不借机改信息架构，不补历史规格。 |
| II. 多端边界不可混用 | 通过。同一 `mobile-h5/` 客户端的栈替换，不是新增一端。宪章 3.11.0 已将 H5 记为 React + antd-mobile，并允许切流前用临时目录对照。 | 通过。源码开发期落在 `mobile-react/`，切流后回到 `mobile-h5/src/` 并删除临时工程。临时目录名不进长期端表。 |
| III. 账本隔离与记账权限 | 通过。不改记账人、归属人、邀请与成员规则。 | 通过。界面合同继续执行手册第 14 章。 |
| IV. 公开契约向后兼容 | 通过。`/mobile/` 与 `/api/v1` 不变。 | 通过。契约只复述既有路径与字段，不改形状。 |
| V. 密钥与部署约束 | 通过。不把密钥写入前端；文档中文。 | 通过。部署仍走 `deploy/`，切流后更新构建说明中的栈表述。 |
| 技术栈落点 | 通过。H5 规范落点仍是 `mobile-h5/src/`；宪章已写明切流前可用临时目录对照。 | 通过。切流后落点恢复为 `mobile-h5/src/`；开发期临时目录不进长期宪章。 |

设计前的 Vue 3 条文冲突已由宪章 3.11.0 消除。开发期临时目录仍记入复杂度跟踪，但已获宪章授权，不是未通过门禁。

### 设计后复核

选定方案与 research 一致：ky 承担传输与 401 刷新；TanStack Query 管服务端缓存；Zustand 只管会话、当前账本、资产查看态；本机键名不变；路由与现网一一对应；自研键盘/滑块/记账表单/分类宫格/图表按交互合同重写。实现顺序：骨架 → 账号 → 主 Tab → 记账 → 账本内模块 → 资产 → 全量验收 → 覆盖 `mobile-h5` 并更新文档脚本。宪章 3.11.0 已修订，原则 II 与落点均为通过。

## 项目结构

### 文档（本功能）

```text
specs/042-mobile-h5-react/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── http-compat.md
│   └── ui-h5.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 再创建
```

### 源码（仓库根）

```text
mobile-react/                      # 开发期临时工程，切流后删除
├── package.json
├── vite.config.ts                 # base /mobile/，端口 4100，代理 /api
└── src/
    ├── api/                       # http.ts 用 ky；其余 URL/字段对齐 mobile-h5
    ├── queries/                   # 按资源划分的 Query hooks
    ├── stores/                    # session / bill-context / asset-view
    ├── utils/                     # rsa、date、records、建议、偏好等平移
    ├── components/                # SliderCaptcha、MoneyKeyboard、RecordForm、BookTabBar、图表
    ├── layouts/MainTabLayout
    ├── views/                     # 与现网页面一一对应
    ├── styles/                    # --ledger-* / --bill-*，主题 token 改绑 antd-mobile
    └── assets/iconfont/

mobile-h5/                         # 冻结对照快照；切流后被 React 工程覆盖
├── package.json                   # 名称保持 bill-mobile-h5
└── src/                           # 切流后改为 React 源码

script/dev.js                      # 开发期 h5 任务改跑 mobile-react；切流后改回
script/install.js                  # 切流后仍安装 mobile-h5
.specify/memory/constitution.md    # 已升至 3.11.0
docs/用户手册.md                   # 切流后更新栈表述（若有）
readme.md
deploy/README.md
```

**结构决策**: 开发期对照冻结 Vue 快照，在 `mobile-react/src/` 按现网分层重写。不抽跨端共享包。切流后仓库规范目录仍是 `mobile-h5/`，删除临时工程。后端与其他客户端目录不改。

## 复杂度跟踪

| 违规项 | 为何需要 | 更简单方案及否决原因 |
|--------|----------|----------------------|
| ~~原则 II 现行条文写 H5 = Vue 3~~（已消除） | 宪章 3.11.0 已改为 React + antd-mobile | 不再作为实现例外 |
| 开发期临时存在 `mobile-react/`，与冻结的 `mobile-h5/` 并行 | 必须对照冻结快照，且未齐之前生产仍走旧入口；宪章 3.11.0 已授权切流前临时对照 | 直接在 `mobile-h5/` 原地改写：无法对照，也违反「未齐不得切流」。切流后删除临时目录，不形成长期平行端 |
