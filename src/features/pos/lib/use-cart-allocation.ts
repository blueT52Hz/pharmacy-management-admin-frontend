import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AllocationPreview } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { usePreviewAllocation } from '@/api/hooks/use-sales-orders'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { getApiError } from '@/lib/get-api-error'
import { useCartStore, type CartLine } from '@/stores/cart-store'

const PREVIEW_DEBOUNCE_MS = 400

/** Chỉ những trường quyết định lô xuất; đổi "Mua cho", ghi chú, giá sửa tay không cần tính lại. */
const allocationKey = (lines: CartLine[]) =>
  JSON.stringify(lines.map(({ drugId, unitId, qty }) => ({ drugId, unitId, qty })))

interface PreviewResult {
  /** Mảng dòng gửi đi mà kết quả này tính cho — so bằng tham chiếu để biết còn mới không. */
  forLines: CartLine[]
  branchId: string
  data: AllocationPreview[]
}

/**
 * Xem trước FEFO cho giỏ hiện tại, debounce 400ms.
 *
 * `previews` CHỈ có giá trị khi kết quả khớp đúng giỏ hiện tại. Đang chờ debounce
 * hoặc đang gọi thì `isReady` = false — màn hình dùng nó để chặn "Hoàn tất",
 * tránh bán theo con số lô/tồn của lần gõ trước.
 *
 * `refresh()`: xem trước lại cho giỏ hiện tại khi biết tồn đã đổi (BE báo thiếu hàng lúc lập đơn) — bỏ kết quả cũ
 * ngay để không còn hiện "đủ hàng" trong lúc chờ.
 */
export function useCartAllocation(branchId: string | null, enabled: boolean) {
  const lineKey = allocationKey(useCartStore((s) => s.lines))
  // Chỉ đổi tham chiếu khi trường ảnh hưởng đến lô đổi.
  const lines = useMemo(() => JSON.parse(lineKey) as CartLine[], [lineKey])
  const priceBookId = useCartStore((s) => s.priceBookId)
  const debouncedLines = useDebouncedValue(lines, PREVIEW_DEBOUNCE_MS)
  const { mutate } = usePreviewAllocation()
  const [result, setResult] = useState<PreviewResult | null>(null)
  const [failure, setFailure] = useState<{ forLines: CartLine[]; message: string } | null>(
    null
  )
  const [refreshNonce, setRefreshNonce] = useState(0)
  const refresh = useCallback(() => {
    setResult(null)
    setRefreshNonce((n) => n + 1)
  }, [])

  // BE: `POST /order/preview-allocation` (chỉ đọc). Lỗi xem trước KHÔNG chặn Hoàn tất ở BE — BE tự chọn lô lúc lập đơn.
  const beMode = isRealDomain('sales-order')

  useEffect(() => {
    if (!enabled || !branchId || debouncedLines.length === 0) return
    mutate(
      // BE: gửi bảng giá để preview trả bookPrice/outOfBook (BLOCK ngoài bảng → 1803, không chặn Hoàn tất vì giỏ đã khoá).
      { branchId, lines: debouncedLines, priceBookId: beMode ? priceBookId : undefined },
      {
        onSuccess: (data) => {
          setFailure(null)
          setResult({ forLines: debouncedLines, branchId, data })
        },
        onError: (error) => {
          setResult(null)
          setFailure({
            forLines: debouncedLines,
            message: getApiError(error)?.message ?? 'Không xem trước được lô xuất',
          })
        },
      }
    )
  }, [debouncedLines, branchId, enabled, mutate, beMode, priceBookId, refreshNonce])

  const fresh = result && result.forLines === lines && result.branchId === branchId
  const failed = failure && failure.forLines === lines ? failure.message : null

  // BE: preview chỉ để hiển thị; lỗi gọi preview (mạng…) không chặn — BE kiểm tồn khi lập đơn.
  if (beMode && failed) return { previews: null, isReady: true, error: null, refresh }

  return {
    previews: fresh ? result.data : null,
    isReady: Boolean(fresh),
    error: failed,
    refresh,
  }
}
