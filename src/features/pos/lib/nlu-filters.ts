import {
  DOSAGE_FORM_LABELS,
  type DrugCategory,
  type DrugWithUnits,
  type NluFilters,
} from '@/api/contract'
import type { UseDrugsParams } from '@/api/hooks/use-drugs'
import { formatMoney } from '@/lib/format-display'
import { resolveSellPrice } from '@/lib/pricing'

/**
 * `useDrugs` KHÔNG hỗ trợ `inStockOnly` và `maxPrice`, và gọi cờ kê đơn là
 * `isPrescriptionOnly` (NLU gọi `prescriptionOnly`). Chỉ phần endpoint hỗ trợ
 * mới đi qua đây; hai filter còn lại lọc ở client (applyClientFilters).
 */
export function toDrugsQuery(f: NluFilters): UseDrugsParams {
  return {
    // genericName gộp vào q: endpoint tìm q theo cả tên lẫn hoạt chất.
    q: [f.q, f.genericName].filter(Boolean).join(' ') || undefined,
    categoryIds: f.categoryIds,
    dosageForms: f.dosageForms,
    isPrescriptionOnly: f.prescriptionOnly,
    statuses: ['active'],
    page: 1,
    // Lấy trang lớn vì còn lọc client ở sau — trang 20 dòng sẽ bị cắt trước khi lọc.
    pageSize: 200,
  }
}

/**
 * Lọc phía client phần endpoint không hỗ trợ.
 * - inStockOnly: tồn BÁN ĐƯỢC (lô còn hạn) từ useStock, giống ô tìm thường —
 *   không dùng tổng tồn vì nó đếm cả lô quá hạn.
 * - maxPrice: giá bán ở đơn vị gốc qua resolveSellPrice; thuốc không có giá
 *   ở đơn vị gốc thì loại (không đoán được giá).
 */
export function applyClientFilters(
  drugs: DrugWithUnits[],
  f: NluFilters,
  sellable: Map<string, number>
): DrugWithUnits[] {
  return drugs.filter((d) => {
    if (f.inStockOnly && (sellable.get(d.id) ?? 0) <= 0) return false
    if (f.maxPrice !== undefined) {
      const price = resolveSellPrice(d.conversions, d.baseUnitId)
      if (price === null || price > f.maxPrice) return false
    }
    return true
  })
}

export type NluChip = {
  key: string
  label: string
  /** Trả về filter mới sau khi bỏ chip này. */
  remove: (f: NluFilters) => NluFilters
}

/** Chip dựng từ `filters` (nguồn sự thật), không từ matchedTerms — sửa chip là sửa filter. */
export function buildNluChips(f: NluFilters, categories: DrugCategory[]): NluChip[] {
  const chips: NluChip[] = []
  if (f.q) {
    chips.push({ key: 'q', label: `Từ khoá: ${f.q}`, remove: (x) => ({ ...x, q: undefined }) })
  }
  if (f.genericName) {
    chips.push({
      key: 'generic',
      label: `Hoạt chất: ${f.genericName}`,
      remove: (x) => ({ ...x, genericName: undefined }),
    })
  }
  for (const id of f.categoryIds ?? []) {
    chips.push({
      key: `cat-${id}`,
      label: `Nhóm: ${categories.find((c) => c.id === id)?.name ?? id}`,
      remove: (x) => ({ ...x, categoryIds: x.categoryIds?.filter((c) => c !== id) }),
    })
  }
  for (const form of f.dosageForms ?? []) {
    chips.push({
      key: `form-${form}`,
      label: `Dạng: ${DOSAGE_FORM_LABELS[form]}`,
      remove: (x) => ({ ...x, dosageForms: x.dosageForms?.filter((d) => d !== form) }),
    })
  }
  if (f.inStockOnly) {
    chips.push({ key: 'stock', label: 'Còn hàng', remove: (x) => ({ ...x, inStockOnly: undefined }) })
  }
  if (f.prescriptionOnly) {
    chips.push({
      key: 'rx',
      label: 'Thuốc kê đơn',
      remove: (x) => ({ ...x, prescriptionOnly: undefined }),
    })
  }
  if (f.maxPrice !== undefined) {
    chips.push({
      key: 'price',
      label: `Giá ≤ ${formatMoney(f.maxPrice)}`,
      remove: (x) => ({ ...x, maxPrice: undefined }),
    })
  }
  return chips
}
