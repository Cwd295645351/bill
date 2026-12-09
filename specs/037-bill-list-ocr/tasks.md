# 任务列表：账单列表截图 OCR 三端解析

**输入**: `/specs/037-bill-list-ocr/` 下的设计文档  
**前置条件**: [plan.md](./plan.md)、[spec.md](./spec.md)、[research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/](./contracts/)  
**测试**: 规格无强制自动化门禁；验收按 [quickstart.md](./quickstart.md) 手工冒烟（本列表不写单测任务）

**组织方式**: 按用户故事分组；对成员可见上线须三端同期（FR-001），开发可按故事拆开。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 可并行（不同文件、无未完成依赖）
- **[Story]**: 所属用户故事（US1～US5）
- 描述中含确切文件路径

## 路径约定

- 后端：`server/`
- 小程序：`miniapp/miniprogram/`
- H5：`mobile-h5/`
- 电脑：`frontend/`
- 手册：`docs/用户手册.md`

---

## 阶段 1：准备（共享基础设施）

**目的**: 环境变量改名与部署说明对齐，避免实现期偷偷回落旧密钥名

- [x] T001 将 `server/.env.example` 中 `OSS_ACCESS_KEY_ID` / `OSS_ACCESS_KEY_SECRET` 改为 `ALIYUN_ACCESS_KEY_ID` / `ALIYUN_ACCESS_KEY_SECRET`，并注明旧名作废、禁止回落
- [x] T002 [P] 同步 `deploy/linux.md`、`deploy/windows.md`、`deploy/README.md`（及文中若出现的旧 OSS AccessKey 名）为 `ALIYUN_ACCESS_KEY_*` 说明
- [x] T003 [P] 确认本地/联调 `.env` 已改用 `ALIYUN_ACCESS_KEY_*`（不提交密钥）；旧名清空后上传与 OCR 均应表现为未配置

**检查点**: 文档与样例环境只出现新密钥名

---

## 阶段 2：基础能力（阻塞性前置）

**目的**: 统一阿里云配置、OCR 适配、`POST /ai/parse-image` 编排；任意用户故事客户端对接前必须完成

**⚠️ 关键**: 本阶段完成前，不得开始三端入口实现

- [x] T004 新建 `server/config/aliyun.ts`：集中导出 `ALIYUN_ACCESS_KEY_ID` / `ALIYUN_ACCESS_KEY_SECRET`、`OSS_REGION` / `OSS_BUCKET` / `OSS_URL_SECRET` 及 OSS 连接参数；**不得**读取 `OSS_ACCESS_KEY_*`；不得引入 `OCR_ACCESS_KEY_*`
- [x] T005 [P] 改造 `server/modules/transaction/image-service.ts`：删除本地 `getOssConfig`，改读 `server/config/aliyun.ts`；签名串格式保持不变
- [x] T006 [P] 改造 `server/modules/auth/avatar-service.ts`：删除本地 `getOssConfig`，改读 `server/config/aliyun.ts`；签名串格式保持不变
- [x] T007 在 `server/modules/ai/types.ts` 增加 ParseImage 入参/结果类型：`items` 为与 `ParseDraftItem` 同形数组（成功 ≥1，**条数不设上限**、无 `truncated` 字段）
- [x] T008 新建 `server/modules/ai/ocr-aliyun.ts`：阿里云通用文字识别出站 HTTP（Buffer→base64，不经业务 OSS）；AccessKey 只从 `config/aliyun` 读取；带位置块按阅读顺序排成换行文本；单张超时建议 ≤15s；未配置时返回可区分的未配置错误
- [x] T009 在 `server/modules/ai/parse-service.ts` 抽出/复用与 `parse-one` 同源后处理（收支、类型白名单、金额、日期、备注）；新增账单列表专用提示词入口；**跳过 20 条截断**（与 `parse-one` 上限不同）；忽略月汇总/划线价/顶栏控件类非明细行
- [x] T010 新建 `server/modules/ai/parse-image-service.ts`：编排校验与计次顺序严格按 [contracts/ai-parse-image.md](./contracts/ai-parse-image.md)——① `file` 1～9 张、每张 jpeg/png/webp 且 ≤10MB、时区可识别（缺省 `Asia/Shanghai`）② `billId` 成员校验 ③ 未隐藏支出/收入类型非空 ④ OCR 配置 ⑤ AI 文本配置 ⑥ **串行**按序 OCR 并拼接文本（任一张失败或空文本不计次；OCR 后尽早释放各图 Buffer，避免 9×10MB 峰值）⑦ `acquireDailyQuota`（多图仍计 1 次）⑧ 对拼接全文一次 `chatCompletions` + 同源后处理（**不对 items 截断**）⑨ `writeAiAudit` 能力名 `parse-image`（不得含原图、完整 OCR 正文、密钥、提示词）；核对 `koa-body` 多文件总上传上限足以覆盖最多 9 张合法图
- [x] T011 在 `server/modules/ai/router.ts` 注册 `POST /parse-image`（multipart，登录态）；从 `ctx.request.files` 收集同名 `file` 多 part；失败文案覆盖缺文件/超 9 张、格式大小、非成员、无类型、OCR/AI 未配置、OCR 失败、次数用完、文本模型失败；路由**硬超时上沿约 60s**（与 FR-008 一致；SC-002 的 40s 仅为抽检 SLO）；不得写库、不得上传 OSS
- [x] T012 联调冒烟后端：合法单图/多图（≤9）返回 `items`；HEIC/超大/0 张/10 张拒绝且不计次；OCR 未配置时 `parse-one`/`parse-batch` 仍可用；头像与记账附图上传回归通过

