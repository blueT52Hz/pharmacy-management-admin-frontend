import { useDrugLots, useDrugStockByBranch } from '@/api/hooks/use-drug-detail'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { ExpiryBadge } from '@/components/expiry-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { DrugBranchMinStock } from './drug-detail-branch-min-stock'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

/** Tab Tồn kho: tồn (đơn vị gốc) theo từng chi nhánh + dòng tổng. */
export function DrugBranchStockTab({ drugId, minStock }: { drugId: string; minStock: number }) {
  const selected = useBranchStore((s) => s.selectedBranchId)
  const { data, isLoading } = useDrugStockByBranch(drugId)
  // Khối ngưỡng tồn theo chi nhánh luôn hiện dưới bảng tồn (kể cả khi chưa có dữ liệu tồn).
  const minStockBlock = <DrugBranchMinStock drugId={drugId} minStock={minStock} />
  if (isLoading) return <Skeleton className='h-24 w-full' />
  if (!data || data.length === 0)
    return (
      <>
        <p className='text-muted-foreground p-2 text-sm'>Chưa có dữ liệu tồn kho</p>
        {minStockBlock}
      </>
    )
  const total = data.reduce((sum, r) => sum + r.qtyOnHand, 0)
  return (
    <>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Chi nhánh</TableHead>
          <TableHead className='text-end'>Tồn (đơn vị gốc)</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((r) => (
          <TableRow key={r.branchId} className={cn(r.branchId === selected && 'bg-muted')}>
            <TableCell>{r.branchName}</TableCell>
            <TableCell className='text-end tabular-nums'>{r.qtyOnHand.toLocaleString('vi-VN')}</TableCell>
          </TableRow>
        ))}
        <TableRow className='font-medium'>
          <TableCell>Tổng</TableCell>
          <TableCell className='text-end tabular-nums'>{total.toLocaleString('vi-VN')}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
    {minStockBlock}
    </>
  )
}

/** Tab Lô – HSD: các lô còn tồn tại chi nhánh đang chọn (FEFO). */
export function DrugLotsTab({ drugId }: { drugId: string }) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data, isLoading } = useDrugLots(drugId, branchId, true)
  if (!branchId) return <p className='text-muted-foreground p-2 text-sm'>Chọn chi nhánh để xem lô</p>
  if (isLoading) return <Skeleton className='h-24 w-full' />
  if (!data || data.length === 0) return <p className='text-muted-foreground p-2 text-sm'>Không còn lô nào có tồn tại chi nhánh này</p>
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Số lô</TableHead>
          <TableHead>NSX</TableHead>
          <TableHead>HSD</TableHead>
          <TableHead className='text-end'>Tồn</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map(({ lot, qtyOnHand }) => (
          <TableRow key={lot.id}>
            <TableCell>{formatLotNumber(lot.lotNumber)}</TableCell>
            <TableCell>{formatIsoDate(lot.mfgDate)}</TableCell>
            <TableCell>
              <span className='inline-flex items-center gap-2'>
                {formatIsoDate(lot.expDate)}
                <ExpiryBadge expDate={lot.expDate} />
              </span>
            </TableCell>
            <TableCell className='text-end tabular-nums'>{qtyOnHand.toLocaleString('vi-VN')}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
