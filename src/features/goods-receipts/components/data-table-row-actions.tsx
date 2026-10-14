import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { Link } from '@tanstack/react-router'
import { type Row } from '@tanstack/react-table'
import type { GoodsReceiptWithLines } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

type Props = { row: Row<GoodsReceiptWithLines> }

/** Tạm thời (Phần A): mở màn phiếu; Phần B thay bằng panel chi tiết mở rộng. */
export function DataTableRowActions({ row }: Props) {
  const receipt = row.original
  const canWrite = useCan('goods_receipt:write')
  const editable = canWrite && receipt.status === 'draft'
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' className='flex h-8 w-8 p-0 data-[state=open]:bg-muted'>
          <DotsHorizontalIcon className='h-4 w-4' />
          <span className='sr-only'>Mở menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-48'>
        <DropdownMenuItem asChild>
          <Link to='/goods-receipts/$id' params={{ id: receipt.id }}>{editable ? 'Mở phiếu' : 'Xem chi tiết'}</Link>
        </DropdownMenuItem>
        {canWrite && (
          <DropdownMenuItem asChild>
            <Link to='/goods-receipts/new' search={{ copyFrom: receipt.id }}>Sao chép</Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
