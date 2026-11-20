import { useState } from 'react'
import { ClipboardList, Loader2 } from 'lucide-react'
import type { SalesOrderDetail } from '@/api/contract'
import { useBeSalesOrdersPage } from '@/api/hooks/use-sales-orders'
import { isRealDomain } from '@/api/real-domains'
import { useBranchStore } from '@/stores/branch-store'
import { formatDateTime, formatMoney } from '@/lib/format-display'
import { useCan, useSession } from '@/hooks/use-can'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { SalesOrderBePayDialog } from '@/features/sales-orders/components/sales-order-be-pay-dialog'
import { SalesOrdersBeCancelDialog } from '@/features/sales-orders/components/sales-orders-void-dialog'

/** BE 19/11 (L12): mỗi nhân viên tối đa 3 đơn chờ thu; đơn chờ quá 30 phút không ai đụng tới BE tự huỷ. */
export const MAX_PENDING_ORDERS = 3
const AUTO_CANCEL_MINUTES = 30

/** Đơn chờ thu của chính người đang đăng nhập, cũ nhất trước (sắp bị tự huỷ trước). Hàm thuần để test. */
export function myPendingOrders(
  orders: SalesOrderDetail[],
  userId: string | undefined
): SalesOrderDetail[] {
  if (!userId) return []
  return orders
    .filter((o) => o.status === 'draft' && o.createdBy === userId)
    .sort((a, b) => a.soldAt.localeCompare(b.soldAt))
}

/** Phút còn lại trước khi BE tự huỷ (tính từ lúc lập đơn). */
export function minutesLeft(createdAt: string, now = Date.now()): number {
  return Math.max(
    0,
    AUTO_CANCEL_MINUTES - Math.floor((now - Date.parse(createdAt)) / 60_000)
  )
}

/**
 * Nút "Đơn chờ thu" trên thanh POS (chỉ chế độ BE): đơn bị bỏ lại khi thu tiền lỗi / mất mạng vẫn giữ hàng — ở đây
 * thu tiền hoặc huỷ nhanh để khỏi chạm trần 3 đơn.
 */
export function PosPendingOrders() {
  const session = useSession()
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const canPay = useCan('order:pay')
  const canCancel = useCan('order:cancel')
  const [open, setOpen] = useState(false)
  const [paying, setPaying] = useState<SalesOrderDetail | null>(null)
  const [cancelling, setCancelling] = useState<SalesOrderDetail | null>(null)
  const be = isRealDomain('sales-order')
  // Đơn chờ của cả chi nhánh ít (mỗi người ≤ 3) → lấy một trang rồi lọc theo người lập.
  const { data, isFetching, refetch } = useBeSalesOrdersPage({
    branchId: be ? branchId : null,
    status: 'draft',
    page: 1,
    pageSize: 50,
  })
  if (!be) return null
  const mine = myPendingOrders(data?.items ?? [], session?.user.id)

  return (
    <>
      <Button
        variant='ghost'
        size='sm'
        className='relative shrink-0 gap-1.5 hover:bg-primary-foreground/15 hover:text-primary-foreground'
        title='Đơn chờ thu của tôi'
        onClick={() => {
          setOpen(true)
          void refetch()
        }}
      >
        <ClipboardList className='size-5' />
        <span className='hidden lg:inline'>Đơn chờ thu</span>
        {mine.length > 0 && (
          <Badge
            variant={
              mine.length >= MAX_PENDING_ORDERS ? 'destructive' : 'secondary'
            }
            className='h-5 px-1.5'
          >
            {mine.length}/{MAX_PENDING_ORDERS}
          </Badge>
        )}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className='w-full sm:max-w-md'>
          <SheetHeader>
            <SheetTitle className='flex items-center gap-2'>
              Đơn chờ thu của tôi{' '}
              {isFetching && <Loader2 className='size-4 animate-spin' />}
            </SheetTitle>
            <SheetDescription>
              Tối đa {MAX_PENDING_ORDERS} đơn chờ thu mỗi người. Đơn chờ quá{' '}
              {AUTO_CANCEL_MINUTES} phút không thao tác sẽ tự huỷ và nhả hàng.
            </SheetDescription>
          </SheetHeader>
          <div className='space-y-2 overflow-y-auto px-4 pb-4'>
            {mine.length === 0 ? (
              <p className='py-10 text-center text-sm text-muted-foreground'>
                Không có đơn chờ thu nào
              </p>
            ) : (
              mine.map((o) => (
                <div key={o.id} className='space-y-2 rounded-md border p-3'>
                  <div className='flex items-baseline justify-between gap-2'>
                    <span className='font-medium'>{o.code}</span>
                    <span className='font-semibold tabular-nums'>
                      {formatMoney(o.total)}
                    </span>
                  </div>
                  <p className='text-xs text-muted-foreground'>
                    {formatDateTime(o.soldAt)} · {o.lines.length} mặt hàng ·{' '}
                    {o.customerName || 'Khách lẻ'} · tự huỷ sau{' '}
                    {minutesLeft(o.soldAt)} phút
                  </p>
                  <div className='flex justify-end gap-2'>
                    {canCancel && (
                      <Button
                        size='sm'
                        variant='outline'
                        className='text-destructive'
                        onClick={() => setCancelling(o)}
                      >
                        Huỷ đơn
                      </Button>
                    )}
                    {canPay && (
                      <Button size='sm' onClick={() => setPaying(o)}>
                        Thu tiền
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
      {paying && (
        <SalesOrderBePayDialog
          key={`pay-${paying.id}`}
          open
          onOpenChange={(v) => !v && setPaying(null)}
          order={paying}
        />
      )}
      {cancelling && (
        <SalesOrdersBeCancelDialog
          key={`cancel-${cancelling.id}`}
          open
          onOpenChange={(v) => !v && setCancelling(null)}
          order={cancelling}
        />
      )}
    </>
  )
}
