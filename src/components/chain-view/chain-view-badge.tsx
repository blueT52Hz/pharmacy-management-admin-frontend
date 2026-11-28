import { Network } from 'lucide-react'
import { useWorkingBranches } from '@/api/hooks/use-branches'
import { useChainViewActive } from '@/stores/branch-store'

/** Nhãn "Toàn chuỗi" nổi rõ ở thanh trên (Header) — luôn biết đang xem dữ liệu mọi chi nhánh. */
export function ChainViewBadge() {
  // Chỉ đọc danh sách chi nhánh khi đang Toàn chuỗi: Header render ở mọi màn (kể cả test không có QueryClient).
  return useChainViewActive() ? <ChainViewBadgeInner /> : null
}

function ChainViewBadgeInner() {
  const { branches } = useWorkingBranches()
  return (
    <span
      className='inline-flex shrink-0 items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/15 px-2 py-1 text-xs font-semibold text-amber-700 dark:text-amber-400'
      title='Đang xem dữ liệu mọi chi nhánh — màn ghi dữ liệu yêu cầu chọn chi nhánh'
      data-testid='chain-view-badge'
    >
      <Network className='size-3.5' />
      Toàn chuỗi · {branches.length} chi nhánh
    </span>
  )
}
