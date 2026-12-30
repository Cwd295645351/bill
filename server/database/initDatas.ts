import type { CostTypeRecord, IncomeTypeRecord, PayMethodRecord } from '../types/entities'
/*
 * 初始化数据。
 * 默认分类名单由这里提供，包含编号、中文名与英文默认名。
 */

// 默认支出类型
export const costTypes: Pick<CostTypeRecord, 'id' | 'name' | 'nameEn'>[] = [
  { id: '1001', name: '餐饮买菜', nameEn: 'Dining & Groceries' },
  { id: '1002', name: '交通', nameEn: 'Transport' },
  { id: '1003', name: '衣服鞋帽', nameEn: 'Clothing' },
  { id: '1004', name: '日用品', nameEn: 'Daily Necessities' },
  { id: '1005', name: '通讯网费', nameEn: 'Phone & Internet' },
  { id: '1006', name: '休闲娱乐', nameEn: 'Entertainment' },
  { id: '1007', name: '医疗', nameEn: 'Medical' },
  { id: '1008', name: '家居', nameEn: 'Home' },
  { id: '1009', name: '零食饮料', nameEn: 'Snacks & Drinks' },
  { id: '1010', name: '学习', nameEn: 'Education' },
  { id: '1011', name: '护肤彩妆', nameEn: 'Beauty' },
  { id: '1012', name: '住房', nameEn: 'Housing' },
  { id: '1013', name: '数码', nameEn: 'Electronics' },
  { id: '1014', name: '孝顺', nameEn: 'Family Support' },
  { id: '1015', name: '基金', nameEn: 'Funds' },
  { id: '1016', name: '爱的基金', nameEn: 'Love Fund' },
  { id: '1017', name: '人情往来', nameEn: 'Gifts & Social' },
  { id: '1018', name: '出游', nameEn: 'Travel' },
  { id: '1019', name: '其它支出', nameEn: 'Other Expenses' }
]

// 默认收入类型表
export const incomesTypes: Pick<IncomeTypeRecord, 'id' | 'name' | 'nameEn'>[] = [
  { id: '2001', name: '工资', nameEn: 'Salary' },
  { id: '2002', name: '生活费', nameEn: 'Allowance' },
  { id: '2003', name: '兼职外快', nameEn: 'Side Income' },
  { id: '2004', name: '投资收入', nameEn: 'Investment Income' },
  { id: '2005', name: '奖金', nameEn: 'Bonus' },
  { id: '2006', name: '福利', nameEn: 'Benefits' },
  { id: '2007', name: '其它收入', nameEn: 'Other Income' }
]

// 默认支付方式
export const payMethods: Pick<PayMethodRecord, 'id' | 'name' | 'nameEn'>[] = [
  { id: '3001', name: '支付宝', nameEn: 'Alipay' },
  { id: '3002', name: '微信', nameEn: 'WeChat Pay' },
  { id: '3003', name: '现金', nameEn: 'Cash' },
  { id: '3004', name: '储蓄卡', nameEn: 'Debit Card' },
  { id: '3005', name: '信用卡', nameEn: 'Credit Card' }
]
