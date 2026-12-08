---

description: "收支类型图标与手机分类轮播的任务列表"
---

# 任务列表：收支类型图标与手机分类轮播

**输入**: `/specs/036-category-type-icons/` 下的设计文档

**前置条件**: plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**测试**: 规格没有要求自动化测试。本列表不含测试任务。验证按 [quickstart.md](./quickstart.md) 手工进行。

**组织方式**: 按用户故事分组。US1 手机记一笔图标轮播（P1）、US2 三端流水列表分类图标（P1）。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无依赖）
- **[Story]**: 所属用户故事（US1、US2）
- 描述中含确切文件路径

## 路径约定

- 小程序：`miniapp/miniprogram/`
- H5：`mobile-h5/src/`
- 电脑网页：`frontend/src/`
- 图标源包：仓库根 `icon.zip`（内含 `font_5259527_c2dz11itsnb/`）
- 映射契约：[contracts/category-icon-map.md](./contracts/category-icon-map.md)
- 不改：`server/`、`website/`、旧 `mobile/`、电脑分类下拉、日汇总条、一句话草稿列表、批量解析类型列
- 代码注释用中文，标识符用英文

---

## 阶段 1：准备（共享基础设施）

**目的**: 确认基线，清理临时解压，准备三端 iconfont 目录

- [X] T001 记录改动前基线：`frontend` 与 `mobile-h5` 目录各执行 `pnpm build`，小程序开发者工具能编译通过，后续对比用
- [X] T002 删除研究解压残留（若存在）：仓库根 `font_5259527_dj50g8v1uca/`、`font_5259527_c2dz11itsnb/`、`_icon_inspect/`；正式资源只进各端 `assets/iconfont/`
- [X] T003 [P] 从 `icon.zip` 的 `font_5259527_c2dz11itsnb/` 拷贝字体与精简样式到 `miniapp/miniprogram/assets/iconfont/`（含 `iconfont.ttf`/`woff` 与适配小程序的 `iconfont.wxss`，`@font-face` 指向本地字体）
- [X] T004 [P] 从同一源包拷贝到 `mobile-h5/src/assets/iconfont/`（`iconfont.css` + 字体文件）
- [X] T005 [P] 从同一源包拷贝到 `frontend/src/assets/iconfont/`（`iconfont.css` + 字体文件）

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 三端映射工具与字体全局引入。映射必须与 [category-icon-map.md](./contracts/category-icon-map.md) 一致：种子名精确匹配；扩展名仅「社保」；不得为「其他支出 / 其他收入 / 兼职」提供别名

**⚠️ 关键**: 本阶段完成前，不得开始 US1、US2

- [X] T006 [P] 新建 `miniapp/miniprogram/utils/category-icon.ts`：实现 `resolveCategoryIcon(name)`（返回 `iconClass?` 与 `short`）、`chunkCategories(list, pageSize = 12)`、`pageIndexForCategoryId(list, id)`；映射表覆盖契约全部种子名与「社保」
- [X] T007 [P] 新建 `mobile-h5/src/utils/category-icon.ts`：与 T006 相同语义的 `resolveCategoryIcon`、`chunkCategories`、`pageIndexForCategoryId`
- [X] T008 [P] 新建 `frontend/src/utils/category-icon.ts`：至少实现 `resolveCategoryIcon`（列表用）；映射表与契约一致
- [X] T009 [P] 在 `miniapp/miniprogram/app.wxss` 全局引入 `assets/iconfont/iconfont.wxss`
- [X] T010 [P] 在 `mobile-h5/src/main.ts` 引入 `assets/iconfont/iconfont.css`，并注册 Vant `Swipe`、`SwipeItem`
- [X] T011 [P] 在 `frontend/src/main.ts` 引入 `assets/iconfont/iconfont.css`

**检查点**: 三端能解析「餐饮买菜」「其它支出」「兼职外快」「社保」；「其他支出」「兼职」不得误匹配；字体 class 在页面可渲染

---

