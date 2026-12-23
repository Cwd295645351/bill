# 契约：既有 HTTP 兼容

**功能分支**: `043-pc-frontend-react`  
**日期**: 2026-12-22

本切片不新增、不修改后端接口。电脑网页继续调用现网 `/api/v1`，请求与响应形状必须与现行 `frontend/src/**/api.ts` 一致。

## 通用约定

- 前缀：`/api/v1`
- 成功：`retCode === 0`，可读说明在 `message`，业务数据在 `data`
- 鉴权：`Authorization: bearer <accessToken>`
- 登录配置、滑块、登录、注册：不注入 token、不走过期预刷新
- `expiresAt` 已过：先单飞 `PUT /common/refreshToken`，成功则重放
- 业务 `retCode === 401` 或 HTTP 401：同一把刷新锁；失败则清会话并回登录（带安全 `redirect`）
- 默认超时 30 秒；截图解析 5 分钟
- 非 silent 网络错误提示「网络异常，请检查您的网络情况」或服务端 `message`；HTTP 401 现网文案「用户认证失败，请重新登陆」须保留含义
- JSON 与 `FormData` 均沿用现网字段名；上传时不手动覆盖 multipart 边界
- 导出类接口响应为文件流（`blob`），不得当 JSON 解析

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

## 账本、类型与记账

| 方法 | 路径 | 用途 |
|------|------|------|
| GET | `/bill/list` | 账本列表 |
| GET | `/bill` 或 `/bill/` | 账本详情 |
| POST | `/bill` | 新建 |
| PUT | `/bill` | 改名 |
| DELETE | `/bill` | 删除 |
| POST | `/bill/invite` | 生成分享码 |
| POST | `/bill/join` | 加入 |
| POST | `/bill/quit` | 退出或移除成员 |
| 既有 billtype 路径 | 对照 `frontend/src/views/billtype/api.ts` | 支出/收入类型增改删显隐、概览规则及历年数量 |
| POST | `/transaction/list` | 流水列表/查询 |
| POST | `/transaction/` | 新增 |
| PUT | `/transaction/` | 编辑 |
| DELETE | `/transaction/` | 删除 |
| POST | `/transaction/batch` | 批量保存解析结果 |
| POST | `/transaction/image` | 上传记账照片 |
| POST | `/transaction/export` | 按当前条件导出表格 |
| POST | `/ai/parse-batch` | 批量文本解析 |
| POST | `/ai/parse-image` | 截图解析 |

类型与规则的具体 URL、方法以实现时对照 `frontend/src/views/billtype/api.ts` 为准，禁止改字段含义。

## 概览、年度回顾、预算、计划、资产

| 方法 | 路径 | 用途 |
|------|------|------|
| GET | `/overview/balance` | 区间汇总（含 `costTypeByBelong`） |
| GET | `/overview/fiveYearCost` | 近五年趋势 |
| POST | `/overview/settlement` | 分账结算 |
| GET | `/overview/records` | 点开分类或归属层的原始记账 |
| GET | `/overview/annual-report` | 年度回顾 |
| POST | `/ai/annual-narrative` | 生成年度文字 |
| GET | `/budget/list` | 当年预算 |
| POST/PUT/DELETE | `/budget` | 预算增改删 |
| GET | `/plan/list` | 计划列表 |
| POST/PUT/DELETE | `/plan` | 计划增改删 |
| 既有 asset 路径 | 对照 `frontend/src/views/asset/api.ts` | 总览、桑基组成、四笔钱、月历、趋势、养老、登记、盘点、成员、汇率、对账 |

资产路径以实现时对照现网 `asset/api.ts` 为准，必须包含 `GET /asset/sankey`（资产组成）。禁止改 URL、方法或字段含义。

## 账本助手

| 方法 | 路径 | 用途 |
|------|------|------|
| POST | `/ai/chat` | UI Message Stream 问数（Nginx 已关闭缓冲） |
| POST/GET/DELETE | `/ai/chat/sessions` | 会话增查删 |
| POST | `/ai/chat/abort` | 停止生成 |
| GET/PUT/DELETE | `/ai/chat/preferences` | 按账本隔离的偏好 |

会话与偏好的精确路径对照 `frontend/src/components/assistant/api.ts`。流式传输语义与现网一致：失败不得留下半截成功气泡；停止后文案含「已停止生成」。

## 运营后台

| 方法 | 路径 | 用途 |
|------|------|------|
| GET | `/admin/overview` | 总览 |
| GET | `/admin/users`、`/admin/users/:id` | 用户列表/详情 |
| GET | `/admin/bills`、`/admin/bills/:id` | 账本列表/详情 |
| GET | `/admin/ai-audits` | AI 审计 |
| GET | `/admin/ai-audits/export` | 导出 CSV（blob，最多行数与截断头与现网一致） |
| GET | `/admin/security-events` | 安全事件 |
| GET | `/admin/action-logs` | 管理操作 |
| 既有 catalog-defaults 路径 | 对照 `frontend/src/views/admin/api.ts` | 默认类型增改软删 |

非管理员调用必须被拒绝，可读说明与现网「非管理员没有权限」含义一致。

## 禁止

- 改响应形状、删字段、改 `retCode` 语义
- 为 React 端另开一套 API
- 把刷新 token 做成会再次触发 401 处理的循环调用
- 把助手流式改成非流式整段返回
