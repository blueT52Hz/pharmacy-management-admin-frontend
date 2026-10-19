import { toast } from 'sonner'
import type { ApplicablePriceBook, DrugWithUnits } from '@/api/contract'
import { resolveBookPrice } from '@/lib/pricing'
import { useCartStore } from '@/stores/cart-store'

/** Đơn vị mặc định khi bấm/quét: đơn vị gốc nếu bán lẻ được, không thì đơn vị bán được đầu tiên. */
export function defaultSaleUnitId(drug: DrugWithUnits): string | undefined {
  const sellable = drug.conversions.filter((c) => c.allowLooseSale)
  return (sellable.find((c) => c.unitId === drug.baseUnitId) ?? sellable[0])?.unitId
}

/** Giá hiển thị trên ô hàng / gợi ý tìm kiếm (theo bảng giá đang chọn). */
export function displayPrice(drug: DrugWithUnits, book?: ApplicablePriceBook) {
  const unitId = defaultSaleUnitId(drug)
  if (!unitId) return null
  return resolveBookPrice(drug.conversions, drug.id, unitId, book)?.price ?? null
}

/** Vì sao hàng không thêm được vào hoá đơn; null = thêm được. */
export function whyNotAddable(
  drug: DrugWithUnits,
  sellableQty: number,
  book?: ApplicablePriceBook
): string | null {
  const unitId = defaultSaleUnitId(drug)
  if (!unitId) return 'Hàng chưa có đơn vị bán lẻ'
  if (sellableQty <= 0) return 'Hết hàng (chỉ tính lô còn hạn)'
  if (resolveBookPrice(drug.conversions, drug.id, unitId, book)?.price === null) {
    return `Không có trong bảng giá "${book?.name}"`
  }
  return null
}

/**
 * Thêm 1 đơn vị vào hoá đơn đang mở — giống KiotViet: bấm/quét lại cùng hàng thì +1.
 * `unitId` dùng khi quét mã vạch của một đơn vị cụ thể (vd mã vạch của Hộp).
 */
export function addDrugToCart(
  drug: DrugWithUnits,
  sellableQty: number,
  book?: ApplicablePriceBook,
  unitId?: string
): boolean {
  const reason = whyNotAddable(drug, sellableQty, book)
  if (reason) {
    toast.error(`${drug.name}: ${reason}`)
    return false
  }
  const unit = unitId ?? defaultSaleUnitId(drug)!
  useCartStore.getState().addLine({ drugId: drug.id, unitId: unit, qty: 1 })
  const priced = resolveBookPrice(drug.conversions, drug.id, unit, book)
  if (priced?.outOfBook && book?.outOfBookPolicy === 'warn') {
    toast.warning(`${drug.name} không có trong bảng giá "${book.name}", bán theo giá chung`)
  }
  return true
}

/** Hàng + đơn vị khớp đúng mã vạch / mã hàng gõ vào (máy quét gõ xong rồi Enter). */
export function matchExactCode(drugs: DrugWithUnits[], code: string) {
  const c = code.trim().toLowerCase()
  if (!c) return null
  for (const d of drugs) {
    const conv = d.conversions.find((x) => x.barcode?.toLowerCase() === c && x.allowLooseSale)
    if (conv) return { drug: d, unitId: conv.unitId }
    if (d.barcode?.toLowerCase() === c || d.code.toLowerCase() === c) {
      return { drug: d, unitId: undefined }
    }
  }
  return null
}
