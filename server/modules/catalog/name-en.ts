export interface CatalogNameEntry {
  name: string
  nameEn: string | null
}

/** 按分类 ID 与历史保存名称解析英文名；历史名称与当前分类名称不一致时返回 null */
export function resolveCatalogNameEn(
  map: Map<string, CatalogNameEntry>,
  id: string | null | undefined,
  storedName?: string | null
): string | null {
  if (!id) return null
  const entry = map.get(String(id))
  if (!entry || !entry.nameEn) return null
  if (storedName != null && storedName !== '' && entry.name !== String(storedName)) return null
  return entry.nameEn
}
