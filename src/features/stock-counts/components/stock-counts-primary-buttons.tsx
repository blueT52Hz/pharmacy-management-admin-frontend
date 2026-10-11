import { Plus } from 'lucide-react'
import { canCount } from '@/lib/stock-count-permissions'
import { useSession } from '@/hooks/use-can'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { useStockCountsContext } from './stock-counts-provider'

export function StockCountsPrimaryButtons() {
  const { setOpen } = useStockCountsContext()
  const session = useSession()
  const branchId = useBranchStore((s) => s.selectedBranchId)

  // Cùng luật với handler: không có stock_count:count thì không tạo phiếu kiểm kê.
  if (!session || !branchId || !canCount(session, { branchId })) return null

  return (
    <Button className='space-x-1' onClick={() => setOpen('create')}>
      <span>Tạo phiếu kiểm kê</span> <Plus size={18} />
    </Button>
  )
}
