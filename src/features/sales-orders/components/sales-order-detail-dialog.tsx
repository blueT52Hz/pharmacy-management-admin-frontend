import { lineBookLabel } from '@/lib/order-line-book'
import { Printer } from 'lucide-react'
import type { SalesOrderDetail } from '@/api/contract'
import { useCustomers } from '@/api/hooks/use-customers'
import { useLots } from '@/api/hooks/use-lots'
import { isRealDomain } from '@/api/real-domains'
import { useDrugCatalog } from '@/hooks/use-drug-catalog'
import { formatIsoDate, formatMoney } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { formatQuantity } from '@/lib/unit-conversion'
import { cn } from '@/lib/utils'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { DqgLockedBadge } from '@/components/stock-doc/dqg-locked-badge'
import { DqgStatusBlock } from '@/components/dqg-status-block'
import { ExpiryBadge } from '@/components/expiry-badge'
import { SalesOrderAttachCustomerAction } from './sales-order-attach-customer-action'
import { SalesOrderBeInfoRows } from './sales-order-be-info-rows'
import { SalesOrderInfoGrid } from './sales-order-info-grid'
import { SalesOrderOverrideNotice } from './sales-order-override-notice'
import {
  SALES_ORDER_STATUS_CLASS,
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
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-4xl'>
        <DialogHeader>
          <DialogTitle className='flex flex-wrap items-center gap-2 text-xl'>
            Hoá đơn <span className='font-mono'>{order.code}</span>
            <Badge
              variant='outline'
              className={cn(SALES_ORDER_STATUS_CLASS[order.status])}
            >
              {salesOrderStatusLabel(order.status)}
            </Badge>
            <DqgLockedBadge doc={order} />
          </DialogTitle>
          <DialogDescription className='sr-only'>
            Chi tiết hoá đơn bán {order.code}
          </DialogDescription>
        </DialogHeader>

        <SalesOrderInfoGrid
          order={order}
          be={be}
          bookMissing={bookMissing}
          customerLabel={customerLabel}
          customerPhone={customerPhone}
        />

        {order.interactionOverride && (
          <SalesOrderOverrideNotice override={order.interactionOverride} />
        )}
        {be && <SalesOrderBeInfoRows order={order} section='notices' />}

        <div className='min-w-0 rounded-md border'>
          <Table className='text-sm'>
            <TableHeader>
              <TableRow>
                <TableHead>Thuốc</TableHead>
                <TableHead className='text-end'>SL</TableHead>
                <TableHead className='text-end'>Đơn giá</TableHead>
                <TableHead className='text-end'>Thành tiền</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.lines.map((line) => {
                const drug = drugById.get(line.drugId)
                // 1 lô duy nhất và SL lô = SL dòng thì không lặp "SL" ở dòng lô.
                const showLotQty = !(
                  line.allocations.length === 1 &&
                  line.allocations[0].qtyInBase === line.qtyInBase
                )
                return (
                  <TableRow key={line.id} className='[&>td]:align-top'>
                    <TableCell className='whitespace-normal'>
                      <div className='font-medium'>
                        {line.drugName ?? drugName(line.drugId)}
                      </div>
                      {lineBookLabel(order, line) && (
                        <div className='text-muted-foreground text-xs'>{lineBookLabel(order, line)}</div>
                      )}
                      {line.forWhom && <div className='text-sm'>Mua cho: {line.forWhom}</div>}
                      <div className='mt-1 space-y-0.5'>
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
                                className='text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-0.5 ps-3 text-xs'
                              >
                                <span>{be ? lotHeading : 'Lô'}</span>
                                <span className='text-foreground font-mono font-medium'>
                                  {lot ? formatLotNumber(lot.lotNumber) : '...'}
                                </span>
                                <span aria-hidden>·</span>
                                <span>
                                  HSD {lot ? formatIsoDate(lot.expDate) : '...'}
                                </span>
                                {lot && <ExpiryBadge expDate={lot.expDate} />}
                                {showLotQty && (
                                  <>
                                    <span aria-hidden>·</span>
                                    <span className='text-foreground tabular-nums'>
                                      SL{' '}
                                      {drug
                                        ? formatQuantity(
                                            a.qtyInBase,
                                            drug.conversions,
                                            units,
                                            drug.baseUnitId
                                          )
                                        : a.qtyInBase}
                                    </span>
                                  </>
                                )}
                              </div>
                            )
                          })
                        )}
                      </div>
                    </TableCell>
                    <TableCell className='text-end whitespace-nowrap tabular-nums'>
                      {line.qty}{' '}
                      {(line.unitName ?? unitName(line.unitId)).toLowerCase()}
                    </TableCell>
                    <TableCell className='text-end tabular-nums'>
                      {formatMoney(line.unitPrice)}
                    </TableCell>
                    <TableCell className='text-end font-semibold tabular-nums'>
                      {formatMoney(line.lineAmount)}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>

        <div className='ms-auto w-full max-w-xs space-y-1 px-1 text-sm'>
          <dl className='space-y-1'>
            <div className='flex justify-between gap-4'>
              <dt className='text-muted-foreground'>Tạm tính</dt>
              <dd className='tabular-nums'>{formatMoney(order.subtotal)}</dd>
            </div>
            <div className='flex justify-between gap-4'>
              <dt className='text-muted-foreground'>Giảm giá</dt>
              <dd className='tabular-nums'>- {formatMoney(order.discount)}</dd>
            </div>
            <div className='flex justify-between gap-4 border-t pt-2 text-xl font-bold'>
              <dt>Tổng cộng</dt>
              <dd className='tabular-nums'>{formatMoney(order.total)}</dd>
            </div>
          </dl>
        </div>
        {order.note && (
          <p className='text-muted-foreground text-sm'>Ghi chú: {order.note}</p>
        )}

        {be && <SalesOrderBeInfoRows order={order} section='history' />}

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