## 阶段 3：用户故事 1 - 手机记一笔用图标轮播选分类（优先级：P1）🎯 MVP

**目标**: 小程序与 H5 新增/编辑记账分类区改为描边圆图标 + 三行四列左右轮播；仅一页隐藏指示；已选分类自动定位所在页

**独立测试**: 按 [quickstart.md](./quickstart.md)「用户故事 1」在小程序与 H5 各跑一遍（≥13 支出类型翻页、收入单页无指示、编辑定位第二页、无图标自定义首字回退）

### 用户故事 1 的实现

- [X] T012 [US1] 改造 `miniapp/miniprogram/components/category-grid/index.ts`、`index.wxml`、`index.wxss`：用 `category-icon` 解析与分页；原生 `<swiper>` 每页 4×3；固定约三行高度；`indicator-dots` 仅 `pages.length > 1`；删除 `COLORS` 与彩色背景；描边圆 + iconfont（无 class 则 `short`；字体未加载或缺字时仍显示 `short`，不得阻断点选）；选中主题绿描边/名称；根据 `current` 计算并设置初始页；`current` 变化时若跨页须跳到对应页（依赖 T006、T009）
- [X] T013 [US1] 确认 `miniapp/miniprogram/components/record-form/` 仍只传 `list`/`current` 与 `bind:select`，切换支出/收入后分类列表与选中态正确，且轮播随新侧选中项定位（依赖 T012）
- [X] T014 [US1] 改造 `mobile-h5/src/components/RecordForm.vue` 分类区为 `van-swipe`/`van-swipe-item`：每页 4×3、约三行高度、仅多页显示指示、描边圆 iconfont、去掉 `COLORS` 与动态 background；用 `pageIndexForCategoryId` 设初始页；切收支与 `categoryId` 变化时同步页；无映射或字体未加载时回退首字，不得阻断点选（依赖 T007、T010）

**检查点**: 小程序与 H5 记一笔/改一笔分类轮播可独立验收；电脑表单仍为下拉

---

## 阶段 4：用户故事 2 - 三端流水列表显示分类图标（优先级：P1）

**目标**: 小程序账单详情与搜索、H5 账单详情与搜索、电脑记账流水单笔明细行在分类名旁显示图标；日汇总/草稿/批量解析不加图标

**独立测试**: 按 [quickstart.md](./quickstart.md)「用户故事 2」三端核对默认分类图标与无映射回退

### 用户故事 2 的实现

- [X] T015 [P] [US2] 在 `miniapp/miniprogram/utils/records.ts` 分组时按 `costTypeName`/`incomesTypeName` 写入 `categoryIconClass`（无匹配则空）（依赖 T006）
- [X] T016 [P] [US2] 在 `miniapp/miniprogram/packageDetail/pages/bill-detail/index.wxml` 与对应 wxss 于分类名旁渲染小号 iconfont（有 `categoryIconClass` 时）；不改权限与删除交互（依赖 T015、T009）
- [X] T017 [P] [US2] 在 `miniapp/miniprogram/packageDetail/pages/record-search/index.wxml` 与对应 wxss 做与 T016 相同的分类旁图标（依赖 T015、T009）
- [X] T018 [P] [US2] 在 `mobile-h5/src/utils/records.ts` 分组时写入 `categoryIconClass`（依赖 T007）
- [X] T019 [P] [US2] 在 `mobile-h5/src/views/bill-detail/BillDetailView.vue` 明细行分类名旁显示小号图标（依赖 T018、T010）
- [X] T020 [P] [US2] 在 `mobile-h5/src/views/record-search/RecordSearchView.vue` 明细行做与 T019 相同处理（依赖 T018、T010）
- [X] T021 [US2] 在 `frontend/src/views/record/Record.vue` 单笔明细行 `detail[typeName]` 前加小号 iconfont（按名称 `resolveCategoryIcon`）；**不得**改日期下方按类型汇总条、批量解析类型列、新增/编辑下拉（依赖 T008、T011）

