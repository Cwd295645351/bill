# 实现计划：年度文字重点标记与响应精简

**功能分支**: `034-annual-narrative-highlight` | **日期**: 2026-12-04 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/034-annual-narrative-highlight/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

在 [032 年度回顾](../032-annual-review/plan.md) 的年度文字之上做增量：让文字里的判断、关键金额和方向词有重点，并把成功响应收窄到页面对照所需的三项总额。年报查询、洞察规则、日额度、超时、审计都不变。

技术路径：

- 正文标记：`**` 加粗，`<expense>` 标签表示支出色，`<income>` 标签表示收入色，`==` 或 `<mark>` 表示高亮。颜色标签按组件官方文档的自定义标签用法，页面用 `setCustomComponents` 注册 `expense`、`income`。高亮用内置 HighlightNode，不另写组件。
- 服务端不校验标记，格式约束全部放在提示词里（允许哪些标记、必须成对、禁止哪些排版、给出示例）。`narrative-service.ts` 只新增一个宽松去标记的纯函数，供金额核对前使用：不配对、不拒绝，也不改动返回的文字。段数、空段、金额核对口径不变。
- `router.ts` 成功分支只返回 `year`、`narrative` 和含三项总额的 `report`。
- 电脑页面用 `markstream-vue` 渲染 `narrative`。在 `frontend/src/main.ts` 中 `import 'markstream-vue/index.css'`，使用组件库自带的段落和高亮样式。用 `setCustomComponents` 把 `expense`、`income` 映成带主题色类名的 `span`，并把 `image`、`link` 映成不发请求、不跳转的输出。交给组件前，把成对的 `<mark>…</mark>` 换成 `==…==`，让两种高亮写法都走 HighlightNode。

