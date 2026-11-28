import { useMemo } from 'react'
import type { StockBatchRow, StockRow } from '@/api/contract'
import { isRealDomain, type MockDomain } from '@/api/real-domains'
import { useStock } from './use-stock'
import { useStockScreenRows } from './use-stock-batches'

/**
 * Nguồn lô cho form phiếu kho (kiểm kê, xuất huỷ, trả NCC, xuất nội bộ, điều chuyển) — design Phần C.
 * - Domain `domain` KHÔNG thật → `useStock` (store mock) như cũ, `costs` undefined (caller giữ nguồn giá mock).
 * - Domain thật → lô BE từ `useStockScreenRows` (cache theo chi nhánh, đợt 5): `lot.id` = id lô BE
 *   (`be.batchId`) nên `lines[].lotId` gửi thẳng làm `batchId`. Ô tìm thuốc vẫn dùng `useStock` (chỉ gợi ý tồn).
 */

export interface UseDocStockRowsParams {
  branchId: string | null | undefined
  domain: MockDomain
  /** `onHand` = tồn sổ sách (kiểm kê); `available` = tồn trừ phần giữ (xuất/trả/chuyển). */
  basis: 'onHand' | 'available'
  /** Có hiện lô khoá/thu hồi (≠ AVAILABLE) hay không. */
  includeBlocked: boolean
  drugId?: string
  /**
   * Giữ cả lô tồn 0 (kiểm kê: đếm ra hàng mà sổ ghi 0). Mặc định false = bỏ lô ≤0 như các phiếu xuất/trả/chuyển.
   * BE: gọi `/stock/batches` với `inStockOnly=false`. Mock: store chỉ có lô còn tồn nên hành vi không đổi.
   */
  includeZero?: boolean
}

export interface DocStockRows {
  data: StockRow[]
  /** Giá vốn / đơn vị gốc theo thuốc = bình quân `importPrice` có trọng số tồn của các lô BE. Mock: undefined. */
  costs?: Record<string, number>
  isLoading: boolean
}

export function useDocStockRows(p: UseDocStockRowsParams): DocStockRows {
  const real = isRealDomain(p.domain)
  // Hai hook luôn được gọi; nhánh không dùng nhận branchId null → `enabled: false`.
  const mock = useStock({ branchId: real ? null : p.branchId, drugId: p.drugId })
  const be = useStockScreenRows({ branchId: real ? p.branchId : null, inStockOnly: !p.includeZero })

  const beResult = useMemo(() => {
    if (!real) return undefined
    return toDocRows(be.data ?? [], p)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [real, be.data, p.basis, p.includeBlocked, p.drugId, p.includeZero])

  if (!real) return { data: mock.data ?? [], isLoading: mock.isLoading }
  return { data: beResult!.data, costs: beResult!.costs, isLoading: be.isLoading }
}

/** Lọc + quy đổi lô BE sang `StockRow` theo `basis`; bỏ dòng ≤0 (trừ khi `includeZero`). Tồn khả dụng lô khoá = onHand − giữ (BE vẫn cho điều chỉnh). */
export function toDocRows(rows: StockBatchRow[], p: Pick<UseDocStockRowsParams, 'basis' | 'includeBlocked' | 'drugId' | 'includeZero'>) {
  const data: StockRow[] = []
  const cost = new Map<string, { value: number; qty: number }>()
  for (const r of rows) {
    if (p.drugId && r.drugId !== p.drugId) continue
    if (!p.includeBlocked && r.be && r.be.status !== 'AVAILABLE') continue
    const qty = p.basis === 'onHand' ? r.qtyOnHand : Math.max(r.qtyOnHand - (r.be?.reservedQty ?? 0), 0)
    if (qty <= 0 && !p.includeZero) continue
    const { be: _be, ...row } = r
    data.push({ ...row, qtyOnHand: qty })
    // Giá nhập null (không có quyền xem giá) → không tính giá vốn; màn lập phiếu vốn chỉ dành cho người có quyền.
    if (r.be && r.be.importPrice !== null) {
      const acc = cost.get(r.drugId) ?? { value: 0, qty: 0 }
      acc.value += r.be.importPrice * r.qtyOnHand
      acc.qty += r.qtyOnHand
      cost.set(r.drugId, acc)
    }
  }
  const costs: Record<string, number> = {}
  cost.forEach((c, drugId) => { costs[drugId] = c.qty > 0 ? Math.round(c.value / c.qty) : 0 })
  return { data, costs }
}
