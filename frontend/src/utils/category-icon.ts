/** 分类名称 → iconfont class。始终按原始中文名称匹配图标，英文展示时仅替换首字兜底。 */

export interface CategoryIconResult {
  iconClass: string
  short: string
}

const NAME_TO_ICON: Record<string, string> = {
  餐饮买菜: 'icon-canyinmaicai',
  交通: 'icon-jiaotong',
  衣服鞋帽: 'icon-yifuxiemao',
  日用品: 'icon-riyongpin',
  通讯网费: 'icon-tongxunwangfei',
  休闲娱乐: 'icon-xiuxianyule',
  医疗: 'icon-yiliao',
  家居: 'icon-jiaju',
  零食饮料: 'icon-linshiyinliao',
  学习: 'icon-xuexi',
  护肤彩妆: 'icon-hufucaizhuang',
  住房: 'icon-zhufang',
  数码: 'icon-shuma',
  孝顺: 'icon-xiaoshun',
  基金: 'icon-jijin',
  爱的基金: 'icon-aidejijin',
  人情往来: 'icon-renqingwanglai',
  出游: 'icon-chuyou',
  其它支出: 'icon-qitazhichu',
  工资: 'icon-gongzi',
  生活费: 'icon-shenghuofei',
  兼职外快: 'icon-jianzhiwaikuai',
  投资收入: 'icon-touzishouru',
  奖金: 'icon-jiangjin',
  福利: 'icon-fuli',
  其它收入: 'icon-qitashouru',
  社保: 'icon-shebao',
}

/** 按原始中文类型名称解析图标；displayName 可选用于无图标时的首字符兜底 */
export function resolveCategoryIcon(name: string, displayName?: string): CategoryIconResult {
  const trimmed = String(name || '').trim()
  const shown = String(displayName || trimmed).trim()
  const short = shown ? shown.slice(0, 1).toUpperCase() : '?'
  const iconClass = NAME_TO_ICON[trimmed] || ''
  return { iconClass, short }
}