**检查点**: 三端流水明细图标可独立验收；确认草稿列表与批量解析类型列仍为纯文字

---

## 阶段 5：打磨与横切

**目的**: 手册、验收与范围确认

- [X] T022 [P] 更新 `docs/用户手册.md` 中小程序/H5 记一笔「分类格子」相关描述：改为图标 + 约三行轮播、左右翻页；流水「归属人 · 分类」旁有图标；电脑流水明细有图标、日汇总无
- [X] T023 确认未改 `server/`、`website/`、旧 `mobile/`；电脑分类仍为下拉；一句话草稿列表类型无图标
- [X] T024 按 [quickstart.md](./quickstart.md) 完成小程序、H5、电脑手工验收（含 SC-001～SC-005；抽查无映射类型与字体异常时表单/列表可降级且不阻断）；`frontend` 与 `mobile-h5` 再跑 `pnpm build` 通过

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞** US1、US2
- **用户故事 1（阶段 3）**: 依赖基础能力；可先交付为 MVP
- **用户故事 2（阶段 4）**: 依赖基础能力；可与 US1 并行（不同文件为主）
- **打磨（阶段 5）**: 依赖 US1、US2 完成

### 用户故事依赖

- **用户故事 1（P1）**: 依赖 T006～T011 中小程序/H5 相关项——不依赖 US2
- **用户故事 2（P1）**: 依赖映射与字体引入——不依赖 US1 轮播完成即可做列表（可并行）

### 每个用户故事内部

- US1：先小程序 `category-grid`，再确认 record-form，再 H5 `RecordForm`
- US2：先 `records.ts` 挂字段，再各端模板；电脑 `Record.vue` 可最后或并行

### 并行机会

- T003、T004、T005 可并行
- T006、T007、T008 与 T009、T010、T011 可并行
- T015～T020 在基础能力完成后可并行；T021 可与手机列表并行
- US1 与 US2 在阶段 2 完成后可分人并行

---

## 并行示例：基础能力与用户故事 2

```bash
# 阶段 2 同时落三端映射与字体引入：
任务: "新建 miniapp/.../utils/category-icon.ts"
任务: "新建 mobile-h5/src/utils/category-icon.ts"
任务: "新建 frontend/src/utils/category-icon.ts"

# 阶段 4 同时改多端列表：
任务: "miniapp records.ts 挂 categoryIconClass"
任务: "mobile-h5 records.ts 挂 categoryIconClass"
任务: "frontend Record.vue 明细行图标"
```

---

## 实施策略

### 先做 MVP（仅用户故事 1）

1. 完成阶段 1：准备
2. 完成阶段 2：基础能力
3. 完成阶段 3：小程序 + H5 分类轮播
4. **停下来验收** US1
5. 再做 US2 列表图标与手册

### 增量交付

1. 准备 + 基础能力 → 映射与字体就绪
2. US1 → 手机记一笔体验达标（MVP）
3. US2 → 三端流水扫读一致
4. 打磨 → 手册与 quickstart 全量验收

### 多人并行策略

1. 共同完成准备 + 基础能力
2. 开发者 A：US1（小程序 + H5 表单）
3. 开发者 B：US2（三端列表）
4. 汇合后做手册与验收

---

## 备注

- [P] 任务 = 不同文件、无依赖
- 映射表以契约为准，禁止擅自加「其他/兼职」别名
- 每完成一个任务或逻辑组即可提交
- 可在 US1 检查点单独演示手机轮播
- 避免：改电脑下拉为轮播、给日汇总/草稿/批量解析加图标

---

## Phase 6: Convergence

- [X] T025 同步 `docs/用户手册.md` 流水明细描述与现网一致：左分类圆标 + 主行「分类 · 归属人」（含小程序/H5「归属人 · 分类」旧表述，以及 PC 6.1 若仍写「归属人在前、类型名旁小图标」则改为当前布局）；不改记账规则与日汇总纯文字约定 per Constitution I / plan: 手册交付同步 (partial)
