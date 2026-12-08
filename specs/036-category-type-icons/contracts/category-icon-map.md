# 契约：分类名称与图标 class

本切片无 HTTP 变更。本文件约定客户端映射表，三端必须一致。

## 输入输出

- 输入：类型名称字符串（可含首尾空白，匹配前须去空白）。
- 输出：`iconClass`（如 `icon-canyinmaicai`）或空；表单另需 `short` 为首字。

## 默认种子与 class（须全覆盖）

### 支出

| 名称 | class |
|------|--------|
| 餐饮买菜 | icon-canyinmaicai |
| 交通 | icon-jiaotong |
| 衣服鞋帽 | icon-yifuxiemao |
| 日用品 | icon-riyongpin |
| 通讯网费 | icon-tongxunwangfei |
| 休闲娱乐 | icon-xiuxianyule |
| 医疗 | icon-yiliao |
| 家居 | icon-jiaju |
| 零食饮料 | icon-linshiyinliao |
| 学习 | icon-xuexi |
| 护肤彩妆 | icon-hufucaizhuang |
| 住房 | icon-zhufang |
| 数码 | icon-shuma |
| 孝顺 | icon-xiaoshun |
| 基金 | icon-jijin |
| 爱的基金 | icon-aidejijin |
| 人情往来 | icon-renqingwanglai |
| 出游 | icon-chuyou |
| 其它支出 | icon-qitazhichu |

### 收入

| 名称 | class |
|------|--------|
| 工资 | icon-gongzi |
| 生活费 | icon-shenghuofei |
| 兼职外快 | icon-jianzhiwaikuai |
| 投资收入 | icon-touzishouru |
| 奖金 | icon-jiangjin |
| 福利 | icon-fuli |
| 其它收入 | icon-qitashouru |

## 扩展名称（种子外可选）

下列名称不在默认种子名单中，若账本出现同名类型须能匹配：

| 名称 | class |
|------|--------|
| 社保 | icon-shebao |

不得再为「其他支出 / 其他收入 / 兼职」等提供别名；须与上表种子名精确匹配（如「其它支出」「兼职外快」）。

## 失败行为

- 表单：无 class 时显示 `short`，仍可选中。
- 列表：无 class 时不渲染图标节点，只保留文字。
