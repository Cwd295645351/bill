# 契约：PC 概览归属构成堆叠柱

**基础路径**: `/api/v1`  
**响应形状**: `{ retCode, message, data }`；成功 `retCode === 0`，失败非 0，失败时 `data` 为 `null`。  
**鉴权**: 须已登录，且是该账本成员。非成员 `message` 为「不是该账本成员」。  
**改动端**: 后端在现有概览只读接口上做兼容增量。电脑端概览消费新字段与新查询参数。手机概览、小程序继续按原参数调用，不得因缺新参数而失败。

金额单位为元，已按现有 `fixMoney` 舍入。支出只计未删除、区间内、且 `countsAsExpense` 为真的流水（含基金，排除已报销）。

## `GET /overview/balance`（增量）

路径、必填查询串（`billId`、`beginDate`、`endDate` 毫秒时间戳）和既有成功字段保持不变：`totalCost`、`totalIncomes`、`investCost`、`consumptionCost`、`belongUserCosts`、`costTypeRank`。

`costTypeRank` 仍按 **归属人显示名** 分组，含义与改前相同。

### 新增 `data.costTypeByBelong`

按存储的 `belong_user_id` 分组（空串或 null 为公共「全部」），避免同名昵称把不同组合并在一起。

```json
{
  "costTypeByBelong": [
    {
      "belongUserIds": [],
      "belongUserName": "全部",
      "slices": [
        { "costTypeId": "1001", "name": "餐饮买菜", "money": 320.5 }
      ]
    },
    {
      "belongUserIds": ["u1"],
      "belongUserName": "甲",
      "slices": [
        { "costTypeId": "1001", "name": "餐饮买菜", "money": 80 }
      ]
    },
    {
      "belongUserIds": ["u1", "u2"],
      "belongUserName": "甲、乙",
      "slices": [
        { "costTypeId": "1015", "name": "基金", "money": 1000 }
      ]
    }
  ]
}
```

规则：

- `belongUserIds` 公共为 `[]`；多人名单顺序与库内逗号串拆分结果一致（保存时已按 `bill_users.id` 升序）。
- 没有发生额的归属组合不出现。某组合下金额为 0 的类型不出现在该组 `slices`。
- 数组顺序：公共「全部」→ 单人（当前成员 `bill_users.id` 升序；已离开成员排在当前成员之后）→ 多人组合（人数少的在前，同人数按成员序）。
- 区间内没有任何未报销支出时，`costTypeByBelong` 为空数组。

## `GET /overview/records`（增量）

既有必填查询串不变：`billId`、`beginDate`、`endDate`（`YYYY-MM-DD`）、`costTypeId`。既有可选 `memberId` 语义不变：不传表示该分类全部；传入则「触及该成员」（本人、公共「全部」、名单含该成员的多人）。

### 新增查询串

| 参数 | 必填 | 说明 |
|------|------|------|
| belongExact | 否 | 仅当值为 `true` 时启用精确归属。其它值或不传视为关闭 |
| belongUserIds | 否 | 单个字符串，逗号拼接成员用户 id。仅在 `belongExact=true` 时生效 |

规则：

- **不传 `belongExact=true`**：忽略 `belongUserIds`，行为与现在完全相同。
- **`belongExact=true`**：忽略 `memberId`。
  - `belongUserIds` 缺省或空字符串：只命中公共归属（`belong_user_id` 为空）。
  - 非空：拆成 id 列表后，与流水 `splitBelongIds` **集合相等**（不是包含、不是触及）。顺序不影响匹配。
- id 列表含空段或重复：`message` 为「归属人列表无效」。
- 任一 id 不是该账本**当前**成员：`message` 为「归属人不是该账本成员」。
- 成功体形状不变：`{ total, records: [{ id, date, payerName, belongName, money, remark }] }`。金额仍是记账原金额。

电脑端堆叠柱点击传 `belongExact=true` 与该层的 `belongUserIds`（公共层不传或传空）。饼图点击不得带 `belongExact`。

## 电脑端图表提示（非接口字段）

- **各支出类型的归属构成**：悬停某一支出类型时，列出该类型下全部归属层的金额、占该类型的百分比和合计。不提供底部横向缩放条。
- **近五年收支趋势**：悬停某一支出类型时，列出各年金额，不显示占比或合计。分组柱与下方表格口径不变。