详见 [research.md](./research.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js + Koa 2（`server/`，CommonJS）。电脑网页 Vue 3.5 + Vite 4（`frontend/`）。

**主要依赖**: 现有 `checkNarrative`、`buildNarrativeFacts`、`parseParagraphs`、`chatCompletions`、`fixMoney`。前端新增 `markstream-vue`（`^2.0.33`）。服务端不新增依赖。

**存储**: 不使用新存储。年度文字不入库，无迁移，不改审计记录。

**测试**: 仓库无强制自动化测试门禁，`server/` 下没有现成的测试文件，`package.json` 的 `test` 是占位。按 [quickstart.md](./quickstart.md) 手工验收；宽松去标记是纯函数，可以在实现阶段用 `tsx` 喂固定字符串核对，是否落成脚本不作为本计划门禁。

**目标平台**: 电脑网页 `/pc/` 与后端 `/api/v1`。H5、小程序、官网和已关停的旧 `mobile/` 不改。

**项目类型**: monorepo 增量。后端改 `server/modules/ai`。电脑端改 `frontend/src/views/annual-report/` 与 `frontend/package.json`。

**性能目标**: 不新增数据库查询，点击到出结果仍受 60 秒超时约束。去标记是对每段文字的一次全局替换，可以忽略。前端：年度回顾路由已是懒加载，新增依赖只进入该路由的块；在最小页面里实测主块约 872 KB、压缩后约 292 KB，含 Vue 运行时，实际增量更小。

**约束**: 提示词只允许 `**…**`、`<expense>…</expense>`、`<income>…</income>`、`==…==`、`<mark>…</mark>` 这几组成对形式，不嵌套，标签不带属性。服务端不校验格式、不拒绝、不修复。渲染是唯一防线，必须 `html-policy="escape"`，且 `image` 不得发起第三方请求。方向色只用 `--ledger-expense`、`--ledger-income`，不写死色值。高亮交给内置 HighlightNode，样式来自 `markstream-vue/index.css`。年报查询接口不改。

**规模/范围**: 一个接口的成功响应收窄，一个提示词改写，一个宽松去标记纯函数，一个电脑页面区域，一个新前端依赖。不改记账、预算、概览规则，不改手机页面，不改 `server/utils/ai/` 的统一客户端。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.9.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只改年度文字的格式和响应字段，年报、洞察、额度不动。 | 通过。不重构，没有顺手改动。用户手册现有描述仍然成立，不改。 |
| II. 多端边界不可混用 | 通过。只改 `frontend/` 与 `server/`。H5、小程序、官网不改。 | 通过。新依赖只在 `frontend/`，不是平行技术栈，不影响其他端。 |
| III. 账本隔离与记账权限 | 通过。校验顺序和成员校验不变；响应里的金额反而更少。 | 通过。对照总额只来自本次重算，不采用请求体。 |
| IV. 公开契约向后兼容 | 需要注意。响应里的 `report` 收窄属于破坏性变更。规格 FR-009 已显式批准，依据是唯一调用方是电脑页面且同批发布。 | 通过。见 [契约](./contracts/ai-annual-narrative.md)。旧页面读到的三项仍然存在。 |
| V. 密钥与部署约束 | 通过。无新密钥，无新部署路径。注释与文档使用中文，标识符使用英文。 | 通过。 |
| 技术栈落点 | 通过。接口在 `server/modules/ai`，页面在 `frontend/src/views/annual-report`。 | 通过。见下方源码树。 |

无未通过的门禁。宪章不必升版。

### 设计后复核

- 服务端不再校验格式后，格式约束的质量完全取决于提示词，安全完全取决于页面渲染。两处各自要做到位：提示词要具体并给示例，页面要对不可信文字安全降级。
- 已用解析器核对加粗与中文标点相邻的句式，全部成对；用组件真实渲染核对了句中的 `<expense>`、`<income>`，中文标点紧贴标签也正确。`==文字==` 解析为 `highlight` 节点。
- 未闭合的 `<expense>` 会被渲染器自动补闭合，把该段后面的全部文字吞进颜色里。服务端不再拦截，这是接受的降级：影响只限所在段落，靠提示词里的「成对闭合」与自查降低概率。
- 渲染器的 `safe` 策略放行部分原生 HTML，`image` 会真实发起请求。页面用 `escape` 策略，并把 `image` 覆盖为空、`link` 只输出文字，这是唯一防线，不能省略，快速验收里有逐项核对。
- 年度文字的金额核对不改口径，只是在宽松去标记之后再做；比率判断依赖「数字后紧跟 `%`」，不去标记时 `**12.5**%` 会被误当成金额，去标记后相邻关系恢复。提示词仍要求整体加粗，减少这种写法。
- 响应收窄不影响重算、事实清单和核对，它们仍读完整年报。
- 实现顺序建议：服务端去标记函数与提示词 → 响应收窄 → 前端类型 → 渲染覆盖与样式 → 依赖安装 → 按快速验收走电脑页面。

### 风险

- `index.css` 在 `main.ts` 全局引入，含全局 `.container{width:100%}` 和若干断点的 `max-width`。电脑端没有单独的 `container` 类，现有类名是 `form-container` 这类复合名，不命中该选择器。因为是全局生效，快速验收要在记账、预算、计划、概览各页都看一遍布局。
- 模型不守格式的比例无法拦截。快速验收里有格式遵从度抽查（SC-008），偏低时先调提示词和示例，不加服务端校验。
- 模型可能漏写闭合标签、给标签加属性或写成大写。服务端放行，页面会把未声明的标签按字面文字显示，未闭合的颜色标签会染到所在段落末尾。影响限于该段，不占额外次数。
- 依赖体积：新增块约 0.3 MB（压缩后），只在打开年度回顾时加载。
- 解析器版本升级可能改变边界行为。依赖版本由 `pnpm-lock.yaml` 固定，升级时重新核对快速验收里的去标记表和页面降级表。
- `expense`、`income` 的覆盖组件只取 `node.content` 这段文字。服务端不再保证内部没有嵌套，嵌套的标记会以字面形式出现在该段里，属于可接受的降级。以后若要正确渲染嵌套，需要改成渲染 `children`。

## 项目结构

### 文档（本功能）

```text
specs/034-annual-narrative-highlight/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── ai-annual-narrative.md
├── checklists/requirements.md
└── tasks.md                                     # 由 /speckit-tasks 生成，本命令不创建
```

### 源码（仓库根）

```text
server/modules/ai/
├── narrative-service.ts                         # 提示词允许加粗、方向色和高亮并禁止其他排版，附示例；新增宽松去标记纯函数，checkNarrative 在去标记后核对金额，不做格式校验
└── router.ts                                    # 成功分支 report 收成三项总额

frontend/
├── package.json                                 # 新增 markstream-vue
├── pnpm-lock.yaml                               # 随安装更新
└── src/views/annual-report/
    ├── type.d.ts                                # AnnualNarrativeResult.report 收成三项
    ├── narrative-render.ts                      # 新增：专属 custom-id、expense/income/image/link 的覆盖组件及注册；成对 mark 标签归一成 ==
    ├── hooks/use-annual-report.ts               # 删除不再使用的 narrativeParagraphs；其余取数与对照逻辑不变
    └── AnnualReport.vue                         # 年度文字区域改用 MarkdownRender；方向色用 :deep 写在 .narrative 下
main.ts                                          # 新增一行 import 'markstream-vue/index.css'（全局样式）
```

不改：`server/utils/ai/`（统一客户端）、`server/modules/overview/`（年报与洞察）、年报查询接口、`docs/`、032 与 033 已归档的规格与契约、H5、小程序、官网。

**结构决策**: 覆盖组件与注册集中在一个新文件，页面只引用它，避免在 `.vue` 里内联多个 `h` 函数。去标记纯函数留在 `narrative-service.ts`，与现有 `checkNarrative`、`parseParagraphs` 同处，因为它只服务于金额核对。不新建服务端目录，不引入服务端解析器。

## 复杂度跟踪

| 违规项 | 为何需要 | 更简单方案及否决原因 |
|--------|----------|----------------------|
| 前端新增 `markstream-vue` 依赖 | 用户明确要求用该组件渲染年度文字，高亮直接用其内置 HighlightNode | 自己写一个只认这几种标记的小渲染器：更简单、不增依赖，也没有样式表和体积问题。因用户指定组件而否决，若实现中遇到无法解决的问题，这是退路 |
| 在 `main.ts` 全局引入 `markstream-vue/index.css` | 用户要求在 `main.ts` 引入组件库全局样式，高亮和段落规则随库走 | 自己写一段高亮和段落样式：少一份全局 CSS，但与组件升级脱节。因用户指定而否决 |
| 页面覆盖 `image`、`link` 并使用 `escape` 策略 | 服务端不再校验格式，页面是唯一防线；实测图片会真实发起第三方请求 | 使用默认渲染并信任提示词：模型一次违规，页面就会直接请求外部地址，被否决 |
| 响应收窄属于破坏性变更 | 规格 FR-009 批准，页面只读三项 | 响应继续带整份年报：多传没人读的数据，还容易被误当权威快照 |
