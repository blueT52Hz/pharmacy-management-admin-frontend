import { STOCK_LEDGER_TYPE_LABELS, STOCK_MOVEMENT_LABELS, type StockLedgerRow, type StockLedgerType } from '@/api/contract'
import { useStockLedger } from '@/api/hooks/use-stock-batches'
import { formatLotNumber } from '@/lib/default-lot'
import { formatDateTime, formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { BranchCodeName } from '@/components/chain-view/branch-column'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

/** Nhãn loại: tồn đầu giữ "Tồn đầu kỳ"; còn lại theo loại hiển thị của BE (Kiểm kho / Xuất dùng nội bộ…). */
function movementTypeLabel(m: StockLedgerRow): string {
  if (m.type === 'opening') return STOCK_MOVEMENT_LABELS.opening
  return STOCK_LEDGER_TYPE_LABELS[m.ledgerType as StockLedgerType] ?? STOCK_MOVEMENT_LABELS[m.type]
}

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
   * Thêm cột "Tồn thuốc sau" (tồn tổng mọi lô của hàng tại chi nhánh sau giao dịch) — BE tính sẵn cho mọi dòng, kể cả
   * khi lọc lô / loại / chứng từ / ngày (B5).
   */
  productBalance?: boolean
  /** Thông báo khi không có dòng nào (mặc định "Chưa có giao dịch kho"). */
  emptyText?: string
}

/**
 * Sổ kho BE (`/stock/movements`) phân trang cursor: mới nhất trước, nút "Xem thêm" nối trang kế (không có tổng
 * trang). "Tồn lô sau" = tồn của LÔ sau giao dịch. "Tồn thuốc sau" (`productBalance`) = `productBalanceAfter` của BE.
 * Chứng từ: loại + mã (`refCode`).
 */
export function StockMovementsList(props: StockMovementsListProps) {
  const { hideProduct, hideLot, productBalance, emptyText, ...filter } = props
  const { data, isLoading, isError, isFetchNextPageError, hasNextPage, isFetchingNextPage, fetchNextPage } = useStockLedger(filter)
  if (isLoading) return <Skeleton className='h-32 w-full' />
  // Lỗi cả bảng chỉ khi chưa có dữ liệu; lỗi "Xem thêm" giữ bảng, báo nhỏ + Thử lại ở chân bảng.
  if (isError && !data) return <p className='text-destructive p-2 text-sm'>Không tải được sổ kho</p>
  const rows = data?.pages.flatMap((p) => p.items) ?? []
  // BE cũ không trả số này → ẩn cột thay vì hiện ô trống.
  const showBalance = !!productBalance && rows.some((r) => r.productBalanceAfter !== null)
  // Không lọc chi nhánh (Tất cả / Toàn chuỗi) → cột Chi nhánh đứng đầu; lọc theo lô thì lô đã gắn một chi nhánh.
  const showBranch = !filter.branchId && !filter.batchId
  if (rows.length === 0) return <p className='text-muted-foreground p-2 text-sm'>{emptyText ?? 'Chưa có giao dịch kho'}</p>
  return (
    <div className='space-y-2'>
      <Table>
        <TableHeader>
          <TableRow>
            {showBranch && <TableHead>Chi nhánh</TableHead>}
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
                title='Tồn tổng mọi lô của thuốc tại chi nhánh sau giao dịch (gồm lô cách ly/thu hồi)'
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
              {showBranch && <TableCell><BranchCodeName branchId={m.branchId} /></TableCell>}
              <TableCell className='whitespace-nowrap'>{formatDateTime(m.occurredAt)}</TableCell>
              <TableCell>{movementTypeLabel(m)}</TableCell>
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
                  {m.productBalanceAfter === null ? '—' : m.productBalanceAfter.toLocaleString('vi-VN')}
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
        <div className='flex flex-col items-center gap-1'>
          {isFetchNextPageError && !isFetchingNextPage && <span className='text-destructive text-xs'>Không tải thêm được</span>}
          <Button variant='outline' size='sm' disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
            {isFetchingNextPage ? 'Đang tải…' : isFetchNextPageError ? 'Thử lại' : 'Xem thêm'}
          </Button>
        </div>
      )}
    </div>
  )
}
