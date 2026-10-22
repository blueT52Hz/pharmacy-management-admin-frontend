import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import type { BatchStatus, StockBatchRow } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** Callback mở dialog — stock-table giữ state các dialog. */
export interface BatchActionHandlers {
  onDetail: (row: StockBatchRow) => void
  /** `target` = trạng thái đích gợi ý sẵn trong dialog. */
  onStatus: (row: StockBatchRow, target: BatchStatus) => void
  onRecall: (row: StockBatchRow) => void
}

/** Menu thao tác dòng lô: Chi tiết luôn có; các thao tác khoá/thu hồi ẩn khi thiếu `stock-batch:block`. */
export function StockBatchRowActions({
  row,
  onDetail,
  onStatus,
  onRecall,
}: { row: StockBatchRow } & BatchActionHandlers) {
  const canBlock = useCan('stock-batch:block')
  const status = row.be?.status ?? 'AVAILABLE'
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' className='data-[state=open]:bg-muted size-8 p-0'>
          <DotsHorizontalIcon className='h-4 w-4' />
          <span className='sr-only'>Mở menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-48'>
        <DropdownMenuItem onClick={() => onDetail(row)}>Chi tiết</DropdownMenuItem>
        {canBlock && (
          <>
            <DropdownMenuSeparator />
            {status !== 'QUARANTINE' && (
              <DropdownMenuItem onClick={() => onStatus(row, 'QUARANTINE')}>Cách ly</DropdownMenuItem>
            )}
            {status !== 'RECALLED' && (
              <DropdownMenuItem
                className='text-destructive focus:text-destructive'
                onClick={() => onStatus(row, 'RECALLED')}
              >
                Thu hồi
              </DropdownMenuItem>
            )}
            {status !== 'AVAILABLE' && (
              <DropdownMenuItem onClick={() => onStatus(row, 'AVAILABLE')}>Mở khoá</DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onRecall(row)}>Thu hồi theo số lô…</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
