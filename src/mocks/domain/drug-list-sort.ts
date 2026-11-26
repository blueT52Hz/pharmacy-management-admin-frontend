import type { DrugListItem, DrugSortKey, SortDir } from '@/api/contract'

const basePrice = (d: DrugListItem) => d.conversions.find((c) => c.unitId === d.baseUnitId)?.sellPrice ?? 0

const VALUE: Record<DrugSortKey, (d: DrugListItem) => string | number> = {
  favourite: (d) => (d.isFavourite ? 1 : 0),
  code: (d) => d.code,
  name: (d) => d.name,
  shortName: (d) => d.shortName,
  price: basePrice,
  avgCost: (d) => d.avgCost,
  qtyOnHand: (d) => d.qtyOnHand,
  createdAt: (d) => d.createdAt,
  lastPurchaseCost: (d) => d.lastPurchaseCost,
  // Không ước lượng được (null) → xếp sau mọi ngày khi tăng dần (BE: null luôn cuối).
  stockoutDate: (d) => d.stockoutDate ?? '9999-12-31',
}

/**
 * Sắp xếp sau khi đã tính tồn/giá vốn của chi nhánh. Sort ổn định: hàng bằng nhau giữ thứ tự gốc.
 * 'favourite' chỉ đưa hàng có sao lên đầu (desc) hoặc xuống cuối (asc).
 */
export function sortDrugListItems(items: DrugListItem[], key: DrugSortKey | null, dir: SortDir): DrugListItem[] {
  if (!key) return items
  const get = VALUE[key]
  const sign = dir === 'desc' ? -1 : 1
  return [...items].sort((a, b) => {
    const va = get(a)
    const vb = get(b)
    const cmp = typeof va === 'number' && typeof vb === 'number'
      ? va - vb
      : String(va).localeCompare(String(vb), 'vi', { numeric: true })
    return cmp * sign
  })
}
