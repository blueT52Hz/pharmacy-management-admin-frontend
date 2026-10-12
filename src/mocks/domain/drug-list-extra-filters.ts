import { NO_LOCATION, type Drug, type DrugAdvancedSearchKey, type StockOp } from '@/api/contract'
import { matchesText } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'

/** Lọc tồn "Tùy chỉnh". stockValue thiếu/không phải số → bỏ qua bộ lọc. */
export function matchesCustomStock(qty: number, op: StockOp, rawValue: string | null): boolean {
  if (rawValue === null || rawValue.trim() === '') return true
  const v = Number(rawValue)
  if (!Number.isFinite(v)) return true
  switch (op) {
    case 'lt': return qty < v
    case 'lte': return qty <= v
    case 'eq': return qty === v
    case 'gt': return qty > v
    default: return qty >= v
  }
}

/** from/to là YYYY-MM-DD theo giờ địa phương; hai đầu tính trọn ngày. Rỗng = không giới hạn. */
export function matchesCreatedRange(createdAt: string, from: string, to: string): boolean {
  const t = new Date(createdAt).getTime()
  if (from && t < new Date(`${from}T00:00:00`).getTime()) return false
  if (to && t > new Date(`${to}T23:59:59.999`).getTime()) return false
  return true
}

/** OR giữa các vị trí đã chọn; NO_LOCATION khớp hàng chưa gắn vị trí nào. */
export function matchesLocations(d: Drug, locationIds: string[]): boolean {
  if (locationIds.length === 0) return true
  if (locationIds.includes(NO_LOCATION) && d.locationIds.length === 0) return true
  return d.locationIds.some((id) => locationIds.includes(id))
}

/** "2026-12-31" → "31/12/2026" để tìm HSD theo cách người dùng gõ. */
const vnDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')

/** Lô còn tồn của hàng tại chi nhánh đang chọn (bỏ lô mặc định canh gác). */
function lotTexts(drugId: string, branchId: string | null): string[] {
  if (!branchId) return []
  return store.stockLevels
    .filter((s) => s.branchId === branchId && s.drugId === drugId && s.qtyOnHand > 0)
    .flatMap((s) => {
      const lot = store.lots.find((l) => l.id === s.lotId && !l.isDefault)
      return lot ? [lot.lotNumber, lot.expDate, vnDate(lot.expDate)] : []
    })
}

/** Tìm nâng cao: mọi ô có giá trị phải khớp (AND); trong một ô là OR giữa các trường. */
export function matchesAdvancedSearch(
  d: Drug,
  adv: Record<DrugAdvancedSearchKey, string>,
  branchId: string | null
): boolean {
  const any = (fields: string[], q: string) => !q || fields.some((f) => matchesText(f, q))
  const unitBarcodes = () =>
    store.drugUnitConversions.filter((c) => c.drugId === d.id).map((c) => c.barcode ?? '')
  return (
    any([d.code, d.name, d.shortName], adv.qCodeName) &&
    (!adv.qBarcode || any([d.barcode, ...unitBarcodes()], adv.qBarcode)) &&
    any([d.registrationNumber], adv.qRegistration) &&
    (!adv.qLot || any(lotTexts(d.id, branchId), adv.qLot)) &&
    any([d.genericName, d.strength], adv.qGeneric) &&
    any([d.manufacturer], adv.qManufacturer) &&
    any([d.description, d.orderNote], adv.qNote)
  )
}
