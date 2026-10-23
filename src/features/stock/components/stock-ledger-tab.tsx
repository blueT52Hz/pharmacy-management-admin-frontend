import { datePresetRange } from '@/lib/date-presets'
import { useBranchStore } from '@/stores/branch-store'
import { isCustomDateRange } from '@/components/stock-doc/doc-date-filter-section'
import { StockMovementsList } from '@/components/stock-ledger/stock-movements-list'
import { useStockFilters } from './stock-filters-context'
import { StockToolbar } from './stock-toolbar'

/**
 * Tab "Sổ kho" (chỉ chế độ BE): loại + thời gian lấy từ cột lọc trái rồi giao cho `StockMovementsList`.
 * Bộ lọc/chi nhánh nằm trong query key của danh sách → đổi là reset về trang đầu. Mặc định toàn thời gian.
 */
export function StockLedgerTab() {
  const { filters } = useStockFilters()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const d = filters.ledgerDate
  const range: { from?: string; to?: string } = isCustomDateRange(d) ? { from: d.from, to: d.to } : d.period ? datePresetRange(d.period) : {}

  return (
    <div className='flex min-h-0 min-w-0 flex-1 flex-col gap-3'>
      <StockToolbar />
      <StockMovementsList
        fill
        branchId={branchId}
        type={filters.ledgerType || undefined}
        fromDate={range.from}
        toDate={range.to}
      />
    </div>
  )
}