**检查点**: 基础就绪——可用 curl/接口工具打通 `parse-image`，上传回归通过

---

## 阶段 3：用户故事 1 - 小程序账单截图生成草稿并逐笔确认（优先级：P1）🎯 MVP

**目标**: 记一笔三态增加「账单截图」；相册多选 1～9 张一次提交；结果复用一句话预填/多条队列；保存不附图

**独立测试**: 含多笔与汇总/划线价干扰的列表截图 → 草稿合理、干扰不入账、确认前无流水、保存无附图

### 用户故事 1 的实现

- [x] T013 [P] [US1] 在 `miniapp/miniprogram/apis/index.ts`（或等价 AI API 模块）新增 `parseImage`：**一次**请求提交全部选中图到 `/ai/parse-image`；因 `wx.uploadFile` 仅单文件，须读临时路径为二进制后**自建 multipart**（同名多 `file` + `billId` + 可选 `timezone`），再用 `wx.request` 提交；禁止按图分次 upload 再打文本模型
- [x] T014 [US1] 扩展 `miniapp/miniprogram/pages/record-add/index.ts` / `index.wxml` / 样式：`entryMode` 增加 `screenshot`；三态互斥（手工 / 一句话 / 账单截图）；账单截图页用 `wx.chooseMedia` 或 `chooseImage` 且 `sourceType: ['album']`、`count` ≤9；禁止拍照与相机权限申请
- [x] T015 [US1] 在 `miniapp/miniprogram/pages/record-add/` 接好解析结果：1 条切回手工并复用一句话预填（不改归属人）；多条点选 + 待记队列（跳过/完成丢弃与一句话一致）；**不得**对返回 `items` 再截断条数，长列表须可逐条确认；保存走现有记一笔且**不**上传截图为附图；失败可切回手工/一句话
- [x] T016 [P] [US1] 同步 `miniapp/miniprogram/packageDetail/pages/record-create/`（`index.ts` / `index.wxml` / 样式）与 record-add 相同的三态、选图与结果衔接行为（含不截断 `items`）

**检查点**: 小程序主路径可独立验收（US1）

---

## 阶段 4：用户故事 2 - 移动端 H5 同期账单截图解析（优先级：P1）

**目标**: H5 记一笔与小程序同类三态、多选、确认与无附图体验

**独立测试**: 同一合法样张在 H5 完成解析→点选→保存；对照小程序字段与无附图

### 用户故事 2 的实现

- [x] T017 [P] [US2] 在 `mobile-h5/src/api/ai.ts` 新增 `parseImage`：`FormData` 追加多张 `file` + 现有鉴权头 → `/ai/parse-image`（含 `billId`、可选 `timezone`）
- [x] T018 [US2] 扩展 `mobile-h5/src/views/record-add/RecordAddView.vue`：三态加「账单截图」；`<input type="file" accept="image/jpeg,image/png,image/webp" multiple>`（或等价），客户端限制最多 9 张；不使用 `capture`/摄像头；解析结果复用一句话单条预填/多条队列；**不得**对 `items` 再截断；保存不附图
- [x] T019 [P] [US2] 同步 `mobile-h5/src/views/record-create/RecordCreateView.vue` 与 RecordAddView 相同的三态、选图与结果衔接（含不截断 `items`）；确认登录、账本切换、再记一笔等既有行为不被破坏

