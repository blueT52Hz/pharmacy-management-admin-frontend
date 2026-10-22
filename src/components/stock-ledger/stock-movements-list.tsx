import { STOCK_MOVEMENT_LABELS } from '@/api/contract'
import { useStockLedger } from '@/api/hooks/use-stock-batches'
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
  /** YYYY-MM-DD giờ VN. */
  fromDate?: string
  toDate?: string
  /** Ẩn cột Thuốc (đã nằm trong ngữ cảnh một thuốc). */
  hideProduct?: boolean
  /** Ẩn cột Lô (đã nằm trong ngữ cảnh một lô). */
  hideLot?: boolean
}

/**
 * Sổ kho BE (`/stock/movements`) phân trang cursor: mới nhất trước, nút "Xem thêm" nối trang kế (không có tổng
 * trang). "Tồn lô sau" = tồn của LÔ sau giao dịch (BE không có tồn sau theo hàng). Mã chứng từ BE chưa trả —
 * chỉ có loại + id nên hiện 8 ký tự đầu id bằng BeMissing.
 */
export function StockMovementsList(props: StockMovementsListProps) {
  const { hideProduct, hideLot, ...filter } = props
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useStockLedger(filter)
  if (isLoading) return <Skeleton className='h-32 w-full' />
  if (isError) return <p className='text-destructive p-2 text-sm'>Không tải được sổ kho</p>
  const rows = data?.pages.flatMap((p) => p.items) ?? []
  if (rows.length === 0) return <p className='text-muted-foreground p-2 text-sm'>Chưa có giao dịch kho</p>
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
            <TableHead className='text-end'>Tồn lô sau</TableHead>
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
                {/* Kiểu BeMissing nhưng title riêng: id chứng từ là dữ liệu thật, thiếu là mã đọc được. */}
                <span className='text-destructive font-mono line-through' title='BE sổ kho chỉ trả id chứng từ, chưa có mã'>
                  {m.refId.slice(0, 8)}
                </span>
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
