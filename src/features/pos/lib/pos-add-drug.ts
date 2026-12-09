import { toast } from 'sonner'
import type { BePosProduct } from '@/api/adapters/be-pos-product-adapter'
import type { DrugWithUnits } from '@/api/contract'
import { resolveSellPrice } from '@/lib/pricing'
import { useCartStore } from '@/stores/cart-store'

/** Đơn vị mặc định khi bấm/quét: đơn vị gốc nếu bán lẻ được, không thì đơn vị bán được đầu tiên. */
export function defaultSaleUnitId(drug: DrugWithUnits): string | undefined {
  const sellable = drug.conversions.filter((c) => c.allowLooseSale)
  return (sellable.find((c) => c.unitId === drug.baseUnitId) ?? sellable[0])?.unitId
}

/** Giá chung của đơn vị bán mặc định, hiển thị trên ô hàng / gợi ý tìm kiếm. null = hàng không có đơn vị bán lẻ. */
export function displayPrice(drug: DrugWithUnits): number | null {
  const unitId = defaultSaleUnitId(drug)
  return unitId ? resolveSellPrice(drug.conversions, unitId) : null
}

/** Vì sao hàng không thêm được vào hoá đơn; null = thêm được. */
export function whyNotAddable(drug: DrugWithUnits, sellableQty: number): string | null {
  if (!defaultSaleUnitId(drug)) return 'Hàng chưa có đơn vị bán lẻ'
  if (sellableQty <= 0) return 'Hết hàng (chỉ tính lô còn hạn)'
  return null
}

/**
 * Thêm 1 đơn vị vào hoá đơn đang mở — giống KiotViet: bấm/quét lại cùng hàng thì +1.
 * `unitId` dùng khi quét mã vạch của một đơn vị cụ thể (vd mã vạch của Hộp).
 */
export function addDrugToCart(drug: DrugWithUnits, sellableQty: number, unitId?: string): boolean {
  const reason = whyNotAddable(drug, sellableQty)
  if (reason) {
    toast.error(`${drug.name}: ${reason}`)
    return false
  }
  useCartStore.getState().addLine({ drugId: drug.id, unitId: unitId ?? defaultSaleUnitId(drug)!, qty: 1 })
  return true
}

/** Một dòng gợi ý ở ô tìm hàng: giá chung/tồn của đơn vị sẽ thêm khi bấm. */
export type PosSearchRow = {
  drug: DrugWithUnits
  /** undefined = đơn vị mặc định (mock tự chọn lúc thêm). */
  unitId?: string
  stock: number
  /** Giá chung; null = hàng không có đơn vị bán lẻ. */
  price: number | null
  reason: string | null
}

/**
 * Chế độ BE: dòng gợi ý từ `/order/pos-products` (giá chung + tồn bán được từng đơn vị).
 * Lấy đơn vị mặc định của danh mục; id đơn vị BE = id quy đổi FE.
 */
export function toBeSearchRow(product: BePosProduct, drug: DrugWithUnits): PosSearchRow {
  const convId = drug.conversions.find((c) => c.unitId === defaultSaleUnitId(drug))?.id
  const unit = product.units.find((u) => u.id === convId) ?? product.units[0]
  const unitId = unit && drug.conversions.find((c) => c.id === unit.id)?.unitId
  const stock = unit?.sellableQuantity ?? 0
  return {
    drug,
    unitId,
    stock,
    price: unit?.salePrice ?? null,
    reason: !unitId ? 'Hàng chưa có đơn vị bán lẻ' : stock < 1 ? 'Hết hàng (chỉ tính lô còn hạn)' : null,
  }
}

/** Thêm 1 đơn vị của dòng gợi ý vào hoá đơn đang mở (bấm lại cùng hàng thì +1). */
export function addBeRowToCart(row: PosSearchRow): boolean {
  if (row.reason || !row.unitId) {
    toast.error(`${row.drug.name}: ${row.reason ?? 'Hàng chưa có đơn vị bán lẻ'}`)
    return false
  }
  useCartStore.getState().addLine({ drugId: row.drug.id, unitId: row.unitId, qty: 1 })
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
