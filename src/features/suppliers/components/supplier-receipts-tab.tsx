import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useCanSeeCost } from '@/hooks/use-can'
import { GOODS_RECEIPT_STATUS_LABELS } from '@/api/contract'
import { FileDown } from 'lucide-react'
import { toast } from 'sonner'
import { fetchSupplierReceiptsAll, useSupplierReceipts } from '@/api/hooks/use-suppliers'
import { downloadCsv } from '@/lib/download-csv'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { money } from './suppliers-columns'


/** Tab "Lịch sử nhập hàng": phiếu nhập của NCC ở mọi chi nhánh user xem được; bấm mã mở phiếu. */
export function SupplierReceiptsTab({ supplierId, supplierCode }: { supplierId: string; supplierCode: string }) {
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, refetch } = useSupplierReceipts(supplierId, page)
  // Không có quyền xem giá nhập: tiền phiếu = null ở BE (K8) → bỏ cột Tổng cộng.
  const seeCost = useCanSeeCost()
  /** Xuất file lịch sử nhập (KiotViet có nút này dưới tab). */
  const exportFile = async () => {
    try {
      const rows = await fetchSupplierReceiptsAll(supplierId)
      downloadCsv(
        `LichSuNhapHang_${supplierCode}`,
        ['Mã phiếu', 'Thời gian', 'Chi nhánh', 'Người tạo', ...(seeCost ? ['Tổng cộng'] : []), 'Trạng thái'],
        rows.map((r) => [
          r.code, formatDocDateTime(r.receiptDate), r.branchName,
          r.createdByName, ...(seeCost ? [Math.round(r.totalAmount)] : []), GOODS_RECEIPT_STATUS_LABELS[r.status],
        ])
      )
    } catch {
      toast.error('Không xuất được file lịch sử nhập')
    }
  }
  if (isError && !data)
    return (
      <div className='py-8 text-center text-sm'>
        <p className='text-destructive'>Không tải được lịch sử nhập hàng</p>
        <Button variant='link' size='sm' onClick={() => refetch()}>Thử lại</Button>
      </div>
    )
  if (isLoading || !data) return <Skeleton className='h-32' />
  if (data.total === 0) return <p className='text-muted-foreground py-8 text-center text-sm'>Chưa có phiếu nhập nào</p>
  const last = Math.ceil(data.total / data.pageSize)
  const start = (page - 1) * data.pageSize + 1

  return (
    <div className='space-y-2'>
      <div className='bg-background overflow-auto rounded-md border'>
        <table className='w-full text-sm'>
          <thead className='bg-muted/50 text-muted-foreground text-xs'>
            <tr className='[&>th]:px-3 [&>th]:py-2 [&>th]:text-start [&>th]:font-semibold'>
              <th>Mã phiếu</th><th>Thời gian</th><th>Chi nhánh</th><th>Người tạo</th>
              {seeCost && <th className='!text-end'>Tổng cộng</th>}<th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((r) => (
              <tr key={r.id} className='border-t [&>td]:px-3 [&>td]:py-1.5'>
                <td>
                  <Link to='/goods-receipts/$id' params={{ id: r.id }} className='text-primary font-medium hover:underline'>{r.code}</Link>
                </td>
                {/* Có giờ (lúc xác nhận) như KiotViet; phiếu chưa xác nhận chỉ có ngày nhập. */}
                <td>{formatDocDateTime(r.receiptDate)}</td>
                <td>{r.branchName}</td>
                <td>{r.createdByName || '-'}</td>
                {seeCost && <td className='text-end tabular-nums'>{money(r.totalAmount)}</td>}
                <td><Badge variant='outline'>{GOODS_RECEIPT_STATUS_LABELS[r.status]}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
        <div className='flex items-center gap-2'>
          <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
          <Button variant='outline' size='sm' disabled={page >= last} onClick={() => setPage(page + 1)}>Sau</Button>
          <span className='text-muted-foreground'>{start} - {start + data.items.length - 1} trong {data.total} phiếu</span>
        </div>
        <Button variant='outline' size='sm' onClick={exportFile}><FileDown className='size-4' /> Xuất file</Button>
      </div>
    </div>
  )
}
