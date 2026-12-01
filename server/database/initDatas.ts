import type { CostTypeRecord, IncomeTypeRecord, PayMethodRecord } from '../types/entities'
/*
 * 初始化数据。
 * 默认分类名单仍由这里提供，每条只含编号和名称。
 */

// 默认支出类型
export const costTypes: Pick<CostTypeRecord, 'id' | 'name'>[] = [
  { id: '1001', name: '餐饮买菜' },
  { id: '1002', name: '交通' },
  { id: '1003', name: '衣服鞋帽' },
  { id: '1004', name: '日用品' },
  { id: '1005', name: '通讯网费' },
  { id: '1006', name: '休闲娱乐' },
  { id: '1007', name: '医疗' },
  { id: '1008', name: '家居' },
  { id: '1009', name: '零食饮料' },
  { id: '1010', name: '学习' },
  { id: '1011', name: '护肤彩妆' },
  { id: '1012', name: '住房' },
  { id: '1013', name: '数码' },
  { id: '1014', name: '孝顺' },
  { id: '1015', name: '基金' },
  { id: '1016', name: '爱的基金' },
  { id: '1017', name: '人情往来' },
  { id: '1018', name: '出游' },
  { id: '1019', name: '其它支出' }
]

// 默认收入类型表
export const incomesTypes: Pick<IncomeTypeRecord, 'id' | 'name'>[] = [
  { id: '2001', name: '工资' },
  { id: '2002', name: '生活费' },
  { id: '2003', name: '兼职外快' },
  { id: '2004', name: '投资收入' },
  { id: '2005', name: '奖金' },
  { id: '2006', name: '福利' },
  { id: '2007', name: '其它收入' }
]

// 默认支付方式
export const payMethods: Pick<PayMethodRecord, 'id' | 'name'>[] = [
  { id: '3001', name: '支付宝' },
  { id: '3002', name: '微信' },
  { id: '3003', name: '现金' },
  { id: '3004', name: '储蓄卡' },
  { id: '3005', name: '信用卡' }
]
