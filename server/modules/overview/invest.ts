/**
 * 总投资只认这一支出类型。
 * 种子数据里 1015 是「基金」，1016 是「爱的基金」，后者不计入投资。
 */
export const INVEST_COST_TYPE_ID = '1015'

/** 判断一笔支出是否计入总投资 */
export const isInvestCost = (costTypeId: unknown) => String(costTypeId ?? '') === INVEST_COST_TYPE_ID
