import {
  DRUG_ADVANCED_SEARCH_KEYS,
  type DrugAdvancedSearchKey, type PriceCompareBase, type PriceCompareOp, type PriceRow, type PriceStockFilter,
} from '@/api/contract'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { getDrugCost } from './drug-cost'
import { filterDrugs } from './drug-list'

export interface PriceRowFilter {
  /** Mã hàng đã chọn (khớp đúng, không phân biệt hoa thường); rỗng = không lọc. */
  codes: string[]
  /** Chứa trong mã / tên (không phân biệt dấu). */
  code: string
  name: string
  categoryIds: string[]
  stock: PriceStockFilter
  priceOp?: PriceCompareOp
  priceCompare?: PriceCompareBase
  branchId: string | null
  bookIds: string[]
}

const EMPTY_ADVANCED = Object.fromEntries(DRUG_ADVANCED_SEARCH_KEYS.map((k) => [k, ''])) as Record<
  DrugAdvancedSearchKey,
  string
>

const compare = (a: number, op: PriceCompareOp, b: number) =>
  op === 'lt' ? a < b : op === 'lte' ? a <= b : op === 'eq' ? a === b : op === 'gt' ? a > b : a >= b

/**
 * Dòng trang Thiết lập giá: mỗi (hàng đang kinh doanh, đơn vị) một dòng, đơn vị nhỏ trước.
 * Tìm/lọc nhóm/lọc tồn dùng lại filterDrugs của danh sách hàng hoá để kết quả giống hệt.
 */
export function buildPriceRows(f: PriceRowFilter): PriceRow[] {
  const codes = new Set(f.codes.map((c) => c.toLowerCase()))
  const drugs = filterDrugs(store.drugs, {
    q: '', searchField: 'code_name', categoryIds: f.categoryIds, dosageForms: [], statuses: ['active'],
    types: [], supplierIds: [], stockFilter: f.stock, stockOp: 'lt', stockValue: null,
    createdFrom: '', createdTo: '', locationIds: [], advanced: EMPTY_ADVANCED, rx: null, trackLots: null,
    branchId: f.branchId,
  }).filter(
    (d) =>
      (!codes.size || codes.has(d.code.toLowerCase())) &&
      (!f.code || matchesText(d.code, f.code)) &&
      (!f.name || matchesText(d.name, f.name))
  )
  const unitName = new Map(store.units.map((u) => [u.id, u.name]))
  const rows: PriceRow[] = []
  for (const d of [...drugs].sort((a, b) => a.code.localeCompare(b.code))) {
    const cost = f.branchId ? getDrugCost(f.branchId, d.id) : undefined
    const convs = store.drugUnitConversions.filter((c) => c.drugId === d.id).sort((a, b) => a.factor - b.factor)
    for (const c of convs) {
      const prices: Record<string, number | null> = {}
      for (const bookId of f.bookIds) {
        prices[bookId] =
          store.priceBookItems.find((i) => i.priceBookId === bookId && i.drugId === d.id && i.unitId === c.unitId)
            ?.price ?? null
      }
      const row: PriceRow = {
        drugId: d.id, unitId: c.unitId, code: d.code, name: d.name, unitName: unitName.get(c.unitId) ?? '?',
        factor: c.factor, avgCost: (cost?.avgCost ?? 0) * c.factor,
        lastPurchaseCost: (cost?.lastPurchaseCost ?? 0) * c.factor, generalPrice: c.sellPrice, prices,
      }
      if (f.priceOp && f.priceCompare) {
        // Như BE (D1): dòng chưa biết giá vốn không khớp bộ lọc so với giá vốn.
        const base = row[f.priceCompare]
        if (base === null || !compare(row.generalPrice, f.priceOp, base)) continue
      }
      rows.push(row)
    }
  }
  return rows
}
