import { Fragment, useState } from 'react'
import { ArrowDown, ChevronRight, Info, Loader2 } from 'lucide-react'
import type { ReportRange, SupplierReport } from '@/api/contract'
import { useSupplierReport } from '@/api/hooks/use-reports'
import { useSuppliers } from '@/api/hooks/use-suppliers'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { BranchMultiSelect, DateRangeFilter, type DateRange } from '@/features/reports/components/report-filters'
import { ReportQueryGate } from '@/features/reports/components/report-query-gate'
import { useReportBranchFilter } from '@/features/reports/report-branch-filter'
import { SupplierReceiptsList } from './supplier-report-receipts'
import { debtHidden, netPurchase, sortSuppliers, supplierRangeIssue, type SupplierSortKey } from './supplier-report-calc'

const ALL = '__all__'
const qty = (n: number) => n.toLocaleString('vi-VN')
/** Trường công nợ bị BE ẩn (null) → "—". */
const money = (n: number | null) => (n === null ? '-' : formatMoney(n))

/**
 * Màn "Báo cáo nhà cung cấp" (BE Đợt 4, `GET /reports/supplier`, ≤ 366 ngày): nhập hàng, trả hàng, đã trả, nợ đầu /
 * cuối kỳ theo NCC + top sản phẩm nhập. Quyền `report:read`; công nợ cần thêm `supplier-debt:read` (thiếu → "—").
 */
export function SupplierReportPage() {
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
        <div data-tour='supplier-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Báo cáo nhà cung cấp</h2>
          <p className='text-muted-foreground'>Nhập hàng, trả hàng và công nợ với từng nhà cung cấp</p>
        </div>
        {!canView ? (
          <ForbiddenNotice what='báo cáo' />
        ) : !isRealDomain('report') ? (
          <Alert>
            <AlertTitle>Màn này cần dữ liệu báo cáo thật</AlertTitle>
            <AlertDescription>Bật domain `report` (VITE_REAL_DOMAINS) để xem báo cáo nhà cung cấp từ hệ thống.</AlertDescription>
          </Alert>
        ) : !scope.ready ? (
          // Chưa xác định chi nhánh: chưa gọi API (tránh ngầm gửi yêu cầu toàn chuỗi).
          <Skeleton className='h-72 w-full' />
        ) : (
          // key: đổi phạm vi (chi nhánh / Toàn chuỗi) → bỏ lựa chọn chi nhánh tay, về mặc định của phạm vi mới.
          <SupplierReportBody key={scope.branchId ?? 'chain'} scopeBranchId={scope.branchId} />
        )}
      </Main>
    </>
  )
}

