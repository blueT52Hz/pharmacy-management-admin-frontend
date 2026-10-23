import { createContext, useContext, useState, type ReactNode } from 'react'
import type { BatchStatus } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import type { ExpiryStatus } from '@/lib/expiry'
import type { DocDateFilterValue } from '@/components/stock-doc/doc-date-filter-section'

/** Ba cách xem của trang tồn kho; mock toàn phần chỉ có 'batches'. */
export type StockView = 'batches' | 'products' | 'ledger'

/**
 * Bộ lọc của trang tồn kho. Giữ trong state (không lên URL) vì bảng Theo lô lọc ở client và route
 * không có validateSearch. Ô tìm dùng chung cho Theo lô và Theo hàng — đổi tab vẫn giữ từ khoá.
 */
export type StockFilters = {
  view: StockView
  q: string
  expiry: ExpiryStatus[]
  batchStatus: BatchStatus[]
  /** BE: gồm cả lô đã về 0 (mặc định chỉ lô còn tồn). */
  includeEmpty: boolean
  /** Sổ kho: enum loại BE, '' = tất cả. */
  ledgerType: string
  ledgerDate: DocDateFilterValue
}

const DEFAULTS: StockFilters = {
  view: 'batches',
  q: '',
  expiry: [],
  batchStatus: [],
  includeEmpty: false,
  ledgerType: '',
  ledgerDate: {},
}

type Ctx = {
  filters: StockFilters
  /** true khi `stock` chạy BE thật: có 3 cách xem, lọc trạng thái lô, thao tác lô. */
  beMode: boolean
  patch: (next: Partial<StockFilters>) => void
  /** Bỏ lọc của cách xem hiện tại (giữ ô tìm như các trang phiếu). */
  reset: () => void
  /** Số mục lọc đang bật ở cột lọc trái của cách xem hiện tại. */
  activeCount: number
}

const StockFiltersContext = createContext<Ctx | null>(null)

export function StockFiltersProvider({ children }: { children: ReactNode }) {
  const beMode = isRealDomain('stock')
  const [filters, setFilters] = useState(DEFAULTS)
  const patch = (next: Partial<StockFilters>) => setFilters((prev) => ({ ...prev, ...next }))

  const { view } = filters
  const reset = () =>
    patch(
      view === 'ledger'
        ? { ledgerType: '', ledgerDate: {} }
        : { expiry: [], batchStatus: [], includeEmpty: false }
    )
  const activeCount =
    view === 'ledger'
      ? [filters.ledgerType, filters.ledgerDate.period || filters.ledgerDate.from || filters.ledgerDate.to].filter(Boolean).length
      : view === 'batches'
        ? [filters.expiry.length, filters.batchStatus.length, filters.includeEmpty].filter(Boolean).length
        : 0

  return (
    <StockFiltersContext.Provider value={{ filters, beMode, patch, reset, activeCount }}>
      {children}
    </StockFiltersContext.Provider>
  )
}

export function useStockFilters() {
  const ctx = useContext(StockFiltersContext)
  if (!ctx) throw new Error('useStockFilters phải nằm trong StockFiltersProvider')
  return ctx
}
