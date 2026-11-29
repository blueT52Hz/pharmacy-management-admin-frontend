import { Plus } from 'lucide-react'
import { canDraft } from '@/lib/transfer-permissions'
import { useSession } from '@/hooks/use-can'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { useTransfersContext } from './transfers-provider'

export function TransfersPrimaryButtons() {
  const { setOpen } = useTransfersContext()
  const session = useSession()
  const branchId = useBranchStore((s) => s.selectedBranchId)

  // Ẩn nếu không được tạo nháp từ chi nhánh đang chọn (cùng luật với handler).
  if (!session || !branchId || !canDraft(session, { fromBranchId: branchId })) return null

  return (
    <Button data-tour='stock-transfers-create' className='space-x-1' onClick={() => setOpen('create')}>
      <span>Tạo phiếu điều chuyển</span> <Plus size={18} />
    </Button>
  )
}
