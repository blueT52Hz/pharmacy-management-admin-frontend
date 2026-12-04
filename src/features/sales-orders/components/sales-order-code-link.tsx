import type { SalesOrderDetail } from '@/api/contract'
import { useSalesOrdersContext } from './sales-orders-provider'

/** Mã hoá đơn dạng link, bấm mở chi tiết (giống nút Eye). */
export function SalesOrderCodeLink({ order }: { order: SalesOrderDetail }) {
  const { setOpen, setCurrentRow } = useSalesOrdersContext()
  return (
    <button
      type='button'
      className='text-primary font-mono text-sm hover:underline'
      onClick={() => {
        setCurrentRow(order)
        setOpen('view')
      }}
    >
      {order.code}
    </button>
  )
}
