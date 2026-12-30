# 契约：助手 UI 增量（电脑 + 手机浏览器）

**功能分支**: `048-assistant-ask-upgrade`  
**日期**: 2026-12-29

基线：`specs/038-pc-readonly-assistant/contracts/ui-pc-assistant.md`、`specs/047-mobile-h5-assistant/contracts/ui-mobile-h5-assistant.md`。入口位置、多会话并发、停止、历史分组、偏好字段不变。

## 额度

助手面板（电脑浮层顶栏或欢迎区附近；H5 顶栏或欢迎区）展示「今日还剩 n / m 次」。加载中可省略数字；失败不阻断提问。peek 失败时不显示错误堆栈。

## 电脑欢迎区示例

空白对话至少四条，点击即发送，`submitted` / `streaming` 时禁用：

1. 这个月花了多少
2. 本月餐饮支出明细
3. 今年预算还剩多少
4. 这个月谁该转给谁 **或** 近几个月开销对比

H5 已有同类示例，补「谁该转给谁」与电脑对齐（可替换第四条）。

## 回答附加区

助手气泡正文下方：结构图（有规格时）。**不提供**核对入口。图不是 Markdown 的一部分。刷新会话后图仍在。

无查询串进入各业务页：行为与本切片之前一致。

## 会话保留

- 电脑：FAB 与当前 `sessionId`、Chat 实例在 Layout 内导航时保持。
- 手机：离开 `/bill/:id/assistant` 后，`use-assistant-chat` 模块级 registry **不得**因卸载而丢掉本轮消息与 citations。再进入助手页恢复同一 `sessionId`。

## 结构图外观

分类 / 四笔钱为饼图，近几月 / 成员净额为柱状对比。配色与概览、预算页饼图同一套（青绿、琥珀、砖红等），背景透明，**不得**使用 Mermaid `neutral` 灰度主题。

## 结构图失败

图容器显示「图暂不可用」；正文、数字仍在。不得整轮报错。
