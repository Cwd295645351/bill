# 契约：问数引用（结构图）

**功能分支**: `048-assistant-ask-upgrade`  
**日期**: 2026-12-29

基线流式协议见 `specs/038-pc-readonly-assistant/contracts/ai-chat.md`。本文件只约定**可选**引用载荷。旧客户端忽略未知 data part / 空 `citations` 仍能显示正文。

## 流式下发

成功问数的 UI Message Stream 在助手消息上携带：

- **metadata 或 data part**（实现任选一种，两端 hook 须同一约定）：`{ type: 'bill-citations', citations: CitationsPayload }`
- 正文 text part 仅为说明 Markdown，**不得**含 \`\`\`mermaid、原始 tool JSON、可点击外链。

规则快拒、跑题短答、技术失败：**不带** citations。

## 落库

`appendTurn` 将同一 `CitationsPayload` 写入助手行 `citationsJson`。`GET .../sessions/:id/messages`（或现网等价历史接口）每条助手消息带可选 `citations`。前端历史回放优先用该字段，而不是再解析正文。

形状见 [data-model.md](../data-model.md)。`version` 必须为 `1`；未知 version 时前端忽略图，只渲染正文。

## 前端渲染

1. 有 `chart` 且 `items.length ≥ 2`：把 items 转成固定模板的 Mermaid（structure → pie；comparison → x 轴分类柱），用账本饼图同源色板（`theme: base` + `pie1`～`pie12` / `plotColorPalette`），**不得** `theme: neutral`。失败则图位「图暂不可用」。
2. `sources` **始终为空**；历史消息里若仍带核对入口，前端不渲染、不跳转。

## 安全

- 服务端生成 Mermaid 前须校验名称不含围栏标记；金额为有限数字。
- 自定义 markdown 继续：图片不输出、链接只出文字、HTML escape。
- `chart` **只**来自本轮成功工具观察；成员提问或助手正文里的 mermaid 围栏、绘制指令一律忽略，不得当作图规格。
