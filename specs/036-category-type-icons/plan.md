# 实现计划：收支类型图标与手机分类轮播

**功能分支**: `036-category-type-icons` | **日期**: 2026-12-08 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/036-category-type-icons/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

小程序与移动端 H5 的记一笔 / 改一笔分类区改为图标 + 名称，容器为无彩色填充的描边圆；可视高度约三行四列，超出左右滑动分页，多于一页才显示页码指示；已有选中分类时轮播自动停在其所在页。小程序账单详情与搜索、H5 账单详情与搜索、电脑记账流水的**单笔明细行**在分类名旁显示同类图标。电脑新增/编辑仍用下拉；日汇总条、一句话草稿列表、批量解析类型列不加图标。

技术路径：仓库根 `icon.zip`（`font_5259527_c2dz11itsnb/`）落到三端静态资源；三端各一份按类型名称精确匹配解析图标 class 的工具（见映射契约，不含「其他/兼职」别名）；小程序改造 `category-grid` 为原生 `swiper`；H5 用 Vant `Swipe`；列表侧在现有分组工具或模板中挂上图标 class。不改 API、不改库表、不改类型配置。

详见 [research.md](./research.md)。

## 技术上下文

**语言/版本**: TypeScript。电脑网页 Vue 3（`frontend/`）。H5 Vue 3（`mobile-h5/`）。小程序原生 TypeScript（`miniapp/`）。本切片不改后端。

**主要依赖**: 现有 Vant（H5）、Vant Weapp（小程序）、Element Plus（电脑）。新增静态 iconfont 字体资源。H5 注册既有未用的 `Swipe` / `SwipeItem`。不新增 npm 包。

**存储**: 不适用。图标不入库；按客户端类型名称解析。

**测试**: 仓库无强制自动化测试门禁。按 [quickstart.md](./quickstart.md) 手工验收。

**目标平台**: 微信小程序、移动端 H5 `/mobile/`、电脑网页 `/pc/`。官网与已关停的旧 `mobile/` 不改。

**项目类型**: monorepo 增量（纯前端展示）。

**性能目标**: 分类区首屏高度明显低于改前铺满；翻页与选中无卡顿；默认类型图标匹配率 100%（SC-002）。

**约束**: 不改记账保存契约与类型配置；电脑表单不得改成轮播；仅一页隐藏指示；编辑/预填须自动定位选中页。

**规模/范围**: 三端字体资源与映射工具；小程序 `category-grid` + 两处流水列表；H5 `RecordForm` + 两处流水列表；电脑 `Record.vue` 明细行；用户手册相关描述按交付更新。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.9.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只改分类展示与列表旁图标。 | 通过。手册交付时同步。 |
| II. 多端边界不可混用 | 通过。改小程序、H5、电脑列表。官网与旧 `mobile/` 不改。电脑表单仍下拉。 | 通过。见源码树与 UI 契约。 |
| III. 账本隔离与记账权限 | 通过。不改权限与归属。 | 通过。 |
| IV. 公开契约向后兼容 | 通过。无 API / 库表变更。 | 通过。见 [contracts/](./contracts/)。 |
| V. 密钥与部署约束 | 通过。无新密钥；静态字体进各端资源目录。 | 通过。文档中文，标识符英文。 |
| 技术栈落点 | 通过。改动落在 `miniapp/`、`mobile-h5/`、`frontend/`。 | 通过。 |

无未通过的门禁。宪章不必升版。

### 设计后复核

- 映射只在客户端按名称解析，不新增服务端图标字段，符合 FR-008。
- 三端各维护一份映射工具，避免跨工程共享模块引入新耦合；逻辑保持一致（见 research）。
- 实现顺序建议：字体资源与映射 → 小程序轮播 → H5 轮播 → 三端列表图标 → 手册 → 按快速验收走三端。

## 项目结构

### 文档（本功能）

```text
specs/036-category-type-icons/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── category-icon-map.md
│   └── ui-clients.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 已生成
```

### 源码（仓库根）

```text
icon.zip                     # 源包；实现时拷贝进三端，清理临时解压目录

miniapp/miniprogram/
├── assets/iconfont/         # 新增：字体 + iconfont.wxss
├── app.wxss                 # 全局引入 iconfont
├── utils/category-icon.ts   # 新增：名称→class、分页、页索引
├── components/category-grid/  # swiper 三行四列 + 描边圆图标
├── utils/records.ts         # 分组时挂 categoryIconClass
└── packageDetail/pages/
    ├── bill-detail/         # 明细行分类旁图标
    └── record-search/       # 同上

mobile-h5/src/
├── assets/iconfont/         # 新增
├── main.ts                  # import css；注册 Swipe / SwipeItem
├── utils/category-icon.ts   # 新增
├── utils/records.ts         # 挂 categoryIconClass
├── components/RecordForm.vue  # van-swipe 分类区
└── views/
    ├── bill-detail/BillDetailView.vue
    └── record-search/RecordSearchView.vue

frontend/src/
├── assets/iconfont/         # 新增
├── main.ts 或入口样式        # import css
├── utils/category-icon.ts   # 新增
└── views/record/Record.vue  # 明细行 tips 旁图标；日汇总不动
```

**结构决策**: 纯前端增量。不改 `server/`、`website/`、旧 `mobile/`。图标资源各端各一份，符合现有三端独立打包。

## 复杂度跟踪

> 本切片无宪章违规需正当化。
