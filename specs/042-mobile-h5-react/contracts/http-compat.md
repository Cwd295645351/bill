# 契约：既有 HTTP 兼容

**功能分支**: `042-mobile-h5-react`  
**日期**: 2026-12-21

本切片不新增、不修改后端接口。手机网页继续调用现网 `/api/v1`，请求与响应形状必须与现行 `mobile-h5/src/api/` 一致。

## 通用约定

- 前缀：`/api/v1`
- 成功：`retCode === 0`，可读说明在 `message`，业务数据在 `data`
- 鉴权：`Authorization: bearer <accessToken>`
- 业务 `retCode === 401` 或 HTTP 401：先单飞刷新 `PUT /common/refreshToken`，成功则重放原请求；失败则清会话并回登录
- 默认超时 30 秒；截图解析 5 分钟
- `silent` 请求失败时由页面自行展示 `message`；非 silent 的网络错误提示「网络异常」或服务端 `message`
- JSON 与 `FormData` 均沿用现网字段名；上传时不手动覆盖 multipart 边界

## 账号

| 方法 | 路径 | 用途 |
|------|------|------|
| GET | `/common/captcha` | 拉取拼图滑块 |
| GET | `/common/login_config` | 取登录公钥 |
| POST | `/common/login` | 登录 |
| POST | `/common/register` | 注册 |
| PUT | `/common/refreshToken` | 刷新令牌（独立调用，不走 401 重入） |
| POST | `/common/logout` | 退出 |
| PUT | `/common/profile` | 改昵称 |
| PUT | `/common/password` | 改密 |
| POST | `/common/avatar` | 上传头像 |

## 账本与记账

| 方法 | 路径 | 用途 |
|------|------|------|
| GET | `/bill/list` | 账本列表 |
| GET | `/bill` | 账本详情 |
| POST | `/bill` | 新建 |
| PUT | `/bill` | 改名 |
| DELETE | `/bill` | 删除 |
| POST | `/bill/invite` | 生成邀请码 |
| POST | `/bill/join` | 加入 |
| POST | `/bill/quit` | 退出或移除成员 |
| POST | `/transaction/list` | 流水列表/搜索 |
| POST | `/transaction/` | 新增流水 |
| PUT | `/transaction/` | 编辑流水 |
| DELETE | `/transaction/` | 删除流水 |
| GET | `/transaction/currentMonthCost` | 当月支出 |
| POST | `/transaction/image` | 上传记账照片 |

## 预算、计划、概览、解析、资产

| 方法 | 路径 | 用途 |
|------|------|------|
| GET | `/budget/list` | 当年预算 |
| POST/PUT/DELETE | `/budget` | 预算增改删 |
| GET | `/plan/list` | 计划列表 |
| POST/PUT/DELETE | `/plan` | 计划增改删 |
| GET | `/overview/balance` | 区间汇总 |
| GET | `/overview/...` | 手机概览既有只读接口，字段不改 |
| POST | `/ai/parse-one` | 一句话解析 |
| POST | `/ai/parse-image` | 截图解析 |
| 既有 asset 路径 | 与现行 `mobile-h5/src/api/asset.ts` 相同 | 总览、四笔钱、月历、趋势、养老、登记、盘点、成员、汇率、对账 |

资产具体路径以实现时对照 `mobile-h5/src/api/asset.ts` 为准，禁止改 URL、方法或字段含义。

## 禁止

- 改响应形状、删字段、改 `retCode` 语义
- 为 React 端另开一套 API
- 把刷新 token 做成会再次触发 401 处理的循环调用
