import { useEffect, useRef } from 'react'
import type { DrugListItem } from '@/api/contract'
import { emptyLine, type LineDraft } from './goods-receipt-line-rules'

/**
 * Form tạo phiếu mở từ "Nhập hàng": khi danh sách hàng đã tải, thay dòng trống
 * bằng mỗi hàng một dòng, đơn vị gốc. Chỉ áp 1 lần cho mỗi giá trị drugId.
 * Không hàng nào dùng được (không có / ngừng kinh doanh) → gọi onMissing.
 */
export function useNewForInitialLine({ open, drugId, drugs, loaded, setLines, onMissing }: {
  open: boolean
  /** Một id, hoặc nhiều id nối bằng dấu phẩy (Nhập hàng từ các hàng đã tick). */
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
    const picked = drugId.split(',').flatMap((id) => {
      const drug = drugs.find((d) => d.id === id)
      return drug && drug.status === 'active' ? [drug] : []
    })
    if (picked.length === 0) {
      onMissing?.()
      return
    }
    setLines(picked.map((d) => ({ ...emptyLine(), drugId: d.id, unitId: d.baseUnitId })))
  }, [open, drugId, drugs, loaded, setLines, onMissing])
}
