import { sql } from 'drizzle-orm'
import { catalogDefaults, db } from './index'
import { costTypes, incomesTypes, payMethods } from './initDatas'

/** 默认分类表为空时写入现有名单。已有行则不动 */
export const seedCatalogDefaults = async () => {
  const rows = await db.select({ total: sql<number>`COUNT(*)` }).from(catalogDefaults)
  if (Number(rows[0]?.total || 0) > 0) return
  const values = [
    ...costTypes.map((item) => ({
      kind: 'cost',
      id: String(item.id),
      name: String(item.name),
      nameEn: item.nameEn ?? null,
      isDel: false
    })),
    ...incomesTypes.map((item) => ({
      kind: 'income',
      id: String(item.id),
      name: String(item.name),
      nameEn: item.nameEn ?? null,
      isDel: false
    })),
    ...payMethods.map((item) => ({
      kind: 'pay_method',
      id: String(item.id),
      name: String(item.name),
      nameEn: item.nameEn ?? null,
      isDel: false
    }))
  ]
  await db.insert(catalogDefaults).values(values)
}
