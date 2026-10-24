import { useQuery } from '@tanstack/react-query'
import type { BePosProduct } from '@/api/adapters/be-pos-product-adapter'
import { bePosProducts } from './orders-be-api'

/**
 * Tra hàng POS chế độ BE (`GET /order/pos-products`). Chỉ gọi khi `enabled` (caller bật theo
 * `isRealDomain('sales-order')`). Key `['pos-products', branchId, search, priceBookId]` — invalidate sau tạo/thu/huỷ đơn.
 * `priceBookId`: bảng giá đang chọn → mỗi đơn vị trả thêm `bookPrice` / `outOfBook`.
 */
export function usePosProducts({
  branchId,
  search,
  priceBookId,
  enabled = true,
}: {
  branchId: string | null | undefined
  search: string
  priceBookId?: string
  enabled?: boolean
}) {
  return useQuery<BePosProduct[]>({
    queryKey: ['pos-products', branchId, search, priceBookId ?? null],
    enabled: enabled && Boolean(branchId),
    placeholderData: (prev) => prev,
    queryFn: async () => (await bePosProducts({ branchId: branchId!, search, priceBookId, limit: 20 })).items,
  })
}

/** Quét mã: tra đúng mã SP/đơn vị; có hit → `matchedUnitId` cho biết đơn vị khớp. Không hit → null. */
export async function lookupPosBarcode(
  branchId: string,
  barcode: string,
  priceBookId?: string
): Promise<BePosProduct | null> {
  const code = barcode.trim()
  if (!code) return null
  const { items } = await bePosProducts({ branchId, barcode: code, priceBookId, limit: 1 })
  return items[0] ?? null
}
