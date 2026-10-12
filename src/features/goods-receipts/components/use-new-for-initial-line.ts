import { useEffect, useRef } from 'react'
import type { DrugListItem } from '@/api/contract'
import { emptyLine, type LineDraft } from './goods-receipt-line-rules'

/**
 * Form tạo phiếu mở từ "Nhập hàng": khi danh sách hàng đã tải, thay dòng trống
 * bằng 1 dòng của hàng đó, đơn vị gốc. Chỉ áp 1 lần cho mỗi drugId.
 * Hàng không có / ngừng kinh doanh (sau khi danh sách đã tải) → gọi onMissing.
 */
export function useNewForInitialLine({ open, drugId, drugs, loaded, setLines, onMissing }: {
  open: boolean
  drugId?: string
  drugs: DrugListItem[]
  /** Danh sách hàng đã tải xong (phân biệt "chưa tải" với "không tồn tại"). */
  loaded: boolean
  setLines: (lines: LineDraft[]) => void
  onMissing?: () => void
}) {
  const applied = useRef<string | null>(null)
  useEffect(() => {
    if (!open || !drugId || !loaded || applied.current === drugId) return
    applied.current = drugId
    const drug = drugs.find((d) => d.id === drugId)
    if (!drug || drug.status !== 'active') {
      onMissing?.()
      return
    }
    setLines([{ ...emptyLine(), drugId: drug.id, unitId: drug.baseUnitId }])
  }, [open, drugId, drugs, loaded, setLines, onMissing])
}
