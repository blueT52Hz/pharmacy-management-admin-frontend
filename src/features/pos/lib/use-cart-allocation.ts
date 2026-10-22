import { useEffect, useState } from 'react'
import type { AllocationPreview } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { usePreviewAllocation } from '@/api/hooks/use-sales-orders'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { getApiError } from '@/lib/get-api-error'
import { useCartStore, type CartLine } from '@/stores/cart-store'

const PREVIEW_DEBOUNCE_MS = 400

interface PreviewResult {
  /** Mảng dòng giỏ mà kết quả này tính cho — so bằng tham chiếu để biết còn mới không. */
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
 */
export function useCartAllocation(branchId: string | null, enabled: boolean) {
  const lines = useCartStore((s) => s.lines)
  const debouncedLines = useDebouncedValue(lines, PREVIEW_DEBOUNCE_MS)
  const { mutate } = usePreviewAllocation()
  const [result, setResult] = useState<PreviewResult | null>(null)
  const [failure, setFailure] = useState<{ forLines: CartLine[]; message: string } | null>(
    null
  )

  // Chế độ BE (Ruling 1): BE chưa có preview FEFO → không gọi; dòng giỏ hiện BeMissing.
  const beMode = isRealDomain('sales-order')

  useEffect(() => {
    if (beMode || !enabled || !branchId || debouncedLines.length === 0) return
    mutate(
      { branchId, lines: debouncedLines },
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
  }, [beMode, debouncedLines, branchId, enabled, mutate])

  const fresh = result && result.forLines === lines && result.branchId === branchId
  const failed = failure && failure.forLines === lines ? failure.message : null

  // BE: không có preview nhưng cũng không chờ → isReady true để không chặn nút Hoàn tất.
  if (beMode) return { previews: null, isReady: true, error: null }

  return {
    previews: fresh ? result.data : null,
    isReady: Boolean(fresh),
    error: failed,
  }
}
