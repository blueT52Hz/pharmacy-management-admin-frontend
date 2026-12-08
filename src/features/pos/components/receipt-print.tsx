import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import type { SalesOrderDetail } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useCustomers } from '@/api/hooks/use-customers'
import { useUserLookup } from '@/api/hooks/use-users'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { useAuthStore } from '@/stores/auth-store'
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
        <DialogContent className={`max-h-[90vh] overflow-y-auto ${guidance.showPanel ? 'max-w-lg' : 'max-w-sm'}`}>
          <DialogHeader>
            <DialogTitle>Hoá đơn {order.code}</DialogTitle>
            <DialogDescription>Khổ giấy in nhiệt 80mm</DialogDescription>
          </DialogHeader>
          <div className='overflow-x-auto rounded-md border'>
            <ReceiptBody {...props} />
          </div>
          {guidance.loading && <p className='text-xs text-muted-foreground'>Đang dựng hướng dẫn dùng thuốc...</p>}
          {guidance.loadFailed && (
            <p className='text-xs text-destructive'>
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
          <DialogFooter>
            <Button variant='outline' onClick={() => onOpenChange(false)}>
              Đóng
            </Button>
            <Button onClick={guidance.print} disabled={guidance.saving}>
              <Printer className='me-2 size-4' /> In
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
