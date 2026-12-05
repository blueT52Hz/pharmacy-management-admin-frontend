import { useState } from 'react'
import { ArrowDown, Info, Loader2 } from 'lucide-react'
import type { StaffReport } from '@/api/contract'
import { useStaffReport } from '@/api/hooks/use-reports'
import { isRealDomain } from '@/api/real-domains'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { useCan } from '@/hooks/use-can'
import { lastDaysRange } from '@/lib/date-range'
import { formatMoney, todayIso } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { ConfigDrawer } from '@/components/config-drawer'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { KpiCard } from '@/components/kpi-card'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { BranchMultiSelect, DateRangeFilter, type DateRange } from '@/features/reports/components/report-filters'
import { ReportQueryGate } from '@/features/reports/components/report-query-gate'
import { useReportBranchFilter } from '@/features/reports/report-branch-filter'
import {
  marginPct,
  profitTotals,
  revenueShare,
  sortStaff,
  staffRangeIssue,
  type StaffSortKey,
} from './staff-report-calc'

const qty = (n: number) => n.toLocaleString('vi-VN')
const pct = (n: number | null) =>
  n === null ? '-' : `${n.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
const neg = (n: number) => (n < 0 ? 'text-destructive' : undefined)

/**
 * Màn "Báo cáo nhân viên" (BE Đợt 4, `GET /reports/staff`, ≤ 92 ngày): doanh thu, số hoá đơn, huỷ/hoàn, giá vốn, lãi
 * gộp theo người lập đơn. Quyền `report:read` (ADMIN + PM; PM chỉ chi nhánh mình).
 */
export function StaffReportPage() {
  const canView = useCan('report:read')
  const scope = useBranchViewScope()
  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>
      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='staff-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Báo cáo nhân viên</h2>
          <p className='text-muted-foreground'>Doanh thu, số hoá đơn và lãi gộp theo nhân viên bán hàng</p>
        </div>
        {!canView ? (
          <ForbiddenNotice what='báo cáo' />
        ) : !isRealDomain('report') ? (
          <Alert>
            <AlertTitle>Màn này cần dữ liệu báo cáo thật</AlertTitle>
            <AlertDescription>Bật domain `report` (VITE_REAL_DOMAINS) để xem báo cáo nhân viên từ hệ thống.</AlertDescription>
          </Alert>
        ) : !scope.ready ? (
          // Chưa xác định chi nhánh: chưa gọi API (tránh ngầm gửi yêu cầu toàn chuỗi).
          <Skeleton className='h-72 w-full' />
        ) : (
          // key: đổi phạm vi (chi nhánh / Toàn chuỗi) → bỏ lựa chọn chi nhánh tay, về mặc định của phạm vi mới.
          <StaffReportBody key={scope.branchId ?? 'chain'} scopeBranchId={scope.branchId} />
        )}
      </Main>
    </>
  )
}

/** Mặc định theo phạm vi: Toàn chuỗi → gộp cả chuỗi; chi nhánh → chi nhánh đang xem. */
function StaffReportBody({ scopeBranchId }: { scopeBranchId: string | null }) {
  const [range, setRange] = useState<DateRange>(() => lastDaysRange(30))
  const { branches, effective, branchIds, setPicked } = useReportBranchFilter(scopeBranchId)

  // Chặn trước luật BE (≤ 92 ngày, không tương lai) — khỏi gọi API chỉ để nhận 1002.
  const issue = staffRangeIssue(range.from, range.to, todayIso())
  const { data, isLoading, isFetching, error } = useStaffReport({ ...range, branchIds }, !issue)

  return (
    <>
      <div data-tour='staff-filters' className='flex flex-wrap items-center gap-2'>
        <DateRangeFilter range={range} onChange={setRange} />
        {branches.length > 1 && <BranchMultiSelect branches={branches} selected={effective} onChange={setPicked} />}
        {isFetching && !isLoading && <Loader2 className='text-muted-foreground size-4 animate-spin' />}
      </div>
      {issue ? (
        <Alert>
          <AlertTitle>Khoảng ngày chưa hợp lệ</AlertTitle>
          <AlertDescription>{issue}.</AlertDescription>
        </Alert>
      ) : (
        <ReportQueryGate isLoading={isLoading} error={error}>
          {data && <StaffReportContent report={data} />}
        </ReportQueryGate>
      )}
    </>
  )
}

const COLUMNS: { key: StaffSortKey; label: string }[] = [
  { key: 'orderCount', label: 'Số HĐ' },
  { key: 'revenue', label: 'Doanh thu' },
  { key: 'avgOrderValue', label: 'TB / HĐ' },
  { key: 'cancelledCount', label: 'Huỷ' },
  { key: 'refundAmount', label: 'Tiền hoàn' },
  { key: 'grossProfit', label: 'Lãi gộp' },
]

export function StaffReportContent({ report }: { report: StaffReport }) {
  const [sortKey, setSortKey] = useState<StaffSortKey>('revenue')
  const { totals } = report
  const profit = profitTotals(report)
  const rows = sortStaff(report.byStaff, sortKey)

  if (report.byStaff.length === 0) {
    return (
      <Card>
        <CardContent className='py-14 text-center'>
          <p className='font-medium'>Không có hoá đơn nào trong khoảng thời gian đã chọn</p>
          <p className='text-muted-foreground text-sm'>Chọn khoảng ngày khác hoặc thêm chi nhánh.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className='space-y-4'>
      <div data-tour='staff-note' className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
        <Info className='mt-0.5 size-4 shrink-0' />
        <p>
          Tính theo người lập hoá đơn. Doanh thu là tiền thực giữ lại: hoá đơn huỷ sau khi thu bị trừ số tiền đã hoàn vào
          ngày bán gốc (như báo cáo Doanh thu). Lãi gộp = doanh thu − giá vốn. Số liệu có thể trễ tối đa 1 phút.
        </p>
      </div>

      <div data-tour='staff-kpis' className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <KpiCard label='Doanh thu' value={formatMoney(totals.revenue)} note={`${qty(report.byStaff.length)} nhân viên`} />
        <KpiCard label='Số hoá đơn' value={totals.orderCount} />
        <KpiCard
          label='Lãi gộp'
          value={formatMoney(profit.grossProfit)}
          tone={neg(profit.grossProfit)}
          note={`Tỉ lệ lãi gộp ${pct(profit.marginPct)} · giá vốn ${formatMoney(profit.cogs)}`}
        />
        <KpiCard
          label='Huỷ / hoàn tiền'
          value={formatMoney(totals.refundAmount)}
          tone={totals.refundAmount > 0 ? 'text-destructive' : undefined}
          note={`${qty(totals.cancelledCount)} hoá đơn huỷ`}
        />
      </div>

      <Card data-tour='staff-table'>
        <CardHeader>
          <CardTitle>Theo nhân viên</CardTitle>
          <CardDescription>Bấm tiêu đề cột để sắp xếp (giảm dần)</CardDescription>
        </CardHeader>
        <CardContent className='overflow-x-auto'>
          <Table className='min-w-4xl'>
            <TableHeader>
              <TableRow>
                <TableHead className='w-8'>#</TableHead>
                <TableHead>Nhân viên</TableHead>
                <TableHead>Chi nhánh</TableHead>
                {COLUMNS.map((c) => (
                  <TableHead key={c.key} className='text-end'>
                    <button
                      type='button'
                      className={cn('inline-flex items-center gap-1 hover:underline', sortKey === c.key && 'text-foreground font-semibold')}
                      aria-sort={sortKey === c.key ? 'descending' : undefined}
                      onClick={() => setSortKey(c.key)}
                    >
                      {c.label}
                      {sortKey === c.key && <ArrowDown className='size-3' />}
                    </button>
                  </TableHead>
                ))}
                <TableHead className='text-end'>Tỉ lệ lãi</TableHead>
                <TableHead className='w-40'>Tỉ trọng doanh thu</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((s, i) => {
                const share = revenueShare(s, totals.revenue)
                return (
                  <TableRow key={s.staffId}>
                    <TableCell>{i + 1}</TableCell>
                    <TableCell className='max-w-52 truncate font-medium' title={s.staffName}>{s.staffName}</TableCell>
                    <TableCell className='text-muted-foreground max-w-44 truncate' title={s.branchName ?? undefined}>
                      {s.branchName ?? 'Nhiều chi nhánh'}
                    </TableCell>
                    <TableCell className='text-end tabular-nums'>{qty(s.orderCount)}</TableCell>
                    <TableCell className={cn('text-end font-medium tabular-nums', neg(s.revenue))}>{formatMoney(s.revenue)}</TableCell>
                    <TableCell className='text-end tabular-nums'>{formatMoney(Math.round(s.avgOrderValue))}</TableCell>
                    <TableCell className='text-end tabular-nums'>{qty(s.cancelledCount)}</TableCell>
                    <TableCell className='text-end tabular-nums'>{formatMoney(s.refundAmount)}</TableCell>
                    <TableCell className={cn('text-end tabular-nums', neg(s.grossProfit))}>{formatMoney(s.grossProfit)}</TableCell>
                    <TableCell className={cn('text-end tabular-nums', neg(s.grossProfit))}>{pct(marginPct(s.revenue, s.grossProfit))}</TableCell>
                    <TableCell>
                      <div className='flex items-center gap-2'>
                        <div className='bg-muted h-2 flex-1 overflow-hidden rounded-full'>
                          <div className='bg-primary h-full rounded-full' style={{ width: `${share}%` }} />
                        </div>
                        <span className='text-muted-foreground w-12 text-end text-xs tabular-nums'>{pct(Math.round(share * 10) / 10)}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
