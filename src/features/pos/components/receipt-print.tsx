import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import type { SalesOrderDetail } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useCustomers } from '@/api/hooks/use-customers'
import { useUserLookup } from '@/api/hooks/use-users'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { useAuthStore } from '@/stores/auth-store'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useReceiptGuidance } from '../lib/use-receipt-guidance'
import { GuidanceReviewPanel } from './guidance-review-panel'
import { ReceiptBody } from './receipt-body'

/**
 * Chỉ in khối hoá đơn, không dùng thư viện: bản in là một bản sao của hoá đơn
 * render qua portal ngay dưới <body>, ẩn trên màn hình; khi in thì ẩn mọi phần
 * tử con khác của <body> (kể cả dialog đang mở) và chỉ để lại bản sao này.
 */
const PRINT_CSS = `
.receipt-print-root { display: none; }
@media print {
  @page { size: 80mm auto; margin: 0; }
  body > *:not(.receipt-print-root) { display: none !important; }
  .receipt-print-root { display: block !important; }
}
`

type Props = {
  order: SalesOrderDetail | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ReceiptPrint({ order, open, onOpenChange }: Props) {
  const { drugName, unitName } = useDrugCatalog()
  const { data: branches } = useBranches()
  const { data: customers } = useCustomers()
  const user = useAuthStore((s) => s.auth.user)
  const { data: users } = useUserLookup()
  // PHA-101: duyệt hướng dẫn dùng thuốc + QR (hook phải gọi trước mọi `return` sớm).
  const guidance = useReceiptGuidance(order, open)

  if (!order) return null

  const branch = branches?.find((b) => b.id === order.branchId)
  const props = {
    order,
    branchName: branch?.name,
    branchAddress: branch?.address,
    // Bản BE: tên khách chụp trên đơn (đơn BE không mang customerId của danh sách khách).
    customerName: customers?.find((c) => c.id === order.customerId)?.name ?? order.customerName,
    // Người bán chọn ở khung thanh toán (thiếu = người lập); tra tên trong danh sách user xem được.
    sellerName: users?.find((u) => u.id === (order.sellerId ?? order.createdBy))?.fullName
      ?? (user?.id === order.createdBy ? user.fullName : undefined),
    drugName,
    unitName,
    guidanceUrl: guidance.printUrl,
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            'flex h-[min(88dvh,820px)] flex-col gap-0 overflow-hidden p-0',
            guidance.showPanel ? 'sm:max-w-5xl' : 'sm:max-w-md'
          )}
        >
          <DialogHeader className='border-b py-4 ps-5 pe-14 text-start'>
            <DialogTitle className='text-base leading-snug tracking-tight'>Hoá đơn {order.code}</DialogTitle>
            <DialogDescription>
              Khổ giấy in nhiệt 80mm{guidance.showPanel ? '. Duyệt hướng dẫn dùng thuốc bên phải trước khi in.' : ''}
            </DialogDescription>
          </DialogHeader>

          <div
            className={cn(
              'grid min-h-0 flex-1',
              guidance.showPanel && 'lg:grid-cols-[minmax(320px,380px)_1fr]'
            )}
          >
            {/* Bản xem trước hoá đơn: tờ giấy nổi trên nền xám nhạt. */}
            <div className='min-h-0 overflow-y-auto bg-muted/50 p-6'>
              <div className='mx-auto w-fit max-w-full overflow-x-auto rounded-sm bg-white shadow-[0_8px_30px_-12px_rgba(15,23,42,0.35)] ring-1 ring-black/5'>
                <ReceiptBody {...props} />
              </div>
            </div>

            {(guidance.loading || guidance.loadFailed || (guidance.showPanel && guidance.draft)) && (
              <div className='min-h-0 space-y-4 overflow-y-auto border-t p-6 lg:border-s lg:border-t-0'>
                {guidance.loading && (
                  <p className='text-sm text-muted-foreground'>Đang dựng hướng dẫn dùng thuốc...</p>
                )}
                {guidance.loadFailed && (
                  <p className='rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive'>
                    Không dựng được hướng dẫn dùng thuốc. Nút In chỉ in hoá đơn, không kèm QR.
                  </p>
                )}
                {guidance.showPanel && guidance.draft && (
                  <GuidanceReviewPanel
                    state={guidance.draft}
                    onChange={guidance.setDraft}
                    branchName={branch?.name ?? 'Nhà thuốc'}
                    soldAt={order.soldAt}
                  />
                )}
              </div>
            )}
          </div>

          <DialogFooter className='border-t bg-muted/30 px-5 py-3'>
            <Button variant='outline' onClick={() => onOpenChange(false)}>
              Đóng
            </Button>
            <Button onClick={guidance.print} disabled={guidance.saving} className='min-w-28'>
              <Printer className='me-2 size-4' /> {guidance.saving ? 'Đang lưu...' : 'In'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {open &&
        createPortal(
          <div className='receipt-print-root'>
            <style>{PRINT_CSS}</style>
            <ReceiptBody {...props} />
          </div>,
          document.body
        )}
    </>
  )
}
