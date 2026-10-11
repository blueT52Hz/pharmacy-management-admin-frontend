import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type Row } from '@tanstack/react-table'
import type { GoodsReceiptWithLines } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useGoodsReceiptsContext } from './goods-receipts-provider'

type Props = { row: Row<GoodsReceiptWithLines> }

export function DataTableRowActions({ row }: Props) {
  const receipt = row.original
  const { setOpen, setCurrentRow } = useGoodsReceiptsContext()
  const canWrite = useCan('goods_receipt:write')

  // Phiếu đã xác nhận đã sinh movement: không sửa, không huỷ — chỉ xem.
  // Dược sĩ chỉ đọc nên cũng chỉ có "Xem chi tiết".
  const canModify = canWrite && receipt.status === 'draft'

  const run = (type: 'view' | 'update' | 'confirm' | 'cancel') => {
    setCurrentRow(receipt)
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
        {canModify ? (
          <>
            <DropdownMenuItem onClick={() => run('update')}>Sửa</DropdownMenuItem>
            <DropdownMenuItem onClick={() => run('confirm')}>
              Xác nhận
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant='destructive' onClick={() => run('cancel')}>
              Huỷ phiếu
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem onClick={() => run('view')}>
            Xem chi tiết
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
