import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ClipboardList, Loader2 } from 'lucide-react'
import type { SalesOrderDetail } from '@/api/contract'
import { useBeSalesOrdersPage } from '@/api/hooks/use-sales-orders'
import { useCustomers } from '@/api/hooks/use-customers'
import { rememberPickedCustomer } from '@/api/hooks/customer-picked-cache'
import { beLookupCustomer } from '@/api/customers-be-api'
import { normalizeVnPhone } from '@/api/adapters/be-order-payload'
import { toast } from 'sonner'
import { useCartStore } from '@/stores/cart-store'
import { pendingOrderToCart } from '../lib/pending-order-to-cart'
import { useInvoiceTabs } from '../lib/use-invoice-tabs'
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

/** BE 19/11 (L12): mỗi nhân viên tối đa 3 đơn chờ thu; đơn chưa thu sau 30 phút kể từ lúc LẬP thì BE tự huỷ (sửa giỏ không gia hạn). */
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

/**
 * Đơn chờ thu hiển thị trong khung: người có `order:handle-others` (quản lý) thấy cả chi nhánh, còn lại chỉ đơn của
 * mình (BE 20/11 cũng lọc như vậy ở GET /order). Cũ nhất trước.
 */
export function visiblePendingOrders(
  orders: SalesOrderDetail[],
  userId: string | undefined,
  canHandleOthers: boolean
): SalesOrderDetail[] {
  if (!canHandleOthers) return myPendingOrders(orders, userId)
  return orders.filter((o) => o.status === 'draft').sort((a, b) => a.soldAt.localeCompare(b.soldAt))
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
  const canEdit = useCan('order:create')
  const canHandleOthers = useCan('order:handle-others')
  const invoiceTabs = useInvoiceTabs()
  const { data: customers } = useCustomers()
  const qc = useQueryClient()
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
  const userId = session?.user.id
  // Trần 3 đơn tính theo người → huy hiệu đếm đơn của mình; danh sách thì quản lý thấy cả chi nhánh.
  const mine = myPendingOrders(data?.items ?? [], userId)
  const shown = visiblePendingOrders(data?.items ?? [], userId, canHandleOthers)
  const listTitle = canHandleOthers ? 'Đơn chờ thu của chi nhánh' : 'Đơn chờ thu của tôi'

  /** Nạp đơn chờ vào giỏ để sửa tiếp: đã mở ở tab nào thì chuyển sang tab đó; giỏ đang có hàng → mở tab mới. */
  const openInCart = async (o: SalesOrderDetail) => {
    const st = useCartStore.getState()
    const opened = st.tabs.find((t) => (t.id === st.activeTabId ? st.bePending : t.data.bePending)?.id === o.id)
    setOpen(false)
    if (opened) {
      invoiceTabs.switchTab(opened.id)
      return
    }
    // Tra khách của đơn TRƯỚC khi mở tab / nạp giỏ: không mở giỏ thiếu khách (sửa ghi chú/bảng giá sẽ huỷ đơn cũ
    // và lập đơn khách lẻ). Đơn khách lẻ (không SĐT) mở bình thường.
    const phone = normalizeVnPhone(o.customerPhone)
    let customerId = phone ? customers?.find((c) => normalizeVnPhone(c.phone) === phone)?.id : undefined
    if (!customerId && phone && isRealDomain('customer')) {
      try {
        const looked = await beLookupCustomer(phone)
        const found = looked.customer
        if (found) {
          rememberPickedCustomer(qc, found, !looked.linkedToBranch)
          customerId = found.id
        }
      } catch {
        /* xử lý chung bên dưới */
      }
      if (!customerId) {
        toast.error('Không tải được khách của đơn, thử lại')
        return
      }
    }
    // Sau lúc chờ mạng người dùng có thể đã đổi tab: đọc lại trạng thái giỏ rồi mới mở tab mới.
    const cur = useCartStore.getState()
    if (cur.lines.length > 0 || cur.bePending) invoiceTabs.newTab()
    const { cart, priceBookId } = pendingOrderToCart(o, customerId)
    useCartStore.setState(cart)
    if (useCartStore.getState().priceBookId !== priceBookId) useCartStore.getState().setPriceBookId(priceBookId)
    toast.success(`Đã mở đơn ${o.code} vào giỏ — sửa xong bấm Thanh toán để thu (giữ nguyên mã đơn)`)
  }

  return (
    <>
      <Button
        variant='ghost'
        size='sm'
        className='relative shrink-0 gap-1.5 hover:bg-primary-foreground/15 hover:text-primary-foreground'
        data-tour='pos-pending-orders'
        title={listTitle}
        onClick={() => {
          setOpen(true)
          void refetch()
        }}
      >
        <ClipboardList className='size-5' />
        <span className='hidden xl:inline'>Đơn chờ thu</span>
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
              {listTitle}{' '}
              {isFetching && <Loader2 className='size-4 animate-spin' />}
            </SheetTitle>
            <SheetDescription>
              Tối đa {MAX_PENDING_ORDERS} đơn chờ thu mỗi người. Đơn chưa thu sau{' '}
              {AUTO_CANCEL_MINUTES} phút kể từ lúc lập sẽ tự huỷ và nhả hàng.
            </SheetDescription>
          </SheetHeader>
          <div className='space-y-2 overflow-y-auto px-4 pb-4'>
            {shown.length === 0 ? (
              <p className='py-10 text-center text-sm text-muted-foreground'>
                Không có đơn chờ thu nào
              </p>
            ) : (
              shown.map((o) => (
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
                  {o.createdBy !== userId && (
                    <p className='text-xs'>
                      Người lập: <span className='font-medium'>{o.staffName ?? '—'}</span>
                      <span className='ms-1 rounded bg-amber-500/15 px-1 text-[11px] font-medium text-amber-700 dark:text-amber-400'>
                        Xử lý hộ
                      </span>
                    </p>
                  )}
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
                    {canEdit && (
                      <Button size='sm' variant='outline' onClick={() => void openInCart(o)}>
                        Mở vào giỏ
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
