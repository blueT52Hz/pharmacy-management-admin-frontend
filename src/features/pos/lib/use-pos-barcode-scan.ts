import { useCallback } from 'react'
import { toast } from 'sonner'
import type { DrugWithUnits } from '@/api/contract'
import { lookupPosBarcode } from '@/api/hooks/use-pos-products'
import { getApiError } from '@/lib/get-api-error'
import { useCartStore } from '@/stores/cart-store'

type Params = {
  branchId: string | null | undefined
  drugById: Map<string, DrugWithUnits>
  /** Gọi sau khi thêm xong để xoá ô tìm. */
  onScanned: () => void
}

const BARCODE_PATTERN = /^\d{8,14}$/

/**
 * Quét mã vạch ở chế độ BE (R4): Enter trong ô tìm → `GET /order/pos-products?barcode=` →
 * `matchedUnitId` → thêm 1 đơn vị đó vào giỏ. Không khớp / hết hàng → toast, không thêm.
 * Trả về handler gắn vào `onKeyDown` của ô tìm.
 */
export function usePosBarcodeScan({ branchId, drugById, onScanned }: Params) {
  const addLine = useCartStore((s) => s.addLine)

  return useCallback(
    async (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== 'Enter' || !branchId) return
      const code = e.currentTarget.value.trim()
      // Chỉ chuỗi giống mã vạch (số, 8–14 ký tự) mới tra BE; còn lại là gõ tên → giữ kết quả tìm thường, im lặng.
      if (!BARCODE_PATTERN.test(code)) return
      e.preventDefault()
      try {
        const hit = await lookupPosBarcode(branchId, code)
        const unit = hit?.units.find((u) => u.id === hit.matchedUnitId)
        if (!hit || !unit) return
        if (unit.sellableQuantity < 1) {
          toast.error(`${hit.name} (${unit.unitName}) đã hết hàng`)
          return
        }
        // id đơn vị BE = id quy đổi FE → tra unitId của giỏ.
        const unitId = drugById.get(hit.id)?.conversions.find((c) => c.id === unit.id)?.unitId
        if (!unitId) {
          toast.error(`${hit.name} chưa có trong danh mục thuốc của máy`)
          return
        }
        addLine({ drugId: hit.id, unitId, qty: 1 })
        toast.success(`Đã thêm 1 ${unit.unitName.toLowerCase()} ${hit.name}`)
        onScanned()
      } catch (err) {
        toast.error(getApiError(err)?.message ?? 'Không tra được mã vạch')
      }
    },
    [branchId, drugById, addLine, onScanned]
  )
}
