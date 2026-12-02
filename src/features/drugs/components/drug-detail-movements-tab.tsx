import { useEffect, useState } from 'react'
import { STOCK_MOVEMENT_LABELS } from '@/api/contract'
import { useDrugMovements } from '@/api/hooks/use-drug-detail'
import { formatLotNumber } from '@/lib/default-lot'
import { formatIsoDate } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { isRealDomain } from '@/api/real-domains'
import { StockMovementsList } from '@/components/stock-ledger/stock-movements-list'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

/** Tab Thẻ kho: lịch sử biến động của hàng tại chi nhánh đang chọn. */
export function DrugDetailMovementsTab({ drugId }: { drugId: string }) {
  // Toàn chuỗi → null: hiện "Chọn chi nhánh để xem thẻ kho", không ngầm dùng chi nhánh làm việc.
  const branchId = useBranchViewScope().branchId
  const [page, setPage] = useState(1)
  // Đổi chi nhánh → về trang 1 (chi nhánh mới có thể ít trang hơn).
  useEffect(() => setPage(1), [branchId])
  const { data, isLoading } = useDrugMovements(drugId, branchId, page)
  if (!branchId) return <p className='text-muted-foreground p-2 text-sm'>Chọn chi nhánh để xem thẻ kho</p>
  // Stock thật: sổ kho BE (cursor, "Xem thêm"); mock giữ phân trang cũ bên dưới.
  if (isRealDomain('stock')) return <StockMovementsList productId={drugId} branchId={branchId} hideProduct productBalance />
  if (isLoading) return <Skeleton className='h-32 w-full' />
  if (!data || data.total === 0) return <p className='text-muted-foreground p-2 text-sm'>Chưa có giao dịch kho tại chi nhánh này</p>
  const pages = Math.ceil(data.total / data.pageSize)
  return (
    <div className='space-y-2'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Thời gian</TableHead>
            <TableHead>Loại</TableHead>
            <TableHead>Chứng từ</TableHead>
            <TableHead>Lô</TableHead>
            <TableHead className='text-end'>SL</TableHead>
            <TableHead className='text-end'>Tồn sau</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.items.map((m) => (
            <TableRow key={m.id}>
              <TableCell>{formatIsoDate(m.occurredAt.slice(0, 10))}</TableCell>
              <TableCell>{STOCK_MOVEMENT_LABELS[m.type]}</TableCell>
              <TableCell className='font-mono text-xs'>{m.refCode}</TableCell>
              <TableCell>{formatLotNumber(m.lotNumber)}</TableCell>
              <TableCell className={cn('text-end tabular-nums', m.qtyDelta < 0 ? 'text-destructive' : 'text-emerald-600')}>
                {m.qtyDelta > 0 ? '+' : ''}{m.qtyDelta.toLocaleString('vi-VN')}
              </TableCell>
              <TableCell className='text-end tabular-nums'>{m.balanceAfter.toLocaleString('vi-VN')}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pages > 1 && (
        <div className='flex items-center justify-end gap-2 text-sm'>
          <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</Button>
          <span className='whitespace-nowrap'>Trang {page}/{pages}</span>
          <Button variant='outline' size='sm' disabled={page >= pages} onClick={() => setPage(page + 1)}>Sau</Button>
        </div>
      )}
    </div>
  )
}
