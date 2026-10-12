import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { useGoodsReceiptsContext } from './goods-receipts-provider'

export function GoodsReceiptsPrimaryButtons() {
  const { setOpen, setNewForDrugId } = useGoodsReceiptsContext()
  const canWrite = useCan('goods_receipt:write')

  // Không có quyền ghi thì chỉ xem phiếu nhập.
  if (!canWrite) return null

  return (
    <div className='flex gap-2'>
      <Button
        className='space-x-1'
        onClick={() => {
          setNewForDrugId(null)
          setOpen('create')
        }}
      >
        <span>Tạo phiếu nhập</span> <Plus size={18} />
      </Button>
    </div>
  )
}
