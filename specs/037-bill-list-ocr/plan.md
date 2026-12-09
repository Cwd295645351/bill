# 实现计划：账单列表截图 OCR 三端解析

**功能分支**: `037-bill-list-ocr` | **日期**: 2026-12-08 | **规格**: [spec.md](./spec.md)

**输入**: `/specs/037-bill-list-ocr/spec.md` 中的功能规格

**说明**: 本文件由 `/speckit-plan` 填写；其定义描述执行工作流。

## 摘要

给小程序、H5、电脑同期加上「账单列表截图」解析：选 1～9 张 jpeg/png/webp（仅相册/本地文件，不拍照、不转码），服务端按序云端 OCR 抽字并拼接后**一次**走文本智能解析，返回与 `parse-one` 同形的草稿（至少 1 条，**条数不设上限**）；手机复用一句话多条确认队列，电脑填入批量草稿表。截图不进对象存储、不写 `transaction_images`、落库不附图。OCR 未配置/失败不计日额度；已打文本模型计 1 次（与张数无关）。合并阿里云 AccessKey 到 `server/config/aliyun.ts`，环境变量改为 `ALIYUN_ACCESS_KEY_*`，废除 `OSS_ACCESS_KEY_*` 回落。不引入本地 OCR / onnx。同步用户手册；不改 AI 路线图文档。

技术路径：

- 新增 `POST /api/v1/ai/parse-image`（multipart：`billId` + 同名多 `file` + 可选 `timezone`），能力名 `parse-image`；张数 1～9。
- OCR：阿里云通用文字识别 HTTP（优先基础版），Buffer→base64，不经业务 OSS；各图识别块按位置排成换行纯文本后按上传顺序拼接。
- 结构化：对拼接全文用账单列表专用提示词 + 复用 `parse-one` 同源后处理（类型/金额/日期收敛）；**不对条数截断**（与 `parse-one` 的 20 条上限不同）。
- 计次：OCR 阶段前不计次；仅在即将调用文本模型前 `acquireDailyQuota`；多图仍计 1 次。
- 配置：新建 `server/config/aliyun.ts`；`image-service` / `avatar-service` 改引用；OCR 只读该配置。
- 三端：小程序/H5 记一笔三态加「账单截图」且可多选；电脑支出/收入页并列「账单截图解析」且可多选。

详见 [research.md](./research.md)。

## 技术上下文

**语言/版本**: TypeScript。后端 Node.js + Koa 2（`server/`）。电脑 Vue 3（`frontend/`）。H5 Vue 3（`mobile-h5/`）。小程序原生 TypeScript（`miniapp/`）。

**主要依赖**: 现有 `chatCompletions`、`acquireDailyQuota`、`writeAiAudit`、`loadTypeLists`、`readBillRole`、`koa-body` multipart、`ali-oss`（仅既有上传改读新配置）。OCR 用出站 `fetch`/HTTPS，**不**新增阿里云 OCR SDK、**不**新增 onnx/Paddle/tesseract。

**存储**: 不新增表。草稿不入库。截图仅请求内存 Buffer。日额度仍用 Redis。审计写现有 `ai_call_audits`，能力名新增 `parse-image`（不含原图与完整 OCR 正文）。

**测试**: 无强制自动化门禁。按 [quickstart.md](./quickstart.md) 三端手工验收；计次与格式拒绝可用联调用例核对。

**目标平台**: 后端 `/api/v1`、电脑 `/pc/`、H5 `/mobile/`、微信小程序。官网与旧 `mobile/` 不改。

**项目类型**: monorepo 增量。

**性能目标**: 路由硬超时合计约 **40～60s**（随张数增加 OCR 耗时；建议单张 OCR ≤15s、文本模型 ≤25s）。成功样本 SC-002：至少 80% 在 **40s** 内返回（SLO，不等于硬超时）。每图 ≤10MB、一次 1～9 张。本机无常驻 OCR 模型。

**约束**: 禁止本地 OCR 主路径与多模态整图主路径；禁止截图入 OSS/附图；密钥统一且旧名作废无回落；三端同期对成员可见上线；HEIC 等直接拒绝不转码。

**规模/范围**: 1 个新解析接口 + 阿里云配置合并与 env 改名 + OCR 适配 + 三端入口/选图/结果衔接 + 用户手册；不改路线图 HTML/AI.md。

## 宪章检查

*门禁：须在阶段 0 研究前通过；阶段 1 设计后再复核一次。*

对照 `.specify/memory/constitution.md`（v3.9.0）。

| 原则 | 设计前 | 设计后 |
|------|--------|--------|
| I. 存量优先，增量规格化 | 通过。只加截图解析与确认衔接，不重做记账。 | 通过。手册同步；路线图本期不动。 |
| II. 多端边界不可混用 | 通过。改 API、小程序、H5、电脑记账页。官网与旧 `mobile/` 不改。 | 通过。见源码树；无跨端塞职责。 |
| III. 账本隔离与记账权限 | 通过。成员校验、归属人/记账人规则不变；草稿不含归属人。 | 通过。落库仍走现有保存。 |
| IV. 公开契约向后兼容 | 通过。新增 `parse-image`；`parse-one`/`parse-batch` 不改形状。 | 通过。见 [contracts/](./contracts/)。env 改名是运维破坏性配置升级，须各环境同步，不做旧名回落（规格已批准）。 |
| V. 密钥与部署约束 | 通过。密钥仍只进环境变量；统一为 `ALIYUN_ACCESS_KEY_*`。 | 通过。配置集中 `server/config/aliyun.ts`；文档中文、标识符英文。 |
| 技术栈落点 | 通过。接口在 `server/modules/ai`；配置与 `ai.ts`/`db.ts` 同层。 | 通过。见下方源码树。 |

