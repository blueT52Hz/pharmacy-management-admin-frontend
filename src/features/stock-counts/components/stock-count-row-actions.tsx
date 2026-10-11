import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import type { StockCountDetail } from '@/api/contract'
import { canCompleteCount, canCount } from '@/lib/stock-count-permissions'
import { useSession } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useStockCountsContext, type StockCountsDialogType } from './stock-counts-provider'

type Action = { type: StockCountsDialogType; label: string }

/**
 * Menu theo trạng thái. Quyền đọc từ @/lib/stock-count-permissions — CÙNG hàm
 * handler dùng để trả 403. "Hoàn tất" chỉ hiện với người có stock_count:complete.
 */
export function StockCountRowActions({ count }: { count: StockCountDetail }) {
  const session = useSession()
  const { setOpen, setCurrentRow } = useStockCountsContext()
  if (!session) return null

  const actions: Action[] = []
  if (count.status === 'draft' && canCount(session, count)) {
    actions.push({ type: 'start', label: 'Bắt đầu kiểm' })
  }
  if (count.status === 'counting') {
    if (canCount(session, count)) actions.push({ type: 'entry', label: 'Nhập số đếm' })
    if (canCompleteCount(session, count)) actions.push({ type: 'complete', label: 'Hoàn tất' })
  }
  if (count.status === 'completed') actions.push({ type: 'view', label: 'Xem kết quả' })

  const canCancel =
    (count.status === 'draft' || count.status === 'counting') && canCount(session, count)

  if (actions.length === 0 && !canCancel) return null

  const run = (type: StockCountsDialogType) => {
    setCurrentRow(count)
    setOpen(type)
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' className='flex h-8 w-8 p-0 data-[state=open]:bg-muted'>
          <DotsHorizontalIcon className='h-4 w-4' />
          <span className='sr-only'>Mở menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-44'>
        {actions.map((a) => (
          <DropdownMenuItem key={a.type} onClick={() => run(a.type)}>
            {a.label}
          </DropdownMenuItem>
        ))}
        {canCancel && (
          <>
            {actions.length > 0 && <DropdownMenuSeparator />}
            <DropdownMenuItem variant='destructive' onClick={() => run('cancel')}>
              Huỷ phiếu
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
