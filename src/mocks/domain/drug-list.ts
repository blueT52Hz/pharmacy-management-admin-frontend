import type {
  Drug, DrugAdvancedSearchKey, DrugListItem, DrugSearchField, StockFilter, StockOp,
} from '@/api/contract'
import { descendantCategoryIds } from '@/lib/category-tree'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { getDrugCost } from './drug-cost'
import {
  matchesAdvancedSearch, matchesCreatedRange, matchesCustomStock, matchesLocations,
} from './drug-list-extra-filters'
import { stockoutDate } from './drug-stockout-forecast'
import { onHandByDrug } from './stock'

export interface DrugFilterParams {
  q: string
  searchField: DrugSearchField
  categoryIds: string[]
  dosageForms: string[]
  statuses: string[]
  types: string[]
  supplierIds: string[]
  stockFilter: StockFilter
  stockOp: StockOp
  /** Chuỗi thô từ query; parse trong matchesCustomStock. */
  stockValue: string | null
  createdFrom: string
  createdTo: string
  locationIds: string[]
  advanced: Record<DrugAdvancedSearchKey, string>
  /** 'true' | 'false' | null — so chuỗi, không coerce. */
  rx: string | null
  trackLots: string | null
  branchId: string | null
}

function matchesSearch(d: Drug, q: string, field: DrugSearchField): boolean {
  if (!q) return true
  switch (field) {
    case 'registration':
      return matchesText(d.registrationNumber, q)
    case 'generic':
      return matchesText(d.genericName, q) || matchesText(d.strength, q)
    case 'manufacturer':
      return matchesText(d.manufacturer, q)
    default:
      // Mặc định: mã, tên, hoạt chất, SĐK — dược sĩ hay tra bằng hoạt chất.
      return [d.name, d.code, d.shortName, d.barcode, d.genericName, d.registrationNumber].some((f) => matchesText(f, q))
  }
}

/** Hàng từng nhập từ các NCC này: phiếu nhập mock ĐÃ xác nhận + liên kết từ lô BE (cầu nối kho). */
function drugIdsFromSuppliers(supplierIds: string[]): Set<string> {
  const receiptIds = new Set(
    store.goodsReceipts
      .filter((r) => r.status === 'confirmed' && supplierIds.includes(r.supplierId))
      .map((r) => r.id)
  )
  return new Set([
    ...store.goodsReceiptLines.filter((l) => receiptIds.has(l.receiptId)).map((l) => l.drugId),
    ...store.drugSupplierLinks.filter((l) => supplierIds.includes(l.supplierId)).map((l) => l.drugId),
  ])
}

function matchesStock(d: Drug, f: DrugFilterParams): boolean {
  if (f.stockFilter === 'all' || !f.branchId) return true
  const qty = onHandByDrug(f.branchId, d.id)
  if (f.stockFilter === 'custom') return matchesCustomStock(qty, f.stockOp, f.stockValue)
  if (f.stockFilter === 'in_stock') return qty > 0
  if (f.stockFilter === 'out_of_stock') return qty <= 0
  if (f.stockFilter === 'below_min') return qty < d.minStock
  return qty > d.maxStock
}

export function filterDrugs(drugs: Drug[], f: DrugFilterParams): Drug[] {
  // Chọn nhóm cha → gồm cả hàng của nhóm con cháu.
  const cats = f.categoryIds.length
    ? descendantCategoryIds(store.drugCategories, f.categoryIds)
    : null
  const fromSuppliers = f.supplierIds.length ? drugIdsFromSuppliers(f.supplierIds) : null
  return drugs.filter((d) => {
    if (cats && !cats.has(d.categoryId)) return false
    if (f.dosageForms.length && (!d.dosageForm || !f.dosageForms.includes(d.dosageForm))) return false
    if (f.statuses.length && !f.statuses.includes(d.status)) return false
    if (f.types.length && !f.types.includes(d.type)) return false
    if (fromSuppliers && !fromSuppliers.has(d.id)) return false
    if (f.rx === 'true' && !d.isPrescriptionOnly) return false
    if (f.rx === 'false' && d.isPrescriptionOnly) return false
    if (f.trackLots === 'true' && !d.trackLots) return false
    if (f.trackLots === 'false' && d.trackLots) return false
    if (!matchesStock(d, f)) return false
    if (!matchesCreatedRange(d.createdAt, f.createdFrom, f.createdTo)) return false
    if (!matchesLocations(d, f.locationIds)) return false
    if (!matchesAdvancedSearch(d, f.advanced, f.branchId)) return false
    return matchesSearch(d, f.q, f.searchField)
  })
}

/** Gắn quy đổi + tồn + giá vốn của chi nhánh đang chọn. Không có chi nhánh → 0. */
export function toDrugListItem(d: Drug, branchId: string | null): DrugListItem {
  const cost = branchId ? getDrugCost(branchId, d.id) : undefined
  const qtyOnHand = branchId ? onHandByDrug(branchId, d.id) : 0
  return {
    ...d,
    conversions: store.drugUnitConversions.filter((c) => c.drugId === d.id),
    qtyOnHand,
    avgCost: cost?.avgCost ?? 0,
    lastPurchaseCost: cost?.lastPurchaseCost ?? 0,
    stockoutDate: branchId ? stockoutDate(branchId, d.id, qtyOnHand) : null,
  }
}
