import { useLiveExpiryCounts } from '@/api/hooks/use-live-stock'
import { useInventoryReport, useSalesReport } from '@/api/hooks/use-reports'
import { useInTransitStock } from '@/api/hooks/use-stock'
import type { InventoryReport, SalesReport } from '@/api/contract'
import { useCan, useCanSeeCost } from '@/hooks/use-can'
import { lastDaysRange } from '@/lib/date-range'
import { formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { buildBranchBreakdown } from '../lib/dashboard-scope'
import { ScopeTag } from './scope-heading'

type BranchRef = { id: string; name: string }
/** `branches`: chi nhánh đang hoạt động (mỗi chi nhánh một dòng); `allBranches`: kể cả đã ngừng (lấy tên). */
type BreakdownProps = { branches: readonly BranchRef[]; allBranches: readonly BranchRef[]; label: string }

/**
 * Toàn chuỗi: số theo từng chi nhánh. Dùng lại đúng các query của thẻ phía trên (cùng queryKey → không gọi thêm):
 * cận hạn (`/stock/reports/expiry-summary` có byBranch), hàng đi đường, doanh thu 30 ngày + giá trị tồn (`/reports`,
 * bảng rollup — chỉ khi có report:read).
 */
export function BranchBreakdown({ branches, allBranches, label }: BreakdownProps) {
  const canViewReports = useCan('report:read')
  return canViewReports ? (
    <BranchBreakdownWithReports branches={branches} allBranches={allBranches} label={label} />
  ) : (
    <BranchBreakdownTable branches={branches} allBranches={allBranches} label={label} />
  )
}

function BranchBreakdownWithReports({ branches, allBranches, label }: BreakdownProps) {
  const { data: sales } = useSalesReport(lastDaysRange(30))
  const { data: inventory } = useInventoryReport()
  return <BranchBreakdownTable branches={branches} allBranches={allBranches} label={label} sales={sales} inventory={inventory} />
}

function BranchBreakdownTable({
  branches,
  allBranches,
  label,
  sales,
  inventory,
}: BreakdownProps & { sales?: SalesReport; inventory?: InventoryReport }) {
  const expiry = useLiveExpiryCounts(null, { enabled: true })
  const { data: inTransit = [] } = useInTransitStock(null, { enabled: true })
  // Giá trị tồn theo giá nhập — người không có quyền xem giá nhập không thấy cột.
  const seeCost = useCanSeeCost()
  const rows = buildBranchBreakdown({ branches, allBranches, expiry: expiry.byBranch, inTransit, sales, inventory })
  const hasSales = rows.some((r) => r.revenue !== undefined)
  const hasStock = seeCost && rows.some((r) => r.stockValue !== undefined)

  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex flex-wrap items-center gap-2'>
          Theo chi nhánh
          <ScopeTag label={label} chain />
        </CardTitle>
        <CardDescription>
          Lô cận hạn/hết hạn và hàng đang chuyển tới từng chi nhánh
          {hasSales && '; doanh thu và số hoá đơn 30 ngày gần nhất'}
          {hasStock && '; giá trị tồn theo giá nhập lô'}
        </CardDescription>
      </CardHeader>
      <CardContent className='overflow-x-auto'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Chi nhánh</TableHead>
              <TableHead className='text-end'>Lô hết hạn</TableHead>
              <TableHead className='text-end'>Cận hạn ≤ 30 ngày</TableHead>
              <TableHead className='text-end'>Đang chuyển đến</TableHead>
              {hasSales && <TableHead className='text-end'>Doanh thu 30 ngày</TableHead>}
              {hasSales && <TableHead className='text-end'>Số hoá đơn</TableHead>}
              {hasStock && <TableHead className='text-end'>Giá trị tồn</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.branchId}>
                <TableCell className='font-medium'>{r.branchName}</TableCell>
                <TableCell className={cn('text-end tabular-nums', r.expired > 0 && 'text-destructive')}>
                  {r.expired.toLocaleString('vi-VN')}
                </TableCell>
                <TableCell className={cn('text-end tabular-nums', r.critical > 0 && 'text-destructive')}>
                  {r.critical.toLocaleString('vi-VN')}
                </TableCell>
                <TableCell className='text-end tabular-nums'>{r.incomingQty.toLocaleString('vi-VN')}</TableCell>
                {hasSales && <TableCell className='text-end tabular-nums'>{formatMoney(r.revenue ?? 0)}</TableCell>}
                {hasSales && (
                  <TableCell className='text-end tabular-nums'>{(r.orderCount ?? 0).toLocaleString('vi-VN')}</TableCell>
                )}
                {hasStock && <TableCell className='text-end tabular-nums'>{formatMoney(r.stockValue ?? 0)}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
