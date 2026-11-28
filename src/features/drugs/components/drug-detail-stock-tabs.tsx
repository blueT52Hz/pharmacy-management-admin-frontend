import { useBranches } from '@/api/hooks/use-branches'
import { useDrugLots, useDrugStockByBranch } from '@/api/hooks/use-drug-detail'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { cn } from '@/lib/utils'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { BatchStatusBadge } from '@/components/stock-ledger/batch-status-badge'
import { Badge } from '@/components/ui/badge'
import { ExpiryBadge } from '@/components/expiry-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { DrugBranchMinStock } from './drug-detail-branch-min-stock'
import { DrugLotRowActions } from './drug-lot-row-actions'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

/** Tab Tồn kho: tồn (đơn vị gốc) theo từng chi nhánh + dòng tổng. */
export function DrugBranchStockTab({ drugId, minStock }: { drugId: string; minStock: number }) {
  const selected = useBranchViewScope().branchId
  const { data, isLoading } = useDrugStockByBranch(drugId)
  const { data: branches } = useBranches()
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
  // Chế độ BE: có cột Bán được/Ngưỡng; branchName của BE là mã chi nhánh → tra tên, fallback mã.
  const isBe = data.some((r) => r.sellable !== undefined)
  const nameOf = (r: (typeof data)[number]) =>
    isBe ? (branches?.find((b) => b.code === r.branchName || b.id === r.branchId)?.name ?? r.branchName) : r.branchName
  const totalSellable = data.reduce((sum, r) => sum + (r.sellable ?? 0), 0)
  return (
    <>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Chi nhánh</TableHead>
          <TableHead className='text-end'>Tồn (đơn vị cơ bản)</TableHead>
          {isBe && <TableHead className='text-end'>Bán được</TableHead>}
          {isBe && <TableHead className='text-end'>Ngưỡng</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((r) => (
          <TableRow key={r.branchId} className={cn(r.branchId === selected && 'bg-muted')}>
            <TableCell>{nameOf(r)}</TableCell>
            <TableCell className='text-end tabular-nums'>{r.qtyOnHand.toLocaleString('vi-VN')}</TableCell>
            {isBe && <TableCell className='text-end tabular-nums'>{(r.sellable ?? 0).toLocaleString('vi-VN')}</TableCell>}
            {isBe && (
              <TableCell className='text-end tabular-nums'>
                <span className='inline-flex items-center justify-end gap-2'>
                  {r.isLow && <Badge variant='destructive'>Dưới ngưỡng</Badge>}
                  {(r.minStockLevel ?? 0).toLocaleString('vi-VN')}
                </span>
              </TableCell>
            )}
          </TableRow>
        ))}
        <TableRow className='font-medium'>
          <TableCell>Tổng</TableCell>
          <TableCell className='text-end tabular-nums'>{total.toLocaleString('vi-VN')}</TableCell>
          {isBe && <TableCell className='text-end tabular-nums'>{totalSellable.toLocaleString('vi-VN')}</TableCell>}
          {isBe && <TableCell />}
        </TableRow>
      </TableBody>
    </Table>
    {minStockBlock}
    </>
  )
}

/** Tab Lô – HSD: các lô còn tồn tại chi nhánh đang chọn (FEFO). Chế độ BE: menu cách ly/thu hồi/mở khoá lô. */
export function DrugLotsTab({ drugId, drugName }: { drugId: string; drugName: string }) {
  // Toàn chuỗi → null: hiện "Chọn chi nhánh để xem lô", không ngầm dùng chi nhánh làm việc.
  const branchId = useBranchViewScope().branchId
  const { data, isLoading } = useDrugLots(drugId, branchId, true)
  const isBe = (data ?? []).some((x) => x.status !== undefined)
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
          {isBe && <TableHead>Trạng thái</TableHead>}
          <TableHead className='text-end'>Tồn</TableHead>
          {isBe && <TableHead className='w-10' />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map(({ lot, qtyOnHand, status }) => (
          <TableRow key={lot.id}>
            <TableCell>{formatLotNumber(lot.lotNumber)}</TableCell>
            <TableCell>{formatIsoDate(lot.mfgDate)}</TableCell>
            <TableCell>
              <span className='inline-flex items-center gap-2'>
                {formatIsoDate(lot.expDate)}
                <ExpiryBadge expDate={lot.expDate} />
              </span>
            </TableCell>
            {isBe && <TableCell>{status && <BatchStatusBadge status={status} />}</TableCell>}
            <TableCell className='text-end tabular-nums'>{qtyOnHand.toLocaleString('vi-VN')}</TableCell>
            {isBe && (
              <TableCell className='py-1'>
                {/* BE: lot.id = id lô BE (theo chi nhánh). */}
                {status && (
                  <DrugLotRowActions target={{ batchId: lot.id, drugId, drugName, lotNumber: lot.lotNumber, status }} />
                )}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