/** Mặc định theo phạm vi: Toàn chuỗi → gộp cả chuỗi (kèm bảng theo chi nhánh); chi nhánh → chi nhánh đang xem. */
function SupplierReportBody({ scopeBranchId }: { scopeBranchId: string | null }) {
  const [range, setRange] = useState<DateRange>(() => lastDaysRange(30))
  const [supplierId, setSupplierId] = useState<string | undefined>()
  const { branches, effective, branchIds, setPicked } = useReportBranchFilter(scopeBranchId)
  const { data: suppliers = [] } = useSuppliers()

  const issue = supplierRangeIssue(range.from, range.to, todayIso())
  const { data, isLoading, isFetching, error } = useSupplierReport({ ...range, branchIds, supplierId }, !issue)

  return (
    <>
      <div data-tour='supplier-filters' className='flex flex-wrap items-center gap-2'>
        <DateRangeFilter range={range} onChange={setRange} />
        {branches.length > 1 && <BranchMultiSelect branches={branches} selected={effective} onChange={setPicked} />}
        <Select value={supplierId ?? ALL} onValueChange={(v) => setSupplierId(v === ALL ? undefined : v)}>
          <SelectTrigger size='sm' className='w-60' aria-label='Nhà cung cấp'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Mọi nhà cung cấp</SelectItem>
            {[...suppliers]
              .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
              .map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        {isFetching && !isLoading && <Loader2 className='text-muted-foreground size-4 animate-spin' />}
      </div>
      {issue ? (
        <Alert>
          <AlertTitle>Khoảng ngày chưa hợp lệ</AlertTitle>
          <AlertDescription>{issue}.</AlertDescription>
        </Alert>
      ) : (
        <ReportQueryGate isLoading={isLoading} error={error}>
          {data && <SupplierReportContent report={data} query={{ ...range, branchIds }} />}
        </ReportQueryGate>
      )}
    </>
  )
}

const COLUMNS: { key: SupplierSortKey | null; label: string; title?: string }[] = [
  { key: 'receiptCount', label: 'Phiếu nhập' },
  { key: 'purchaseAmount', label: 'Tiền nhập' },
  { key: 'returnAmount', label: 'Trả hàng' },
  { key: null, label: 'Nợ đầu kỳ' },
  { key: 'paidAmount', label: 'Đã trả' },
  { key: null, label: 'Điều chỉnh', title: 'Điều chỉnh công nợ thủ công trong kỳ' },
  { key: 'closingDebt', label: 'Nợ cuối kỳ' },
]

/** `query` (kỳ + chi nhánh của báo cáo) có thì bấm dòng NCC / chi nhánh sẽ mở danh sách phiếu nhập. */
export function SupplierReportContent({ report, query }: { report: SupplierReport; query?: ReportRange }) {
  const [openSupplier, setOpenSupplier] = useState<string | null>(null)
  const [sortKey, setSortKey] = useState<SupplierSortKey>('purchaseAmount')
  const { totals } = report
  const hidden = debtHidden(report)
  const rows = sortSuppliers(report.bySupplier, sortKey)

  if (report.bySupplier.length === 0) {
    return (
      <Card>
        <CardContent className='py-14 text-center'>
          <p className='font-medium'>Không có giao dịch với nhà cung cấp trong khoảng thời gian đã chọn</p>
          <p className='text-muted-foreground text-sm'>Không có phiếu nhập, trả hàng hay thanh toán nào.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className='space-y-4'>
      <div data-tour='supplier-note' className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
        <Info className='mt-0.5 size-4 shrink-0' />
        <p>
          Nợ cuối kỳ = nợ đầu kỳ + tiền nhập − trả hàng − đã trả ± điều chỉnh. Khi "Đến ngày" là hôm nay, nợ cuối kỳ bằng
          cột "Nợ cần trả hiện tại" ở danh sách nhà cung cấp. Chỉ tính phiếu nhập và phiếu trả hàng đã hoàn thành.
          {hidden && ' Bạn không có quyền xem công nợ nhà cung cấp nên các cột nợ / đã trả hiện "-".'}
        </p>
      </div>

      <div data-tour='supplier-kpis' className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <KpiCard
          label='Tiền nhập hàng'
          value={formatMoney(totals.purchaseAmount)}
          note={`${qty(report.bySupplier.reduce((a, s) => a + s.receiptCount, 0))} phiếu nhập · ${qty(report.bySupplier.length)} NCC`}
        />
        <KpiCard
          label='Trả hàng nhà cung cấp'
          value={formatMoney(totals.returnAmount)}
          note={`Nhập ròng ${formatMoney(netPurchase(totals))}`}
        />
        <KpiCard label='Đã trả nhà cung cấp' value={money(totals.paidAmount)} />
        <KpiCard
          label='Nợ cuối kỳ'
          value={money(totals.closingDebt)}
          tone={totals.closingDebt !== null && totals.closingDebt > 0 ? 'text-destructive' : undefined}
          note={hidden ? 'Cần quyền xem công nợ NCC' : `Đầu kỳ ${money(totals.openingDebt)}`}
        />
      </div>

      <Card data-tour='supplier-table'>
        <CardHeader>
          <CardTitle>Theo nhà cung cấp</CardTitle>
          <CardDescription>Bấm tiêu đề cột để sắp xếp (giảm dần); bấm một dòng để xem các phiếu nhập</CardDescription>
        </CardHeader>
        <CardContent className='overflow-x-auto'>
          <Table className='min-w-5xl'>
            <TableHeader>
              <TableRow>
                <TableHead>Nhà cung cấp</TableHead>
                {COLUMNS.map((c) => (
                  <TableHead key={c.label} className='text-end' title={c.title}>
                    {c.key ? (
                      <button
                        type='button'
                        className={cn('inline-flex items-center gap-1 hover:underline', sortKey === c.key && 'text-foreground font-semibold')}
                        aria-sort={sortKey === c.key ? 'descending' : undefined}
                        onClick={() => setSortKey(c.key!)}
                      >
                        {c.label}
                        {sortKey === c.key && <ArrowDown className='size-3' />}
                      </button>
                    ) : (
                      c.label
                    )}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((s) => {
                const open = openSupplier === s.supplierId
                const toggle = () => setOpenSupplier(open ? null : s.supplierId)
                return (
                  <Fragment key={s.supplierId}>
                    <TableRow
                      className={cn(query && 'cursor-pointer', open && 'bg-muted/40')}
                      onClick={query ? toggle : undefined}
                    >
                      <TableCell>
                        <div className='flex items-center gap-1'>
                          {query && (
                            <button
                              type='button'
                              aria-expanded={open}
                              aria-label={`Xem phiếu nhập của ${s.supplierName}`}
                              onClick={(e) => { e.stopPropagation(); toggle() }}
                            >
                              <ChevronRight className={cn('text-muted-foreground size-4 transition-transform', open && 'rotate-90')} />
                            </button>
                          )}
                          <div>
                            <div className='max-w-64 truncate font-medium' title={s.supplierName}>{s.supplierName}</div>
                            <div className='text-muted-foreground font-mono text-xs'>{s.supplierCode}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className='text-end tabular-nums'>{qty(s.receiptCount)}</TableCell>
                      <TableCell className='text-end font-medium tabular-nums'>{formatMoney(s.purchaseAmount)}</TableCell>
                      <TableCell className='text-end tabular-nums'>
                        {formatMoney(s.returnAmount)}
                        {s.returnCount > 0 && <div className='text-muted-foreground text-xs'>{qty(s.returnCount)} phiếu</div>}
                      </TableCell>
                      <TableCell className='text-end tabular-nums'>{money(s.openingDebt)}</TableCell>
                      <TableCell className='text-end tabular-nums'>{money(s.paidAmount)}</TableCell>
                      <TableCell className='text-end tabular-nums'>{money(s.adjustmentAmount)}</TableCell>
                      <TableCell className={cn('text-end font-medium tabular-nums', s.closingDebt !== null && s.closingDebt > 0 && 'text-destructive')}>
                        {money(s.closingDebt)}
                      </TableCell>
                    </TableRow>
                    {open && query && (
                      <TableRow className='hover:bg-transparent'>
                        <TableCell colSpan={COLUMNS.length + 1} className='bg-muted/20 whitespace-normal'>
                          <SupplierReceiptsList range={query} supplierId={s.supplierId} showBranch={report.byBranch.length > 1} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>Tổng</TableCell>
                <TableCell className='text-end tabular-nums'>{qty(report.bySupplier.reduce((a, s) => a + s.receiptCount, 0))}</TableCell>
                <TableCell className='text-end tabular-nums'>{formatMoney(totals.purchaseAmount)}</TableCell>
                <TableCell className='text-end tabular-nums'>{formatMoney(totals.returnAmount)}</TableCell>
                <TableCell className='text-end tabular-nums'>{money(totals.openingDebt)}</TableCell>
                <TableCell className='text-end tabular-nums'>{money(totals.paidAmount)}</TableCell>
                <TableCell className='text-end tabular-nums'>{money(totals.adjustmentAmount)}</TableCell>
                <TableCell className='text-end tabular-nums'>{money(totals.closingDebt)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>

      {report.byBranch.length > 1 && <SupplierByBranch report={report} query={query} />}

      <Card data-tour='supplier-top-products'>
        <CardHeader>
          <CardTitle>Top 10 sản phẩm nhập nhiều nhất</CardTitle>
          <CardDescription>Theo tiền nhập; số lượng tính theo đơn vị gốc</CardDescription>
        </CardHeader>
        <CardContent>
          {report.topProducts.length === 0 ? (
            <p className='text-muted-foreground py-6 text-center text-sm'>Không có phiếu nhập nào trong kỳ</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='w-8'>#</TableHead>
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead className='text-end'>SL nhập</TableHead>
                  <TableHead className='text-end'>Tiền nhập</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.topProducts.map((p, i) => (
                  <TableRow key={p.productId}>
                    <TableCell>{i + 1}</TableCell>
                    <TableCell className='max-w-72 truncate' title={p.productName}>{p.productName}</TableCell>
                    <TableCell className='text-end tabular-nums'>{qty(p.qtyBase)}</TableCell>
                    <TableCell className='text-end tabular-nums'>{formatMoney(p.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

/** Toàn chuỗi / nhiều chi nhánh: mỗi chi nhánh một dòng (đã trả = phần phân bổ vào phiếu nhập của chi nhánh đó). */
function SupplierByBranch({ report, query }: { report: SupplierReport; query?: ReportRange }) {
  const { totals } = report
  const [openBranch, setOpenBranch] = useState<string | null>(null)
  return (
    <Card data-tour='supplier-branch-table'>
      <CardHeader>
        <CardTitle>Theo chi nhánh</CardTitle>
        <CardDescription>Nhập, trả hàng và công nợ nhà cung cấp của từng chi nhánh; đã trả tính theo phiếu nhập được thanh toán</CardDescription>
      </CardHeader>
      <CardContent className='overflow-x-auto'>
        <Table className='min-w-5xl'>
          <TableHeader>
            <TableRow>
              <TableHead>Chi nhánh</TableHead>
              <TableHead className='text-end'>Phiếu nhập</TableHead>
              <TableHead className='text-end'>Tiền nhập</TableHead>
              <TableHead className='text-end'>Trả hàng</TableHead>
              <TableHead className='text-end'>Nợ đầu kỳ</TableHead>
              <TableHead className='text-end'>Đã trả</TableHead>
              <TableHead className='text-end' title='Điều chỉnh công nợ thủ công trong kỳ'>Điều chỉnh</TableHead>
              <TableHead className='text-end'>Nợ cuối kỳ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.byBranch.map((b) => {
              const open = openBranch === b.branchId
              const toggle = () => setOpenBranch(open ? null : b.branchId)
              return (
                <Fragment key={b.branchId}>
                  <TableRow
                    className={cn(query && 'cursor-pointer', open && 'bg-muted/40')}
                    onClick={query ? toggle : undefined}
                  >
                    <TableCell className='max-w-64 font-medium'>
                      <div className='flex items-center gap-1'>
                        {query && (
                          <button
                            type='button'
                            aria-expanded={open}
                            aria-label={`Xem phiếu nhập của ${b.branchName}`}
                            onClick={(e) => { e.stopPropagation(); toggle() }}
                          >
                            <ChevronRight className={cn('text-muted-foreground size-4 transition-transform', open && 'rotate-90')} />
                          </button>
                        )}
                        <span className='min-w-0 truncate' title={b.branchName}>{b.branchName}</span>
                      </div>
                    </TableCell>
                    <TableCell className='text-end tabular-nums'>{qty(b.receiptCount)}</TableCell>
                    <TableCell className='text-end font-medium tabular-nums'>{formatMoney(b.purchaseAmount)}</TableCell>
                    <TableCell className='text-end tabular-nums'>
                      {formatMoney(b.returnAmount)}
                      {b.returnCount > 0 && <div className='text-muted-foreground text-xs'>{qty(b.returnCount)} phiếu</div>}
                    </TableCell>
                    <TableCell className='text-end tabular-nums'>{money(b.openingDebt)}</TableCell>
                    <TableCell className='text-end tabular-nums'>{money(b.paidAmount)}</TableCell>
                    <TableCell className='text-end tabular-nums'>{money(b.adjustmentAmount)}</TableCell>
                    <TableCell className={cn('text-end font-medium tabular-nums', b.closingDebt !== null && b.closingDebt > 0 && 'text-destructive')}>
                      {money(b.closingDebt)}
                    </TableCell>
                  </TableRow>
                  {open && query && (
                    <TableRow className='hover:bg-transparent'>
                      <TableCell colSpan={8} className='bg-muted/20 whitespace-normal'>
                        <SupplierReceiptsList range={{ ...query, branchIds: [b.branchId] }} showSupplier />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              )
            })}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Tổng</TableCell>
              <TableCell className='text-end tabular-nums'>{qty(report.byBranch.reduce((a, b) => a + b.receiptCount, 0))}</TableCell>
              <TableCell className='text-end tabular-nums'>{formatMoney(totals.purchaseAmount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{formatMoney(totals.returnAmount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{money(totals.openingDebt)}</TableCell>
              <TableCell className='text-end tabular-nums'>{money(totals.paidAmount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{money(totals.adjustmentAmount)}</TableCell>
              <TableCell className='text-end tabular-nums'>{money(totals.closingDebt)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  )
}
