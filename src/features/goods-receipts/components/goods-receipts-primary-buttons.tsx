import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'

export function GoodsReceiptsPrimaryButtons() {
  const canWrite = useCan('goods_receipt:write')
  if (!canWrite) return null
  return (
    <Button asChild className='space-x-1'>
      <Link to='/goods-receipts/new'><Plus size={18} /> <span>Nhập hàng</span></Link>
    </Button>
  )
}
