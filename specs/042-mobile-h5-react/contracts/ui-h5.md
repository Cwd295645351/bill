# 契约：手机网页界面与本机状态

**功能分支**: `042-mobile-h5-react`  
**日期**: 2026-12-21

对照 [spec.md](../spec.md)、用户手册第 12 章、现行 `mobile-h5` 路由。生产入口 `/mobile/`。开发期临时工程可在本机 4100 端口对照，但不是长期入口。

## 路由

basename 为 `/mobile/`。路径与现网一致：

| 路径 | 登录 | 页面 |
|------|------|------|
| `/login` | 公开 | 登录/注册 |
| `/join` | 须登录 | 邀请码加入 |
| `/bills` | 须登录 | 账本列表 |
| `/record-add` | 须登录 | 底部记一笔 |
| `/mine` | 须登录 | 我的 |
| `/bill/:id` | 须登录 | 账本明细 |
| `/bill/:id/budget` | 须登录 | 当年预算 |
| `/bill/:id/plan` | 须登录 | 计划 |
| `/bill/:id/overview` | 须登录 | 收支概览 |
| `/bill/:id/asset` | 须登录 | 资产总览 |
| `/bill/:id/asset/four` | 须登录 | 四笔钱 |
| `/bill/:id/asset/month` | 须登录 | 月历 |
| `/bill/:id/asset/trend` | 须登录 | 趋势 |
| `/bill/:id/asset/retire` | 须登录 | 养老 |
| `/bill/:id/asset/form` | 须登录 | 登记/编辑资产 |
| `/bill/:id/asset/records` | 须登录 | 盘点 |
| `/bill/:id/asset/members` | 须登录 | 资产成员 |
| `/record/create` | 须登录 | 账本内记一笔 |
| `/record/edit` | 须登录 | 编辑流水 |
| `/record/search` | 须登录 | 搜索 |
| 其他 | — | 回到 `/bills` |

## 守卫

- 未登录访问非公开页 → `/login?redirect=<原路径>`
- 已登录访问 `/login` → 合法 `redirect`（须以 `/` 开头且不以 `//` 开头）或 `/bills`
- 离开路径中含 `/asset` 的页面 → 重置资产查看态

## 主界面合同

- 底部三入口：账本 / 记一笔 / 我的
- 账本内五入口：记账 / 概览 / 预算 / 计划 / 资产
- 登录/注册表单默认不展示滑块，提交后弹窗
- 文案、校验失败说明、服务端 `message` 与现网一致
- 品牌绿、纸色背景、收入绿、支出红保持可识别
- 左滑可改为同等显式操作，改名/删除/退出/删流水的结果与确认文案不变

## 本机键

必须继续读写 [data-model.md](../data-model.md) 所列键名。切流后同一浏览器中：

- 未过期 `userInfo` + `expiresAt` 可续上登录
- `lastBillId` 可续上记一笔默认账本
- `contentSuggestions` 可续上自加建议
- `lastRecordPref` 可续上分类与归属默认值

## 明确不提供

微信绑定、微信分享卡片、类型配置、概览规则编辑、近五年、归属构成、资产组成、已隐藏名单与恢复、导出、AI 批量解析、报销进度与支付方式选择。
