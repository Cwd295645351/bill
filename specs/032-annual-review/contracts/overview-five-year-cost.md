# 契约：总消费与近五年趋势

**基础路径**: `/api/v1`  
**响应形状**: `{ retCode, message, data }`。成功时 `retCode === 0`。失败时 `data` 为 `null`。  
**鉴权**: 与现在相同。非成员 `message` 为「不是该账本成员」。

## `GET /overview/balance`

路径、必填参数和原有成功字段不变。追加：

| 字段 | 说明 |
|------|------|
| consumptionCost | `fixMoney(totalCost - investCost)`。总投资仍只含类型编号 `1015` |

旧客户端可以忽略该字段。电脑概览左侧必须展示它，不得再用总支出减总投资。

手机概览成功体里的 `consumptionCost` 改为使用这个同一结果。H5 与小程序的请求路径和页面不改，金额与改动前一致。

## `GET /overview/fiveYearCost`

替换 `GET /overview/threeYearCost`。查询参数仍只有 `billId`。成功体仍是现在的 `type`、`members`、`datas`。每年的 `consumption`、`total`、`investCost`、`totalIncome`、成员列和分类列的含义不变，计算不变。

`GET /overview/threeYearCost` 不再提供。不返回原来的成功体，也不做跳转。

电脑概览的近五年表改请求新路径。H5 与小程序本来就不请求这条接口，本次也不开始请求。

历史规格里写过的旧路径保持原文，不在本切片修改那些档案。
