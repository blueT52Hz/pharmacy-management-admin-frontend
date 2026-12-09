import { DRUG_ADVANCED_SEARCH_KEYS, type DrugAdvancedSearchKey, type GroupedPriceRow, type PriceRow } from '@/api/contract'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { filterDrugs } from './drug-list'

export interface PriceRowFilter {
  /** Mã hàng đã chọn (khớp đúng, không phân biệt hoa thường); rỗng = không lọc. */
  codes: string[]
  /** Chứa trong mã / tên (không phân biệt dấu). */
  code: string
  name: string
  categoryIds: string[]
}

const EMPTY_ADVANCED = Object.fromEntries(DRUG_ADVANCED_SEARCH_KEYS.map((k) => [k, ''])) as Record<
  DrugAdvancedSearchKey,
  string
>

/**
 * Dòng trang Thiết lập giá: mỗi (hàng đang kinh doanh, đơn vị) một dòng, đơn vị nhỏ trước.
 * Lọc nhóm dùng lại filterDrugs của danh sách hàng hoá để kết quả giống hệt.
 */
export function buildPriceRows(f: PriceRowFilter): PriceRow[] {
  const codes = new Set(f.codes.map((c) => c.toLowerCase()))
  const drugs = filterDrugs(store.drugs, {
    q: '', searchField: 'code_name', categoryIds: f.categoryIds, dosageForms: [], statuses: ['active'],
    types: [], supplierIds: [], stockFilter: 'all', stockOp: 'lt', stockValue: null,
    createdFrom: '', createdTo: '', locationIds: [], advanced: EMPTY_ADVANCED, rx: null, trackLots: null,
    branchId: null,
  }).filter(
    (d) =>
      (!codes.size || codes.has(d.code.toLowerCase())) &&
      (!f.code || matchesText(d.code, f.code)) &&
      (!f.name || matchesText(d.name, f.name))
  )
  const unitName = new Map(store.units.map((u) => [u.id, u.name]))
  const rows: PriceRow[] = []
  for (const d of [...drugs].sort((a, b) => a.code.localeCompare(b.code))) {
    const convs = store.drugUnitConversions.filter((c) => c.drugId === d.id).sort((a, b) => a.factor - b.factor)
    for (const c of convs) {
      rows.push({
        drugId: d.id, unitId: c.unitId, code: d.code, name: d.name, unitName: unitName.get(c.unitId) ?? '?',
        factor: c.factor, generalPrice: c.sellPrice,
      })
    }
  }
  return rows
}

/** Gom dòng theo thuốc (total của trang = số thuốc). */
export function buildGroupedPriceRows(f: PriceRowFilter): GroupedPriceRow[] {
  const groups = new Map<string, GroupedPriceRow>()
  for (const row of buildPriceRows(f)) {
    const group = groups.get(row.drugId)
    if (group) group.units.push(row)
    else groups.set(row.drugId, { drugId: row.drugId, code: row.code, name: row.name, units: [row] })
  }
  return [...groups.values()]
}
