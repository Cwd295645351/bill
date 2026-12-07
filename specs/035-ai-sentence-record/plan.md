# 实现计划：一句话记账与收入混合解析

**功能分支**: `035-ai-sentence-record` | **日期**: 2026-12-07 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/035-ai-sentence-record/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

给小程序和 H5 的记一笔加上一句话解析：打开默认进入手工记账，用「手工记账 / 一句话解析」按钮切换。系统只返回草稿，解析成功后切回手工记账并预填，成员确认后才走现有保存。成员第一次看到该入口时，就必须能解析支出、收入和混合句。电脑不加一句话入口，但批量解析改为支出页和收入页共用同一按钮，并支持收入行；结果表删除须二次确认。解析不写库，不改归属人默认规则，同步用户手册。不新增独立页面路由。

技术路径：

- 新增 `POST /api/v1/ai/parse-one`，编排顺序与现网批量解析一致，复用统一调用、日额度和审计。成功 `data` 为 `{ items }`，最多 20 条。
- 日期由提示词约束模型按条给出。服务端只校验 `YYYY-MM-DD`，不合法时回落当天。
- 小程序与 H5 用专用预填写入表单，不走编辑回填。
- 扩展 `parse-batch` 每行的可选字段 `type`、`incomesTypeId`、`incomesTypeName`；电脑按行保存收支。
- 不新增依赖，不改库表。

详见 [research.md](./research.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js + Koa 2（`server/`）。电脑网页 Vue 3（`frontend/`）。H5 为 Vue 3（`mobile-h5/`）。小程序为原生 TypeScript（`miniapp/`）。

**主要依赖**: 现有 `chatCompletions`、`acquireDailyQuota`、`writeAiAudit`、`loadTypeLists`、`readBillRole`、`resolveTimeZone`。不新增第三方包。

**存储**: 不新增表。草稿不入库。日额度仍用 Redis。审计仍写现有审计记录，能力名新增 `parse-one`。

**测试**: 仓库无强制自动化测试门禁。按 [quickstart.md](./quickstart.md) 手工验收。日期裁定和结果收敛是纯函数，实现阶段可用固定字符串核对，是否落成脚本不作为门禁。

**目标平台**: 后端 `/api/v1`、电脑网页 `/pc/`、H5 `/mobile/`、微信小程序。官网和已关停的旧 `mobile/` 不改。

**项目类型**: monorepo 增量。

**性能目标**: 一句话解析按规格 SC-002 抽检：小程序与 H5 各 20 次成功解析「今天午饭 35」，每端至少 19 次在 8 秒内返回。服务端上游超时 25 秒，短于 H5 现有 30 秒请求超时。批量解析超时保持 5 分钟。

**约束**: 解析不写库。类型只来自账本未隐藏名单。不返回把握度。电脑批量保存必须按行提交收支。H5 切收支会清空备注，预填须先切类型再写备注。

**规模/范围**: 一个新解析接口，一个批量解析响应扩展，小程序与 H5 各两处记一笔入口，电脑记账页批量解析，用户手册相关章节。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.9.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只加解析预填和批量收入行，不重做记账。 | 通过。手册同步。 |
| II. 多端边界不可混用 | 通过。改 API、小程序、H5、电脑批量解析。官网和旧 `mobile/` 不改。电脑不加一句话。 | 通过。H5 不引入批量解析。 |
| III. 账本隔离与记账权限 | 通过。成员校验、归属人规则、记账人规则保持。 | 通过。草稿不含归属人。收入仍单人。 |
| IV. 公开契约向后兼容 | 通过。新接口是新增。批量解析只加字段。 | 通过。见契约。电脑页面同批发布。 |
| V. 密钥与部署约束 | 通过。无新密钥，无新部署路径。 | 通过。文档中文，标识符英文。 |
| 技术栈落点 | 通过。接口在 `server/modules/ai`。 | 通过。见下方源码树。 |

无未通过的门禁。宪章不必升版。

### 设计后复核

- `parse-one` 与 `parse-batch` 共用日额度，失败文案沿用现网。
- 批量解析新增字段是扩展，旧支出行字段仍在。电脑必须同批改保存组装，否则收入行会写错。
- 预填不得走编辑 `initial.id`，否则会带上原归属人。
- 日期由提示词按条约束，两端共用同一接口结果。
- 实现顺序建议：服务端 `parse-one` 与日期/类型收敛 → 扩展 `parse-batch` → 小程序预填与队列 → H5 同样能力 → 电脑批量入口、收入行、按行保存、删除确认 → 手册 → 按快速验收走三端。

## 项目结构

### 文档（本功能）

```text
specs/035-ai-sentence-record/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── ai-parse-one.md
│   ├── ai-parse-batch.md
│   └── ui-clients.md
├── checklists/requirements.md
└── tasks.md
```

`tasks.md` 已由任务拆分生成，实现时按该清单执行。

### 源码（仓库根）

```text
server/modules/ai/
├── router.ts                 # 新增 POST /parse-one；parse-batch 加载收入类型并返回新字段
├── parse-service.ts          # parseOne、提示词、类型/日期/金额收敛；batch 提示词识别收支
└── types.ts                  # ParseOne 入参、草稿、批量行新增字段

miniapp/miniprogram/
├── apis/index.ts             # parseOne
├── components/record-form/   # 预填方法，不改归属人，防偏好分类覆盖
├── pages/record-add/         # 默认手工记账；按钮切换一句话解析；草稿列表、队列、跳过
└── packageDetail/pages/record-create/  # 同上

mobile-h5/src/
├── api/ai.ts                 # parseOne
├── components/RecordForm.vue # 预填方法
├── views/record-add/RecordAddView.vue
└── views/record-create/RecordCreateView.vue

frontend/src/views/record/
├── Record.vue                # 两页共用批量解析；按行类型列；删除确认
├── hooks/use-parse.ts        # 读取 type 与收入类型
└── hooks/use-add-edit.ts     # 批量保存按行提交收支和收入类型

docs/用户手册.md               # 6.7、11.4、12.3 及相关对照
```

不改：`server/utils/ai/` 的调用底座、记账保存接口契约、官网、旧 `mobile/`。

**结构决策**: 解析编排继续放在 `server/modules/ai`。手机队列状态放在记一笔页面，不进全局存储。记一笔用同页两种视图：默认手工记账，按钮切到一句话解析；解析成功后切回手工并预填。手工表单保持挂载，以便预填仍能写入。电脑批量逻辑留在现有记账页 hooks，不新开页面。

## 复杂度跟踪

| 违规项 | 为何需要 | 更简单方案及否决原因 |
|--------|----------|----------------------|
| 新增 `parse-one` 而不是复用 `parse-batch` | 手机一句话按语义拆笔，不是一行一条 | 手机改调批量解析：无法处理混合句，也和电脑批量职责冲突 |
| 电脑批量保存改为按行提交收支 | 现网整批沿用当前页类型，收入行无法正确入账 | 只改解析展示、保存仍用当前页类型：收入行会记成支出或类型丢失 |
