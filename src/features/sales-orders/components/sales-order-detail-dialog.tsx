import { Printer } from 'lucide-react'
import { PAYMENT_METHOD_LABELS, type SalesOrderDetail } from '@/api/contract'
import { useCustomers } from '@/api/hooks/use-customers'
import { useLots } from '@/api/hooks/use-lots'
import { isRealDomain } from '@/api/real-domains'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { formatIsoDate, formatMoney } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { formatQuantity } from '@/lib/unit-conversion'
import { cn } from '@/lib/utils'
import { BeMissing } from '@/components/be-missing'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { ExpiryBadge } from '@/components/expiry-badge'
import { SalesOrderAttachCustomerAction } from './sales-order-attach-customer-action'
import { SalesOrderBeInfoRows } from './sales-order-be-info-rows'
import { SalesOrderOverrideNotice } from './sales-order-override-notice'
import {
  SALES_ORDER_STATUS_CLASS,
  formatDateTime,
  salesOrderStatusLabel,
} from './sales-orders-columns'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  order: SalesOrderDetail
  onPrint: () => void
}

/**
 * Chi tiết hoá đơn kèm LÔ ĐÃ XUẤT cho từng dòng — dấu vết truy xuất: khi một lô
 * bị thu hồi, nhà thuốc tra ra ngay đã bán lô đó cho những hoá đơn nào.
 */
export function SalesOrderDetailDialog({
  open,
  onOpenChange,
  order,
  onPrint,
}: Props) {
  const { drugById, drugName, unitName, units } = useDrugCatalog()
  const { data: lots } = useLots()
  const { data: customers } = useCustomers()

  const be = isRealDomain('sales-order')
  const bookMissing = be && !isRealDomain('price-book')
  const customer = customers?.find((c) => c.id === order.customerId)
  // BE: khách chụp trên đơn (khách BE ≠ khách mock).
  const customerLabel = be ? (order.customerName ?? 'Khách lẻ') : (customer?.name ?? 'Khách lẻ')
  const customerPhone = be ? order.customerPhone : customer?.phone
  const lotOf = (lotId: string) => lots?.find((l) => l.id === lotId)
  const lotHeading = order.status === 'draft' ? 'Lô đang giữ' : 'Lô đã xuất'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] max-w-2xl overflow-y-auto'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            Hoá đơn <span className='font-mono'>{order.code}</span>
            <Badge
              variant='outline'
              className={cn(SALES_ORDER_STATUS_CLASS[order.status])}
            >
              {salesOrderStatusLabel(order.status)}
            </Badge>
            <DqgLockedBadge doc={order} />
          </DialogTitle>
          <DialogDescription>
            {formatDateTime(order.soldAt)} · {customerLabel}
            {customerPhone ? ` · ${customerPhone}` : ''} ·{' '}
            {be && order.status === 'draft'
              ? 'Chưa thu'
              : PAYMENT_METHOD_LABELS[order.paymentMethod]}{' '}
            · Bảng giá:{' '}
            {bookMissing ? (
              <BeMissing>Bảng giá chung</BeMissing>
            ) : (
              (order.priceBookName ?? 'Bảng giá chung')
            )}
          </DialogDescription>
        </DialogHeader>

        {order.interactionOverride && (
          <SalesOrderOverrideNotice override={order.interactionOverride} />
        )}
        {be && <SalesOrderBeInfoRows order={order} />}

        <div className='space-y-3'>
          {order.lines.map((line) => {
            const drug = drugById.get(line.drugId)
            return (
              <div key={line.id} className='rounded-md border p-3'>
                <div className='flex items-start justify-between gap-2'>
                  <div>
                    <div className='font-medium'>
                      {line.drugName ?? drugName(line.drugId)}
                    </div>
                    <div className='text-muted-foreground text-xs'>
                      {line.qty}{' '}
                      {(line.unitName ?? unitName(line.unitId)).toLowerCase()} ×{' '}
                      {formatMoney(line.unitPrice)}
                    </div>
                    {line.forWhom && (
                      <div className='text-xs'>Mua cho: {line.forWhom}</div>
                    )}
                  </div>
                  <div className='font-semibold'>{formatMoney(line.lineAmount)}</div>
                </div>

                <div className='mt-2 space-y-1 border-t pt-2 text-xs'>
                  {line.allocations.length === 0 ? (
                    <p className='text-muted-foreground'>
                      Chưa xuất kho (hoá đơn chưa hoàn tất)
                    </p>
                  ) : (
                    line.allocations.map((a) => {
                      // Lô BE mang sẵn số lô/HSD; mock tra theo lotId.
                      const found = lotOf(a.lotId)
                      const lot =
                        a.lotNumber && a.expDate
                          ? { lotNumber: a.lotNumber, expDate: a.expDate }
                          : found
                      return (
                        <div
                          key={a.id}
                          className='flex flex-wrap items-center gap-x-2'
                        >
                          <span className='text-muted-foreground'>
                            {be ? lotHeading : 'Lô'}
                          </span>
                          <span className='font-mono font-medium'>
                            {lot ? formatLotNumber(lot.lotNumber) : '...'}
                          </span>
                          <span>
                            HSD {lot ? formatIsoDate(lot.expDate) : '...'}
                          </span>
                          {lot && <ExpiryBadge expDate={lot.expDate} />}
                          <span className='ms-auto'>
                            {drug
                              ? formatQuantity(
                                  a.qtyInBase,
                                  drug.conversions,
                                  units,
                                  drug.baseUnitId
                                )
                              : a.qtyInBase}
                          </span>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <dl className='space-y-1 text-sm'>
          <div className='flex justify-between'>
            <dt className='text-muted-foreground'>Tạm tính</dt>
            <dd>{formatMoney(order.subtotal)}</dd>
          </div>
          <div className='flex justify-between'>
            <dt className='text-muted-foreground'>Giảm giá</dt>
            <dd>- {formatMoney(order.discount)}</dd>
          </div>
          <div className='flex justify-between text-base font-bold'>
            <dt>Tổng cộng</dt>
            <dd>{formatMoney(order.total)}</dd>
          </div>
          {order.note && (
            <p className='text-muted-foreground pt-1'>Ghi chú: {order.note}</p>
          )}
        </dl>

        {/* R17: đơn BE không vào hàng đợi DQG (DQG giữ mock). */}
        {!be && <DqgStatusBlock docType='stock_out' docId={order.id} />}

        <DialogFooter>
          <SalesOrderAttachCustomerAction order={order} onAttached={() => onOpenChange(false)} />
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          <Button onClick={onPrint}>
            <Printer className='me-2 size-4' /> In lại
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
