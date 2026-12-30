/**
 * 类型名 / 归属人名匹配：先精确再唯一包含；多名则列出候选、不查流水。
 * 支持同时按中文名与英文默认名匹配。
 */
import { loadTypeLists } from '../../catalog/service'
import { listMembers } from '../../bill'

export type CatalogKind = 'cost' | 'income' | 'belong'

export type MatchHit = { id: string; name: string; nameEn?: string | null }

export type MatchOk = { ok: true; hit: MatchHit }
export type MatchAmbiguous = { ok: false; reason: 'ambiguous'; candidates: string[] }
export type MatchMiss = { ok: false; reason: 'not_found'; candidates: string[] }
export type MatchResult = MatchOk | MatchAmbiguous | MatchMiss

const visible = (rows: { id?: string; name?: string; nameEn?: string | null; hidden?: boolean | null }[]) =>
  rows
    .filter((item) => item && !item.hidden && item.id != null && typeof item.name === 'string')
    .map((item) => ({
      id: String(item.id),
      name: String(item.name || '').trim(),
      nameEn: item.nameEn ? String(item.nameEn).trim() : null
    }))
    .filter((item) => item.id && item.name)

const candidateLabel = (item: MatchHit) => (item.nameEn ? `${item.name} / ${item.nameEn}` : item.name)

/** 先精确（忽略大小写与首尾空白）再唯一包含，同时检查中文名与英文默认名 */
export const matchByName = (items: MatchHit[], query: string): MatchResult => {
  const q = String(query || '').trim()
  if (!q) return { ok: false, reason: 'not_found', candidates: [] }
  const qLower = q.toLowerCase()
  const exact = items.filter(
    (item) =>
      item.name === q ||
      item.name.toLowerCase() === qLower ||
      (item.nameEn && item.nameEn.toLowerCase() === qLower)
  )
  if (exact.length === 1) return { ok: true, hit: exact[0] }
  if (exact.length > 1) return { ok: false, reason: 'ambiguous', candidates: exact.map(candidateLabel) }
  const contains = items.filter(
    (item) =>
      item.name.includes(q) ||
      item.name.toLowerCase().includes(qLower) ||
      (item.nameEn && item.nameEn.toLowerCase().includes(qLower))
  )
  if (contains.length === 1) return { ok: true, hit: contains[0] }
  if (contains.length > 1) return { ok: false, reason: 'ambiguous', candidates: contains.map(candidateLabel) }
  return { ok: false, reason: 'not_found', candidates: [] }
}

export const matchBelongName = (
  members: MatchHit[],
  query: string,
  currentUserId: string
): MatchResult => {
  const q = String(query || '').trim()
  const qLower = q.toLowerCase()
  if (q === '我' || qLower === 'me' || qLower === 'myself' || qLower === 'i') {
    const self = members.find((m) => m.id === currentUserId)
    if (self) return { ok: true, hit: self }
    return { ok: true, hit: { id: currentUserId, name: '我' } }
  }
  return matchByName(members, q)
}

export const loadVisibleCatalog = async (billId: string) => {
  const { costTypes, incomesTypes } = await loadTypeLists(billId)
  const members = await listMembers(billId)
  return {
    costTypes: visible(costTypes as { id?: string; name?: string; nameEn?: string | null; hidden?: boolean | null }[]),
    incomesTypes: visible(incomesTypes as { id?: string; name?: string; nameEn?: string | null; hidden?: boolean | null }[]),
    members: (members || [])
      .filter((m) => m.id)
      .map((m) => ({ id: String(m.id), name: String(m.name || '').trim() || String(m.id) }))
  }
}
