import type { DrugListItem } from '@/api/contract'
import { isNoExpiry } from '@/lib/default-lot'
import { expiryStatus } from '@/lib/expiry'

/** Trường hàng hoá danh sách chọn cần (dòng `/drugs`). */
export type PickerDrug = Pick<
  DrugListItem,
  'id' | 'code' | 'name' | 'genericName' | 'strength' | 'baseUnitId' | 'categoryId' | 'manufacturer' | 'locationIds' |
  'minStock' | 'lastPurchaseCost' | 'avgCost'
>

/** Bộ lọc bật cho từng màn. Mục không bật thì không hiện. */
export type PickerFilterConfig = {
  category?: boolean
  manufacturer?: boolean
  location?: boolean
  /** "Sắp hết hàng": tồn chi nhánh ≤ định mức tối thiểu (hàng có đặt định mức). */
  lowStock?: boolean
  /** "Chỉ hàng còn tồn". */
  inStock?: boolean
  /** "Lô hết hạn/sắp hết hạn" (≤ 30 ngày) — cần `expiryOf`. */
  nearExpiry?: boolean
  /** "Chưa có trên phiếu". */
  notAdded?: boolean
}

export type PickerFilterState = {
  categoryId: string
  manufacturer: string
  locationId: string
  lowStock: boolean
  inStock: boolean
  nearExpiry: boolean
  notAdded: boolean
}

export const EMPTY_PICKER_FILTERS: PickerFilterState = {
  categoryId: '', manufacturer: '', locationId: '', lowStock: false, inStock: false, nearExpiry: false, notAdded: false,
}

export type PickerFilterContext = {
  /** Tồn chi nhánh (đơn vị gốc). */
  onHand: ReadonlyMap<string, number>
  /** Có thì "Chỉ hàng còn tồn" lấy theo tập này (lô dùng được của phiếu) thay cho tồn chi nhánh. */
  inStockIds?: ReadonlySet<string>
  /** HSD gần nhất (YYYY-MM-DD) của lô còn tồn. */
  expiryOf?: (drugId: string) => string | undefined
  addedIds: ReadonlySet<string>
  /** Nhóm → mọi nhóm con (gồm chính nó). */
  categoryScope: (categoryId: string) => ReadonlySet<string>
}

/** Hết hạn hoặc cận hạn nghiêm trọng (≤ 30 ngày, như thẻ cảnh báo hạn dùng). */
export const isNearExpiry = (date: string | undefined) => {
  if (!date || isNoExpiry(date)) return false
  const s = expiryStatus(date)
  return s === 'expired' || s === 'critical'
}

/** Lọc phía client (từ khoá đã lọc ở `/drugs`). */
export function filterPickerDrugs<T extends PickerDrug>(drugs: T[], f: PickerFilterState, ctx: PickerFilterContext): T[] {
  const cats = f.categoryId ? ctx.categoryScope(f.categoryId) : null
  return drugs.filter((d) => {
    if (cats && !cats.has(d.categoryId)) return false
    if (f.manufacturer && d.manufacturer !== f.manufacturer) return false
    if (f.locationId && !d.locationIds.includes(f.locationId)) return false
    const qty = ctx.onHand.get(d.id) ?? 0
    if (f.lowStock && !(d.minStock > 0 && qty <= d.minStock)) return false
    if (f.inStock && !(ctx.inStockIds ? ctx.inStockIds.has(d.id) : qty > 0)) return false
    if (f.nearExpiry && !isNearExpiry(ctx.expiryOf?.(d.id))) return false
    if (f.notAdded && ctx.addedIds.has(d.id)) return false
    return true
  })
}

/** Dựng hàm "nhóm → nhóm + mọi nhóm con" từ danh sách nhóm phẳng. */
export function categoryScopeOf(cats: { id: string; parentId?: string | null }[]) {
  const kids = new Map<string, string[]>()
  for (const c of cats) if (c.parentId) kids.set(c.parentId, [...(kids.get(c.parentId) ?? []), c.id])
  return (id: string) => {
    const out = new Set<string>([id])
    const stack = [id]
    while (stack.length) for (const k of kids.get(stack.pop()!) ?? []) if (!out.has(k)) { out.add(k); stack.push(k) }
    return out
  }
}

/**
 * Từ lô của phiếu (`useDocStockRows`): tập hàng còn lô dùng được + HSD gần nhất. `allowExpired: false` (Xuất dùng nội
 * bộ) bỏ lô hết hạn như `usableLots`.
 */
export function stockRowsIndex(rows: { drugId: string; qtyOnHand: number; lot: { expDate: string } }[], allowExpired = true) {
  const inStockIds = new Set<string>()
  const nearest = new Map<string, string>()
  for (const r of rows) {
    if (r.qtyOnHand <= 0) continue
    if (!allowExpired && expiryStatus(r.lot.expDate) === 'expired') continue
    inStockIds.add(r.drugId)
    if (isNoExpiry(r.lot.expDate)) continue
    const cur = nearest.get(r.drugId)
    if (!cur || r.lot.expDate < cur) nearest.set(r.drugId, r.lot.expDate)
  }
  return { inStockIds, expiryOf: (drugId: string) => nearest.get(drugId) }
}

/** Id hàng có ít nhất 1 lô trong `rows` (kể cả tồn 0) — Kiểm kho: hàng chưa từng có lô ở chi nhánh thì ẩn. */
export function lotDrugIdsOf(rows: { drugId: string }[]): Set<string> {
  return new Set(rows.map((r) => r.drugId))
}

/** `ids` undefined = không giới hạn; có = chỉ giữ hàng nằm trong tập. */
export function restrictDrugsToIds<T extends { id: string }>(drugs: T[], ids: ReadonlySet<string> | undefined): T[] {
  return ids ? drugs.filter((d) => ids.has(d.id)) : drugs
}

/**
 * Tổng để hiện cảnh báo "Chỉ tải x/y". Không giới hạn tập → tổng `/drugs` như cũ. Có giới hạn (Kiểm kho) → chỉ báo khi
 * chính trang `/drugs` đã bị cắt (hàng có lô có thể nằm ngoài phần đã tải); trang đủ thì không báo.
 */
export function pickerTotalHint(page: { total: number; items: unknown[] } | undefined, restricted: boolean): number | undefined {
  if (!page) return undefined
  if (!restricted) return page.total
  return page.total > page.items.length ? page.total : undefined
}
