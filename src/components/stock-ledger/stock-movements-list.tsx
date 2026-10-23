import { STOCK_MOVEMENT_LABELS } from '@/api/contract'
import { useStockLedger } from '@/api/hooks/use-stock-batches'
import { formatLotNumber } from '@/lib/default-lot'
import { formatDateTime, formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { STICKY_TABLE_HEADER_CLASS } from '@/components/data-table/sticky-table-header-class'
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
  /** Lấp đầy chiều cao cha (flex): khung viền cuộn bên trong, đầu bảng dính — dùng cho tab Sổ kho của /stock. */
  fill?: boolean
}

/**
 * Sổ kho BE (`/stock/movements`) phân trang cursor: mới nhất trước, nút "Xem thêm" nối trang kế (không có tổng
 * trang). "Tồn lô sau" = tồn của LÔ sau giao dịch (BE không có tồn sau theo hàng). Mã chứng từ BE chưa trả —
 * chỉ có loại + id nên hiện 8 ký tự đầu id bằng BeMissing.
 */
export function StockMovementsList(props: StockMovementsListProps) {
  const { hideProduct, hideLot, fill, ...filter } = props
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useStockLedger(filter)
  // Chế độ fill: trạng thái tải/lỗi/trống cũng nằm trong khung viền để bố cục trang không nhảy.
  const box = (node: React.ReactNode) =>
    fill ? <div className='min-h-0 flex-1 rounded-md border p-2'>{node}</div> : node
  if (isLoading) return box(<Skeleton className='h-32 w-full' />)
  if (isError) return box(<p className='text-destructive p-2 text-sm'>Không tải được sổ kho</p>)
  const rows = data?.pages.flatMap((p) => p.items) ?? []
  if (rows.length === 0) return box(<p className='text-muted-foreground p-2 text-sm'>Chưa có giao dịch kho</p>)
  const table = (
      <Table
        className={cn(fill && 'min-w-3xl')}
        containerClassName={cn(fill && 'h-full overflow-auto')}
      >
        <TableHeader className={cn(fill && STICKY_TABLE_HEADER_CLASS)}>
          <TableRow className={cn(fill && 'hover:bg-transparent [&>th]:text-muted-foreground [&>th]:text-xs [&>th]:font-semibold')}>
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
  )
  const more = hasNextPage && (
    <div className='flex justify-center'>
      <Button variant='outline' size='sm' disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
        {isFetchingNextPage ? 'Đang tải…' : 'Xem thêm'}
      </Button>
    </div>
  )
  return fill ? (
    <div className='flex min-h-0 flex-1 flex-col gap-2'>
      <div className='min-h-0 flex-1 overflow-hidden rounded-md border'>{table}</div>
      {more}
    </div>
  ) : (
    <div className='space-y-2'>
      {table}
      {more}
    </div>
  )
}
