# 契约：旧智能能力迁至 AI SDK（对内迁移 / 对外兼容）

**功能分支**: `038-pc-readonly-assistant` | **日期**: 2026-12-12

## 目的

将 `parse-batch` / `parse-one` / `parse-image`（文本阶段）/ `annual-narrative` 的上游调用从裸 `fetch` `chatCompletions` 改为同一 `sdk-provider` 上的 `generateText`。**对外 HTTP 路径、请求字段、成功 `data` 形状、错误文案口吻、日额度计次时机保持兼容。**

对内不保留任何兼容层：不设 chatCompletions 形状包装、不做 usage 字段形状翻译，全部直接用 AI SDK 原生参数与返回值。

## 不变（对外）

| 能力 | 路径 | 计次口径（保持） |
|------|------|------------------|
| 批量解析 | `POST /api/v1/ai/parse-batch` | 既有：占次后再打上游 |
| 一句话 | `POST /api/v1/ai/parse-one` | 既有 |
| 截图解析 | `POST /api/v1/ai/parse-image` | 既有：OCR 前不计次；文本模型前占 1 次 |
| 年度文字 | 既有 annual-narrative 路径 | 既有 |

成员可见：未配置、过频、超时、上游失败等提示类别与迁移前一致。

## 可变（对内）

- `server/utils/ai/client.ts`：已删除，不留 chatCompletions 兼容层。
- 统一底座 `server/utils/ai/sdk-provider.ts`：新增 `generateTextOnce`，直接用 AI SDK 原生 `instructions` / `prompt` 与原生 `text` / `usage`，统一超时与错误归类。
- `parse-service` / `narrative-service`：直接调 `generateTextOnce`；温度、提示词、JSON 抽取/后处理留在业务模块。
- `AiClientError` / `DEFAULT_TIMEOUT_MS` 归位到 `server/utils/ai/errors.ts`；审计 usage 读取改为 AI SDK 原生字段（`inputTokens` / `outputTokens` / `totalTokens`）。
- 错误：继续映射到既有 `AiErrorCategory` + `messageFor`。

## 回归清单（交付门禁）

每项至少 1 条成功路径 + 1 条未配置或失败路径：

1. parse-batch  
2. parse-one  
3. parse-image（若环境已配 OCR）  
4. annual-narrative  

核对：日额度增减与迁移前基线一致；响应 `data` 字段无破坏性变化。
