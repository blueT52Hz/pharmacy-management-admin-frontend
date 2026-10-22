import { useMemo } from 'react'
import { BATCH_STATUS_LABELS } from '@/api/contract'
import { useStockScreenRows } from '@/api/hooks/use-stock-batches'
import { isRealDomain } from '@/api/real-domains'

/**
 * Chế độ BE: xuất huỷ được chọn cả lô khoá/thu hồi (Ruling Q5) nên gắn nhãn trạng thái vào số lô để người dùng
 * thấy. Bảng lô (disposal-editor-table) chỉ in số lô → nhãn đi kèm số lô. Dùng chung cache `/stock/batches` với
 * `useDocStockRows` (cùng key, không thêm request). Mock: trả số lô nguyên.
 */
export function useBlockedLotLabel(branchId: string | null | undefined) {
  const real = isRealDomain('disposal')
  const { data } = useStockScreenRows({ branchId: real ? branchId : null, inStockOnly: true })
  const statusLabel = useMemo(() => {
    const m = new Map<string, string>()
    for (const r of data ?? []) if (r.be && r.be.status !== 'AVAILABLE') m.set(r.lot.id, BATCH_STATUS_LABELS[r.be.status])
    return m
  }, [data])
  return (lotId: string, lotNumber: string) => (statusLabel.has(lotId) ? `${lotNumber} · ${statusLabel.get(lotId)}` : lotNumber)
}
