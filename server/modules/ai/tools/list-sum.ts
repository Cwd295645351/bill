/**
 * 明细合计口径：与记账页同样筛选；items / total / sumMoney 必须同一过滤。
 */
export type ListKind = 'expense' | 'income' | 'all'

export const FUND_COST_TYPE_ID = '1015'

/** 问支出 = 记账页支出（含类型「基金」）；问收入仅收入；未点明不传 type */
export const listKindToType = (kind: ListKind | undefined): 1 | 2 | undefined => {
  if (kind === 'expense') return 1
  if (kind === 'income') return 2
  return undefined
}

export type MoneyRow = { type?: number | string; costTypeId?: string | null; money?: number | string }

/** 纯函数：按种类过滤，便于单测合计口径（支出含 1015） */
export const filterRowsForKind = <T extends MoneyRow>(rows: T[], kind: ListKind): T[] => {
  if (kind === 'expense') return rows.filter((row) => Number(row.type) === 1)
  if (kind === 'income') return rows.filter((row) => Number(row.type) === 2)
  return rows
}

export const sumMoneyOf = (rows: { money?: number | string }[]) =>
  rows.reduce((acc, row) => acc + (Number(row.money) || 0), 0)

/** 观察：合计用全部匹配行，不得把列出条相加当作合计 */
export const observeList = <T,>(rows: T[], pageSize: number, sumMoney: number) => {
  const total = rows.length
  const size = Math.min(50, Math.max(1, pageSize || 30))
  const items = rows.slice(0, size)
  return {
    total,
    sumMoney,
    truncated: items.length < total,
    items
  }
}
