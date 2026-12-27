# 客户端错误文案硬编码依赖清单（T005）

本文件记录 2026-12-27 扫描 `frontend/src`、`mobile-h5/src`、`miniapp/miniprogram` 的核对结果，作为 FR-012 统一入口校验文案时的保留依据。

## 扫描结论

- **PC 端（`frontend/src`）**：直接展示服务端返回的 `message`，不存在按中文错误提示做逻辑分支的代码。
- **移动端 H5（`mobile-h5/src`）**：仅加入账本页按关键词重映射提示。
- **微信小程序（`miniapp/miniprogram`）**：加入账本页、我的页与微信绑定页按关键词做提示映射或本地状态清理。

## 精确匹配点

| 端 | 文件路径 | 行号 | 匹配关键词 | 客户端行为 | 须保留的服务端文案 |
|----|----------|------|------------|------------|--------------------|
| H5 | `mobile-h5/src/views/join/JoinView.tsx` | L10–L12 | `失效`、`密钥`、`不正确`、`无效`、`不存在` | `mapJoinError` 将含「失效」的提示改为「邀请码已失效，请让对方重新分享」；含「密钥 / 不正确 / 无效 / 不存在」的提示改为「邀请码不正确」 | 入口校验：「邀请码不能为空」（`POST /api/v1/bill/join`，不得改为含上述关键词的新文案）；业务层：「邀请码已失效」「密钥不正确」 |
| 小程序 | `miniapp/miniprogram/pages/join/index.ts` | L80 | `失效` | `ret.message.indexOf('失效') >= 0` 时改写为「邀请已失效，请让创建者重新分享」 | 同上 |
| 小程序 | `miniapp/miniprogram/pages/mine/index.ts` | L271 | `失效` | `ret.message.indexOf('失效') >= 0` 时改写为「邀请已失效，请让创建者重新分享」 | 同上 |
| 小程序 | `miniapp/miniprogram/pages/bind/index.ts` | L194、L263 | `凭证` | `message.indexOf('凭证') >= 0` 时调用 `clearBindTicket()` 清除本地绑定凭证 | 入口校验：「绑定凭证不能为空」（`POST /api/v1/common/wxBind`、`POST /api/v1/common/wxRegister`）；业务层：「绑定凭证无效或已过期，请重新进入小程序」 |
| 小程序 | `miniapp/miniprogram/pages/bind/index.ts` | L246–L247 | `账号已创建` | `data.accountCreated || message.indexOf('账号已创建') >= 0` 时切回绑定态并预填用户名 | 业务层：「账号已创建但绑定失败，请使用该账号完成绑定」（不在本切片改动范围） |

## 验收要求

1. 入口校验统一文案改造不得改动上述「须保留的服务端文案」原文。
2. 业务层（`service.ts`）错误提示不在本切片统一范围内，保持原样。
