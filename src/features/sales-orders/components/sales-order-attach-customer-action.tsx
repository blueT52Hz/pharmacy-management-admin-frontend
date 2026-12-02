import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import type { SalesOrderDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { AttachCustomerDialog } from './attach-customer-dialog'

/**
 * Nút "Gắn khách" ở chi tiết hoá đơn: chỉ cho đơn BE chưa có khách (khách lẻ), cần `order:create` như BE.
 * Gắn xong gọi `onAttached` để đóng chi tiết (dữ liệu đơn trên màn đã cũ).
 */
export function SalesOrderAttachCustomerAction({ order, onAttached }: { order: SalesOrderDetail; onAttached: () => void }) {
  const canCreate = useCan('order:create')
  const [open, setOpen] = useState(false)
  if (!isRealDomain('sales-order') || !canCreate || order.customerName) return null

  return (
    <>
      <Button variant='outline' onClick={() => setOpen(true)}>
        <UserPlus className='me-2 size-4' /> Gắn khách
      </Button>
      <AttachCustomerDialog open={open} onOpenChange={setOpen} orderId={order.id} orderCode={order.code}
        onAttached={onAttached} />
    </>
  )
}
