/** 分类名称 → iconfont。与 specs/036 contracts/category-icon-map 保持一致。 */

export interface CategoryIconResult {
  /** 匹配成功时为 icon-* class，否则为空 */
  iconClass: string
  /** 字形字符（小程序用文本节点渲染，避免 :before 不生效） */
  iconChar: string
  /** 名称首字，表单无图标时回退 */
  short: string
}

/** class 去掉 icon- 前缀后的 unicode（十六进制） */
const CLASS_TO_UNICODE: Record<string, string> = {
  renqingwanglai: 'e605',
  aidejijin: 'e666',
  linshiyinliao: 'e604',
  yiliao: 'e6ee',
  shenghuofei: 'e60a',
  hufucaizhuang: 'e603',
  fuli: 'e633',
  yifuxiemao: 'e8c7',
  qitazhichu: 'e665',
  xiaoshun: 'e606',
  qitashouru: 'e643',
  jianzhiwaikuai: 'e764',
  zhufang: 'e601',
  jijin: 'e797',
  shuma: 'e613',
  riyongpin: 'e61f',
  jiaotong: 'e61e',
  tongxunwangfei: 'e632',
  jiangjin: 'e688',
  xiuxianyule: 'e669',
  xuexi: 'e63b',
  gongzi: 'e6cd',
  canyinmaicai: 'e8a4',
  shebao: 'e64e',
  touzishouru: 'e64f',
  chuyou: 'e635',
  jiaju: 'e624'
}

/** 精确匹配表：种子名 + 扩展名「社保」。不含「其他/兼职」别名 */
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
  社保: 'icon-shebao'
}

function iconCharFromClass(iconClass: string): string {
  if (!iconClass) return ''
  const key = iconClass.replace(/^icon-/, '')
  const hex = CLASS_TO_UNICODE[key]
  if (!hex) return ''
  return String.fromCharCode(parseInt(hex, 16))
}

/** 按类型名称解析图标；匹配前去首尾空白 */
export function resolveCategoryIcon(name: string): CategoryIconResult {
  const trimmed = String(name || '').trim()
  const short = trimmed ? trimmed.slice(0, 1) : '?'
  const iconClass = NAME_TO_ICON[trimmed] || ''
  return { iconClass, iconChar: iconCharFromClass(iconClass), short }
}

/** 将列表按每页条数切分，默认 12（4 列 × 3 行） */
export function chunkCategories<T>(list: T[], pageSize = 12): T[][] {
  const src = list || []
  if (!src.length) return []
  const size = pageSize > 0 ? pageSize : 12
  const pages: T[][] = []
  for (let i = 0; i < src.length; i += size) {
    pages.push(src.slice(i, i + size))
  }
  return pages
}

/** 当前选中 id 所在页索引；找不到或无 id 时返回 0 */
export function pageIndexForCategoryId(
  list: { id?: string | number }[],
  id: string | number | undefined | null,
  pageSize = 12
): number {
  if (id === undefined || id === null || id === '') return 0
  const idx = (list || []).findIndex((item) => String(item.id) === String(id))
  if (idx < 0) return 0
  const size = pageSize > 0 ? pageSize : 12
  return Math.floor(idx / size)
}
