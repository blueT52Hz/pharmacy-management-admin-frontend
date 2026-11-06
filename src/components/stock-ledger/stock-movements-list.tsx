import { STOCK_MOVEMENT_LABELS } from '@/api/contract'
import { useStockLedger, withProductBalance } from '@/api/hooks/use-stock-batches'
import { formatLotNumber } from '@/lib/default-lot'
import { formatDateTime, formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

export interface StockMovementsListProps {
  branchId?: string | null
  productId?: string
  batchId?: string
  /** Enum loại BE (IMPORT, SALE, …). */
  type?: string
  /** Loại chứng từ BE (GOODS_RECEIPT, ORDER, …). */
  refType?: string
  /** YYYY-MM-DD giờ VN. */
  fromDate?: string
  toDate?: string
  /** Ẩn cột Thuốc (đã nằm trong ngữ cảnh một thuốc). */
  hideProduct?: boolean
  /** Ẩn cột Lô (đã nằm trong ngữ cảnh một lô). */
  hideLot?: boolean
  /**
   * Thêm cột "Tồn thuốc sau" (tồn tổng của hàng tại chi nhánh sau giao dịch). Chỉ bật được khi có `branchId` +
   * `productId` và không lọc lô/loại/chứng từ/đến ngày — khác đi thì cột tự ẩn (không tính đúng được).
   */
  productBalance?: boolean
  /** Thông báo khi không có dòng nào (mặc định "Chưa có giao dịch kho"). */
  emptyText?: string
}

/**
 * Sổ kho BE (`/stock/movements`) phân trang cursor: mới nhất trước, nút "Xem thêm" nối trang kế (không có tổng
 * trang). "Tồn lô sau" = tồn của LÔ sau giao dịch (BE chỉ lưu số này). "Tồn thuốc sau" (`productBalance`) do FE suy
 * ngược từ tồn hiện tại của hàng — xem `withProductBalance`. Chứng từ: loại + mã (`refCode`).
 */
export function StockMovementsList(props: StockMovementsListProps) {
  const { hideProduct, hideLot, productBalance, emptyText, ...filter } = props
  // Dãy bút toán phải liền từ mới nhất: lọc loại/chứng từ/lô hoặc "đến ngày" làm thiếu dòng → suy ngược sai.
  const balanceOk =
    !!productBalance && !!filter.branchId && !!filter.productId &&
    !filter.batchId && !filter.type && !filter.refType && !filter.toDate
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useStockLedger(filter, {
    withOnHand: balanceOk,
  })
  if (isLoading) return <Skeleton className='h-32 w-full' />
  if (isError) return <p className='text-destructive p-2 text-sm'>Không tải được sổ kho</p>
  const flat = data?.pages.flatMap((p) => p.items) ?? []
  const onHand = data?.pages[0]?.onHand
  const showBalance = balanceOk && onHand !== undefined
  const rows = showBalance ? withProductBalance(flat, onHand) : flat.map((r) => ({ ...r, productBalanceAfter: undefined }))
  if (rows.length === 0) return <p className='text-muted-foreground p-2 text-sm'>{emptyText ?? 'Chưa có giao dịch kho'}</p>
  return (
    <div className='space-y-2'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Thời gian</TableHead>
            <TableHead>Loại</TableHead>
            <TableHead>Chứng từ</TableHead>
            {!hideProduct && <TableHead>Thuốc</TableHead>}
            {!hideLot && <TableHead>Lô</TableHead>}
            <TableHead className='text-end'>SL</TableHead>
            <TableHead className='text-end' title='Tồn của riêng lô ở dòng này sau giao dịch'>
              Tồn lô sau
            </TableHead>
            {showBalance && (
              <TableHead
                className='text-end'
                title='Tồn tổng mọi lô của thuốc tại chi nhánh sau giao dịch (gồm lô cách ly/thu hồi), tính ngược từ tồn hiện tại'
              >
                Tồn thuốc sau
              </TableHead>
            )}
            <TableHead className='text-end'>Giá vốn/đv</TableHead>
            <TableHead>Người thực hiện</TableHead>
            <TableHead>Ghi chú</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((m) => (
            <TableRow key={m.id}>
              <TableCell className='whitespace-nowrap'>{formatDateTime(m.occurredAt)}</TableCell>
              <TableCell>{STOCK_MOVEMENT_LABELS[m.type]}</TableCell>
              <TableCell className='text-xs whitespace-nowrap'>
                {m.refLabel}{' '}
                {/* Chứng từ đã bị xoá hẳn (không còn mã) → 8 ký tự đầu id để vẫn tra được. */}
                <span className='font-mono'>{m.refCode ?? m.refId.slice(0, 8)}</span>
              </TableCell>
              {!hideProduct && (
                <TableCell>
                  <div className='font-medium'>{m.drugName}</div>
                  <div className='text-muted-foreground font-mono text-xs'>{m.drugCode}</div>
                </TableCell>
              )}
              {!hideLot && <TableCell>{formatLotNumber(m.lotNumber)}</TableCell>}
              <TableCell className={cn('text-end tabular-nums', m.qtyDelta < 0 ? 'text-destructive' : 'text-emerald-600')}>
                {m.qtyDelta > 0 ? '+' : ''}{m.qtyDelta.toLocaleString('vi-VN')}
              </TableCell>
              <TableCell className='text-end tabular-nums'>{m.balanceAfter.toLocaleString('vi-VN')}</TableCell>
              {showBalance && (
                <TableCell className='text-end font-medium tabular-nums'>
                  {m.productBalanceAfter?.toLocaleString('vi-VN')}
                </TableCell>
              )}
              <TableCell className='text-end tabular-nums'>{m.unitCost === null ? '—' : formatMoney(m.unitCost)}</TableCell>
              <TableCell>{m.createdByName || '—'}</TableCell>
              <TableCell className='max-w-48 truncate' title={m.note}>{m.note || '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {hasNextPage && (
        <div className='flex justify-center'>
          <Button variant='outline' size='sm' disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
            {isFetchingNextPage ? 'Đang tải…' : 'Xem thêm'}
          </Button>
        </div>
      )}
    </div>
  )
}
