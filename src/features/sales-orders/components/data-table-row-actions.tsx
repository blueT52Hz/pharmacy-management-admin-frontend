import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type Row } from '@tanstack/react-table'
import { Eye, Trash2 } from 'lucide-react'
import { DQG_LOCKED_TOOLTIP, isDqgLocked, type SalesOrderDetail } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useCan, useCanAccessAllBranches } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useCanHandleOrder } from '../order-ownership'
import { rowMenuItems } from '../row-menu-items'
import { VOID_TOO_OLD_HINT, voidAccess } from '../void-eligibility'
import { useSalesOrdersContext } from './sales-orders-provider'

type Props = { row: Row<SalesOrderDetail> }

export function DataTableRowActions({ row }: Props) {
  const order = row.original
  const { setOpen, setCurrentRow } = useSalesOrdersContext()
  const be = isRealDomain('sales-order')
  // BE: "Hoàn tất" = thu tiền → quyền order:pay (R16); mock giữ order:create.
  const canSell = useCan(be ? 'order:pay' : 'order:create')
  // BE 19/11 (M3): huỷ đơn chờ thu = order:cancel; huỷ hoá đơn đã thu (hoàn tiền) = order:void (ADMIN + PM).
  const canCancel = useCan('order:cancel')
  // BE 20/11: đơn chờ của người khác chỉ quản lý (order:handle-others) mới thu / huỷ được.
  const mine = useCanHandleOrder()(order)
  const canVoid = useCan(be ? 'order:void' : 'order:cancel')
  const allBranches = useCanAccessAllBranches()
  const voidState = voidAccess({ canVoid, allBranches, soldAt: order.soldAt })

  const run = (type: 'view' | 'void' | 'complete' | 'cancel-draft') => {
    setCurrentRow(order)
    setOpen(type)
  }

  const items = rowMenuItems({ status: order.status, canSell, canCancel, mine, voidState })

  // Chỉ còn mục huỷ hoá đơn (đơn hoàn tất) -> nút thùng rác; đơn nháp còn Hoàn tất/Huỷ -> giữ menu "...".
  const onlyVoid = items.voidItem && !items.complete && !items.cancel
  const voidBlockedHint = isDqgLocked(order)
    ? DQG_LOCKED_TOOLTIP
    : voidState === 'too-old'
      ? VOID_TOO_OLD_HINT
      : null

  return (
    <div data-tour='sales-orders-row-actions' className='flex items-center justify-end gap-1'>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='size-8'
            aria-label='Xem chi tiết'
            onClick={() => run('view')}
          >
            <Eye className='size-4' />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Xem chi tiết</TooltipContent>
      </Tooltip>
      {/* Hoá đơn hoàn tất chỉ có mục huỷ: nút thùng rác bấm 1 lần mở hộp xác nhận. */}
      {onlyVoid && (
        <Tooltip>
          <TooltipTrigger asChild>
            {/* span để tooltip vẫn hiện khi nút bị disabled */}
            <span tabIndex={voidBlockedHint ? 0 : undefined} aria-label={voidBlockedHint ? `Huỷ hoá đơn - ${voidBlockedHint}` : undefined}>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='hover:text-destructive size-8'
                aria-label='Huỷ hoá đơn'
                disabled={!!voidBlockedHint}
                onClick={() => run('void')}
              >
                <Trash2 className='size-4' />
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent>{voidBlockedHint ?? 'Huỷ hoá đơn'}</TooltipContent>
        </Tooltip>
      )}
      {/* Không còn mục nào thì không render nút "..." (tránh menu rỗng). */}
      {items.any && !onlyVoid && (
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
            {/* Nháp: hoá đơn bị bỏ lại do lỗi lúc checkout, hoàn tất lại ở đây. */}
            {items.complete && (
              <DropdownMenuItem onClick={() => run('complete')}>
                Hoàn tất
              </DropdownMenuItem>
            )}
            {items.cancel && (
              <>
                {items.complete && <DropdownMenuSeparator />}
                <DropdownMenuItem variant='destructive' onClick={() => run('cancel-draft')}>
                  {be ? 'Huỷ đơn' : 'Huỷ nháp'}
                </DropdownMenuItem>
              </>
            )}
            {items.voidItem && (
              <>
                {(items.complete || items.cancel) && <DropdownMenuSeparator />}
                {isDqgLocked(order) ? (
                  <DropdownMenuItem disabled className='flex-col items-start gap-0.5 whitespace-normal' title={DQG_LOCKED_TOOLTIP}>
                    <span>Huỷ hoá đơn</span>
                    <span className='text-muted-foreground text-xs'>Đã gửi CSDL Dược</span>
                  </DropdownMenuItem>
                ) : voidState === 'too-old' ? (
                  <DropdownMenuItem disabled className='flex-col items-start gap-0.5' title={VOID_TOO_OLD_HINT}>
                    <span>Huỷ hoá đơn</span>
                    <span className='text-muted-foreground text-xs'>{VOID_TOO_OLD_HINT}</span>
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem variant='destructive' onClick={() => run('void')}>
                    Huỷ hoá đơn
                  </DropdownMenuItem>
                )}
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {/* Không có nút thứ hai (đơn đã huỷ, không quyền): giữ chỗ để nút mắt thẳng hàng giữa các dòng. */}
      {!onlyVoid && !items.any && <span aria-hidden className='size-8 shrink-0' />}
    </div>
  )
}
