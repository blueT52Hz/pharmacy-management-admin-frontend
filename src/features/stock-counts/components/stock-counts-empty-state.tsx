import { DocListEmptyState } from '@/components/stock-doc/doc-list-empty-state'
import { useStockCountsSearch } from './use-stock-counts-search'

/** Ô trống của danh sách phiếu kiểm kho. */
export function StockCountsEmptyState() {
  const { search, patch } = useStockCountsSearch()
  return <DocListEmptyState value={search} onWiden={(period) => patch({ period })} />
}
