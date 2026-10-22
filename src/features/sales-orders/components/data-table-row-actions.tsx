import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type Row } from '@tanstack/react-table'
import type { SalesOrderDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSalesOrdersContext } from './sales-orders-provider'

type Props = { row: Row<SalesOrderDetail> }

export function DataTableRowActions({ row }: Props) {
  const order = row.original
  const { setOpen, setCurrentRow } = useSalesOrdersContext()
  const be = isRealDomain('sales-order')
  // BE: "Hoàn tất" = thu tiền → quyền order:pay (R16); mock giữ order:create.
  const canSell = useCan(be ? 'order:pay' : 'order:create')
  const canCancel = useCan('order:cancel')

  const run = (type: 'view' | 'void' | 'complete' | 'cancel-draft') => {
    setCurrentRow(order)
    setOpen(type)
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          className='flex h-8 w-8 p-0 data-[state=open]:bg-muted'
        >
          <DotsHorizontalIcon className='h-4 w-4' />
          <span className='sr-only'>Mở menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-48'>
        <DropdownMenuItem onClick={() => run('view')}>
          Xem chi tiết
        </DropdownMenuItem>
        {/* Nháp: hoá đơn bị bỏ lại do lỗi lúc checkout, hoàn tất lại ở đây. */}
        {canSell && order.status === 'draft' && (
          <DropdownMenuItem onClick={() => run('complete')}>
            Hoàn tất
          </DropdownMenuItem>
        )}
        {canCancel && order.status === 'draft' && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant='destructive' onClick={() => run('cancel-draft')}>
              {be ? 'Huỷ đơn' : 'Huỷ nháp'}
            </DropdownMenuItem>
          </>
        )}
        {canCancel && order.status === 'completed' && (
          <>
            <DropdownMenuSeparator />
            {/* BE chưa có huỷ đơn đã thu tiền (1701) → khoá, không mở dialog. */}
            <DropdownMenuItem
              variant='destructive'
              disabled={be}
              title={be ? 'BE chưa hỗ trợ huỷ hoá đơn đã thu tiền' : undefined}
              onClick={() => run('void')}
            >
              Huỷ hoá đơn
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