**检查点**: H5 与小程序行为对齐（US2）

---

## 阶段 5：用户故事 3 - 电脑账单截图解析进入批量草稿表（优先级：P2）

**目标**: 支出/收入页并列「账单截图解析」；多选上传；结果进现有批量表；删除二次确认；保存不附图

**独立测试**: 支出或收入页打开入口 → 上传 → 表行字段正确 → 删行二次确认 → 保存无附图

### 用户故事 3 的实现

- [x] T020 [P] [US3] 在 `frontend/src/views/record/api.ts` 新增 `parseImageTransactions`（multipart → `/ai/parse-image`）
- [x] T021 [US3] 扩展 `frontend/src/views/record/hooks/use-parse.ts`：接入 `parseImage`，将全部 `items` 写入与批量解析相同的草稿表结构（**不得**本地截断条数）；当前停留页不限制行收支
- [x] T022 [US3] 扩展 `frontend/src/views/record/Record.vue`：支出页与收入页均提供与「批量解析」并列的「账单截图解析」入口（互不取代）；本地文件多选最多 9 张，`accept` 限定 jpeg/png/webp；结果进批量表且长列表可滚动核对；删除行沿用现有二次确认；保存不附截图；失败仍可用批量文本/手工

**检查点**: 电脑主路径可独立验收（US3）；与 US1/US2 一并齐备后方可对成员开放入口

---

## 阶段 6：用户故事 4 - 计次、降级与小规格机安全（优先级：P2）

**目标**: 未配置/OCR 失败不计次；已打文本模型计 1 次；无本地 OCR 主路径；不误伤一句话与批量

**独立测试**: 三种条件下核对日次数；部署侧确认无常驻本地 OCR/onnx 主路径依赖

### 用户故事 4 的实现

- [x] T023 [US4] 复核 `server/modules/ai/parse-image-service.ts` / `router.ts`：OCR 前失败（未配置、格式、非成员、空类型、OCR 失败）路径写审计且 `upstreamRequested: false`、日次数不变；占次成功后无论结构化成败次数 +1；注释标明与 `parse-one` 占次时机差异
- [x] T024 [P] [US4] 扫描 `server/package.json` 与新增源码：确认未引入 onnx/Paddle/tesseract 等本地 OCR 主路径依赖；OCR 仅出站 HTTP
- [x] T025 [US4] 按 [quickstart.md](./quickstart.md)「计次与降级」表做联调核对：去掉 `ALIYUN_*`、OCR 失败、成功/LLM 失败已占次、非法格式四类；并确认 OCR 未配置时一句话与批量文本仍可用

**检查点**: SC-004 / SC-005 相关行为可核对

---

## 阶段 7：用户故事 5 - 用户手册说明截图用法（优先级：P3）

**目标**: 手册写清三端入口、不存附件、计次边界、OCR 费用量级；本期不改路线图

**独立测试**: 打开手册逐条对照 FR-014；`docs/AI.md` / 路线图 HTML 未改可接受

### 用户故事 5 的实现

- [x] T026 [US5] 更新 `docs/用户手册.md`：三端「账单截图」入口与多选说明、确认后才保存、不存截图附件、计次边界（OCR 前不计、打文本模型计 1 次且与张数无关）、云端文字识别按次费用量级；**不得**修改 `docs/AI.md` 或路线图 HTML（本期）

**检查点**: SC-007 可核对

---

## 阶段 8：打磨与横切

**目的**: 三端同期发布门禁与冒烟收口

- [x] T027 按 [quickstart.md](./quickstart.md) 完整跑配置回归 + 三端主路径 + 计次降级 + 手册；并显式记录 SC 抽检：SC-001（≥5 样张、含干扰项、三端各跑）、SC-002（成功样本 80%＜40s）、SC-003（确认前≥15 次零落库/无附图）、SC-006（同一样张三端字段一致率）
- [x] T028 发布门禁确认：小程序、H5、电脑主路径均通过后，才对成员开放任一端入口（三端同期）；官网与旧 `mobile/` 无入口改动

---

## 依赖与执行顺序

### 阶段依赖

- **准备（阶段 1）**: 无依赖，可立即开始
- **基础能力（阶段 2）**: 依赖准备完成——**阻塞**全部用户故事客户端与计次复核
- **用户故事（阶段 3～7）**: 均依赖基础能力完成
  - US1 / US2 / US3 客户端可在基础完成后并行
  - US4 依赖 T010～T011 的计次编排已落地
  - US5 可与客户端并行，但建议在主路径稳定后写手册
