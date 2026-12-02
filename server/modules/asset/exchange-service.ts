import { eq } from 'drizzle-orm'
import { billExchangeRates, db } from '../../database'
import { getBillRates } from './fx'
import type { ExchangeRateInput, ExchangeRateResult, SaveExchangeRateInput } from './types'

/** 读取汇率。尚未保存时返回大于 0 的初始值，不写入 */
export const getExchangeRate = async ({ billId }: ExchangeRateInput): Promise<[string | null, null] | [null, ExchangeRateResult]> => {
  if (!billId) return ['账本id不能为空', null]
  const rates = await getBillRates(String(billId))
  return [null, { hkdRate: rates.hkdRate, usdRate: rates.usdRate, saved: rates.saved }]
}

/** 保存汇率。任一不是大于 0 的数字则整次失败，原值不变 */
export const saveExchangeRate = async ({ billId, hkdRate, usdRate }: SaveExchangeRateInput): Promise<[string | null, null] | [null, ExchangeRateResult]> => {
  if (!billId) return ['账本id不能为空', null]
  const hkd = Number(hkdRate)
  const usd = Number(usdRate)
  if (!Number.isFinite(hkd) || hkd <= 0 || !Number.isFinite(usd) || usd <= 0) {
    return ['汇率必须大于0', null]
  }
  const [current] = await db.select({ billId: billExchangeRates.billId }).from(billExchangeRates).where(eq(billExchangeRates.billId, billId)).limit(1)
  if (current) {
    await db.update(billExchangeRates).set({ hkdRate: hkd, usdRate: usd }).where(eq(billExchangeRates.billId, billId))
  } else {
    await db.insert(billExchangeRates).values({ billId, hkdRate: hkd, usdRate: usd })
  }
  return [null, { hkdRate: hkd, usdRate: usd, saved: true }]
}