无未通过的门禁。宪章不必升版。`OSS_ACCESS_KEY_*` 废除属规格明确的配置破坏性变更，须在部署说明与 `.env.example` 中写清，实现阶段不得偷偷兼容旧名。

### 设计后复核

- `parse-image` 与 `parse-one`/`parse-batch` 共用日额度键，但**占用时机不同**：仅文本模型调用前占次。
- OCR 与 LLM 均为出站 HTTP；硬超时上沿约 60s（与 FR-008 一致）；SC-002 的 40s 为成功样本抽检 SLO。多图 OCR 须串行并尽早释放 Buffer，避免 9×10MB 峰值叠加。
- 三端必须同批对成员可见；实现顺序可后端 → 小程序/H5 → 电脑 → 手册，但发布门禁以三端齐备为准。
- `image-service` / `avatar-service` 改读统一配置后，头像与记账图上传回归为必测项。
- 预填/批量表不得附带截图；手机不得走编辑回填带 `initial.id`；客户端**不得**对 `items` 再做条数截断。
- 小程序多图：**不得**依赖单文件 `wx.uploadFile` 分次上传再打模型；须一次请求组装同名多 `file` 的 multipart（例如读临时文件为 ArrayBuffer 后自建 boundary，经 `wx.request` 提交）。

## 项目结构

### 文档（本功能）

```text
specs/037-bill-list-ocr/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── ai-parse-image.md
│   ├── aliyun-config.md
│   └── ui-clients.md
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks 生成；本命令不创建
```

### 源码（仓库根）

```text
server/config/
└── aliyun.ts                      # 新建：ALIYUN_ACCESS_KEY_* + OSS 桶相关；可选薄封装 createOssClient

server/modules/ai/
├── router.ts                      # 新增 POST /parse-image
├── parse-image-service.ts         # 新建：OCR→文本→结构化编排
├── parse-service.ts               # 复用/抽出 parse-one 后处理与列表提示词辅助
├── ocr-aliyun.ts                  # 新建：阿里云通用文字识别 HTTP（或 utils/ocr/ 等价落点）
└── types.ts                       # ParseImage 入参/结果（items 同 ParseDraftItem）

server/modules/transaction/image-service.ts   # 改读 config/aliyun；删本地 getOssConfig
server/modules/auth/avatar-service.ts         # 同上
server/.env.example                           # OSS_ACCESS_KEY_* → ALIYUN_ACCESS_KEY_*
deploy/ 相关说明（若已列 OSS 密钥名）         # 同步改名提示

miniapp/miniprogram/
├── apis/index.ts                  # parseImage：自建 multipart 多 file + wx.request（非单次 wx.uploadFile）
├── pages/record-add/              # 三态 + 账单截图选相册（count≤9）
└── packageDetail/pages/record-create/

mobile-h5/src/
├── api/ai.ts                      # parseImage FormData
├── views/record-add/RecordAddView.vue
└── views/record-create/RecordCreateView.vue

frontend/src/views/record/
├── Record.vue                     # 支出/收入页并列「账单截图解析」
├── hooks/use-parse.ts             # 接入 parseImage → 批量表
└── api.ts                         # parseImageTransactions

docs/用户手册.md                   # 列表截图用法、不存附件、计次、费用量级
```

不改：`docs/AI.md`、路线图 HTML、官网、旧 `mobile/`、本地 OCR 依赖、`parse-one`/`parse-batch` 成功响应形状。

**结构决策**: OCR 适配与 `parse-image` 编排落在 `server/modules/ai`（或 `ocr-aliyun.ts` 同域引用），密钥只从 `config/aliyun` 读取。手机三态状态留在记一笔页，复用一句话队列；电脑结果进现有批量草稿表，不新开路由。配置合并是本切片运维必做，与 OCR 功能同批发布。

## 复杂度跟踪

| 违规项 | 为何需要 | 更简单方案及否决原因 |
|--------|----------|----------------------|
| 新增 `parse-image` 而非扩展 `parse-one` | 入参是 multipart 图片，计次边界与文本接口不同 | 把图塞进 parse-one：破坏 JSON 契约与计次语义 |
| 统一 `ALIYUN_ACCESS_KEY_*` 并废除旧名回落 | 规格/方案明确一把钥匙；避免双轨漏配 | 保留 OSS_ACCESS_KEY_* 回落：与规格冲突，易造成「半开通」 |
| 独立 OCR 适配模块 | 出站 HTTP、签名、块排序与 LLM 编排解耦 | 全写进 router：难测且与 image-service 配置纠缠 |