- **打磨（阶段 8）**: 依赖 US1～US5 所需任务完成

### 用户故事依赖

- **US1（P1）**: 基础能力完成后即可——不依赖其他故事；🎯 MVP
- **US2（P1）**: 基础能力完成后即可——可与 US1 并行；契约与体验对齐小程序
- **US3（P2）**: 基础能力完成后即可——可与 US1/US2 并行；**上线不得晚于手机对成员可见**
- **US4（P2）**: 依赖后端编排完成；主要为复核与联调
- **US5（P3）**: 可后置；不阻塞后端/客户端实现，但阻塞正式对成员宣告完成

### 每个用户故事内部

- 先 API 封装，再页面入口与选图，再结果衔接与保存约束
- 本故事完成后再进入下一优先级（若单人串行）；多人则可按下方并行策略

### 并行机会

- T001 完成后：T002 ∥ T003
- T004 完成后：T005 ∥ T006；T007 ∥ T008 可部分并行
- T012 完成后：T013 ∥ T017 ∥ T020；T014～T016（小程序）与 T018～T019（H5）与 T021～T022（电脑）可分人并行
- T023 ∥ T024；T026 可与客户端收尾并行
- 不同成员可并行推进 US1 / US2 / US3

---

## 并行示例：用户故事 1～3

```bash
# 基础能力（T012）通过后，三人可同时：
任务: "[US1] miniapp apis + record-add/record-create 三态与选图"
任务: "[US2] mobile-h5 api/ai.ts + RecordAddView/RecordCreateView"
任务: "[US3] frontend record/api.ts + use-parse.ts + Record.vue"
```

---

## 实施策略

### 先做 MVP（用户故事 1 + 共享 API）

1. 完成阶段 1：准备（密钥改名）
2. 完成阶段 2：基础能力（`aliyun` + OCR + `parse-image`）
3. 完成阶段 3：用户故事 1（小程序）
4. **停下来验收**: 按 US1 独立测试与 quickstart 小程序段
5. 注意：对成员开放前仍须 US2 + US3 齐备

### 增量交付

1. 准备 + 基础能力 → 后端契约可用、上传回归通过
2. US1 小程序 → 独立验收
3. US2 H5 → 独立验收
4. US3 电脑 → 独立验收
5. US4 计次/降级复核 + US5 手册 → 打磨与三端同期发布

### 多人并行策略

1. 团队共同完成阶段 1～2
2. 基础能力完成后：
   - 开发者 A：US1 小程序
   - 开发者 B：US2 H5
   - 开发者 C：US3 电脑
3. 一人兼顾 US4 联调与 US5 手册，最后 T027～T028 发布门禁

---

## 备注

- [P] 任务 = 不同文件、无未完成依赖
- [Story] 标签映射到 spec.md 用户故事，便于追溯
- 每个用户故事应可独立完成与测试；**对成员可见上线必须三端同期**
- 无规格要求的自动化测试任务；验收以 quickstart 手工冒烟为准
- 关键约束：禁止本地 OCR 主路径、禁止截图入 OSS/附图、禁止 `OSS_ACCESS_KEY_*` 回落、草稿条数不截断、多图一次文本模型且计 1 次
- 每完成一个任务或逻辑组即提交
- 可在任一检查点停下独立验收故事
- 避免：含糊任务、同文件冲突、先对成员只开放手机入口

## Phase 9: Convergence

对照当前代码与 spec/plan 收口缺口（append-only；不改动既有任务编号）。

- [x] T029 将 `server/app.ts` 中 `koa-body`/`formidable` 的上传上限调整为可覆盖 **9×10MB** 合法截图：formidable@2 的 `maxFileSize` 为请求内累计文件字节，当前 `10485760` 会在多图合计超 10MB 时误拒；改为至少 `9 * 10485760`（或等价 `maxTotalFileSize` 若升级后可用），并保持单张业务校验 ≤10MB（`parse-image-service` / 附图既有规则）。按 FR-002、plan: 多图上传、T010 核对项（contradicts）
- [x] T030 ~~为 `POST /ai/parse-image` 落实约 60s 路由硬超时~~ **不做**：确认保持现有实现——OCR/LLM 共用 `DEFAULT_TIMEOUT_MS`（5min），不另加 60s 路由硬超时（partial → accepted）
