/** 对齐 Vue el-table 的 max-height：不够高时不出现滚动条 */
const HEADER_HEIGHT = 39
const ROW_HEIGHT = 39

export function detailTableScroll(rowCount: number, maxHeight = 280) {
  if (rowCount <= 0) return undefined
  if (HEADER_HEIGHT + rowCount * ROW_HEIGHT <= maxHeight) return undefined
  return { y: maxHeight - HEADER_HEIGHT }
}
