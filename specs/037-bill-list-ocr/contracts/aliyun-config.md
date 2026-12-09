# 契约：阿里云共享配置

**日期**: 2026-12-08  
**范围**: 环境变量命名与 `server/config/aliyun.ts` 对外读取约定（非 HTTP）

## 环境变量

| 变量 | 必填（相关能力启用时） | 说明 |
|------|------------------------|------|
| `ALIYUN_ACCESS_KEY_ID` | 是 | 对象存储上传与 OCR 共用 |
| `ALIYUN_ACCESS_KEY_SECRET` | 是 | 同上 |
| `OSS_REGION` | 上传需要 | 桶地域 |
| `OSS_BUCKET` | 上传需要 | 桶名 |
| `OSS_URL_SECRET` | 上传签名需要 | 既有 URL 签名用 |

## 废除变量（不得再读）

| 变量 | 说明 |
|------|------|
| `OSS_ACCESS_KEY_ID` | 作废；漏改即视为 AccessKey 未配置 |
| `OSS_ACCESS_KEY_SECRET` | 作废；**禁止**回落读取 |

不得引入 `OCR_ACCESS_KEY_ID` / `OCR_ACCESS_KEY_SECRET`。

## 模块约定

- 新建 `server/config/aliyun.ts`：集中读取并导出上述配置（及 OSS 客户端所需连接参数）。
- `server/modules/transaction/image-service.ts`、`server/modules/auth/avatar-service.ts`：删除本地重复的 `getOssConfig`（或等价），改为引用 `config/aliyun`。
- OCR 适配：只从 `config/aliyun` 取 AccessKey，不得自行 `process.env.ALIYUN_*` / `OSS_ACCESS_KEY_*`。
- 头像与记账图的**签名串格式**仍留在各自 service。

## 行为

- 缺少 `ALIYUN_ACCESS_KEY_*`：OCR 表现为未配置；依赖该密钥的上传同样表现为未配置。
- 仅缺桶变量但密钥存在：上传失败；OCR 仍可调用（OCR 不依赖桶）。
- `.env.example` 与部署文档中的密钥名必须同步改名。

## 回归

改名后必须回归：头像上传、记账附图上传、本切片 `parse-image`。
