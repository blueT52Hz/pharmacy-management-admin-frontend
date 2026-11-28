import { Link } from '@tanstack/react-router'
import { useSupplierReceipts } from '@/api/hooks/use-reports'
import type { ReportRange } from '@/api/contract'
import { formatDateTime, formatMoney } from '@/lib/format-display'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const RECEIPT_LIMIT = 200
const money = (n: number | null) => (n === null ? '—' : formatMoney(n))

export interface ReceiptsScope {
  /** Hiện cột "Nhà cung cấp" (mở từ dòng chi nhánh). */
  showSupplier?: boolean
  /** Hiện cột "Chi nhánh" (mở từ dòng NCC khi xem nhiều chi nhánh). */
  showBranch?: boolean
}

/**
 * Danh sách phiếu nhập của một NCC hoặc một chi nhánh trong kỳ báo cáo; chỉ tải khi component được mount
 * (người dùng mở dòng). Mã phiếu là link sang màn phiếu nhập.
 */
export function SupplierReceiptsList({
  range,
  supplierId,
  showSupplier,
  showBranch,
}: { range: ReportRange; supplierId?: string } & ReceiptsScope) {
  const { data, isLoading, error } = useSupplierReceipts({ ...range, supplierId, limit: RECEIPT_LIMIT })

  if (isLoading) return <Skeleton className='h-24 w-full' />
  if (error) return <p className='text-destructive py-3 text-sm'>Không tải được danh sách phiếu nhập.</p>
  if (!data || data.items.length === 0) {
    return <p className='text-muted-foreground py-3 text-center text-sm'>Không có phiếu nhập trong kỳ</p>
  }
  const totalAmount = data.items.reduce((a, i) => a + i.totalAmount, 0)
  const truncated = data.total > data.items.length
  return (
    <div className='space-y-2'>
      <p className='text-muted-foreground text-xs'>
        Số liệu theo từng phiếu, tính đến hôm nay — không cộng bằng cột Đã trả / Nợ cuối kỳ của dòng trên.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Mã phiếu</TableHead>
            <TableHead>Ngày</TableHead>
            {showSupplier && <TableHead>Nhà cung cấp</TableHead>}
            {showBranch && <TableHead>Chi nhánh</TableHead>}
            <TableHead className='text-end'>Tiền nhập</TableHead>
            <TableHead className='text-end' title='Phiếu trả hàng NCC gắn với phiếu nhập này'>Trả hàng gắn phiếu (tới nay)</TableHead>
            <TableHead className='text-end' title='Tổng tiền đã trả cho phiếu tới thời điểm hiện tại'>Đã trả (tới nay)</TableHead>
            <TableHead className='text-end' title='Tiền nhập − trả hàng gắn phiếu − đã trả'>Còn nợ phiếu</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.items.map((r) => (
            <TableRow key={r.id}>
              <TableCell>
                <Link to='/goods-receipts/$id' params={{ id: r.id }} className='text-primary font-mono font-medium hover:underline'>
                  {r.code}
                </Link>
              </TableCell>
              <TableCell className='whitespace-nowrap'>{formatDateTime(r.confirmedAt)}</TableCell>
              {showSupplier && <TableCell className='max-w-56 truncate' title={r.supplierName}>{r.supplierName}</TableCell>}
              {showBranch && <TableCell className='max-w-56 truncate' title={r.branchName}>{r.branchName}</TableCell>}
              <TableCell className='text-end tabular-nums'>{formatMoney(r.totalAmount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{formatMoney(r.returnAmount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{money(r.paidAmount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{money(r.remaining)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2 + (showSupplier ? 1 : 0) + (showBranch ? 1 : 0)}>
              {truncated ? `Tổng ${data.items.length} phiếu đang hiển thị / ${data.total}` : `Tổng ${data.items.length} phiếu`}
            </TableCell>
            <TableCell className='text-end tabular-nums'>{formatMoney(totalAmount)}</TableCell>
            <TableCell colSpan={3} />
          </TableRow>
        </TableFooter>
      </Table>
      {truncated && (
        <p className='text-muted-foreground text-xs'>
          Hiển thị {data.items.length}/{data.total} phiếu mới nhất; thu hẹp khoảng ngày để xem đủ.
        </p>
      )}
    </div>
  )
}
