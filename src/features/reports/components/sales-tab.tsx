import { Info } from 'lucide-react'
import { useSalesReport } from '@/api/hooks/use-reports'
import { isRealDomain } from '@/api/real-domains'
import { lastDaysRange } from '@/lib/date-range'
import { formatMoney, formatIsoDate } from '@/lib/format-display'
import { RevenueAreaChart } from '@/features/dashboard/components/analytics-chart'
import { KpiCard } from '@/components/kpi-card'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { DateRange } from './report-filters'
import { ReportQueryGate } from './report-query-gate'

/**
 * Tab doanh thu. `branchIds` rỗng/undefined = gộp mọi chi nhánh được xem;
 * `branchCount` là số chi nhánh hiệu lực, chỉ dùng để quyết định hiện bảng
 * "theo chi nhánh" (một chi nhánh thì bảng đó thừa).
 */
export function SalesTab({
  range,
  branchIds,
  branchCount,
  onRangeChange,
}: {
  range: DateRange
  branchIds?: string[]
  branchCount: number
  onRangeChange: (r: DateRange) => void
}) {
  const { data, isLoading, error } = useSalesReport({ ...range, branchIds })

  return (
    <ReportQueryGate isLoading={isLoading} error={error}>
      {/* Trống thật = không hoá đơn VÀ không doanh thu. Đợt 3 BE: đơn huỷ có hoàn một phần giữ lại doanh thu dù số
          hoá đơn hoàn tất = 0 (vd 0 đơn, 40.000đ) — chỉ xét orderCount sẽ giấu mất số tiền đó. */}
      {data && data.orderCount === 0 && data.totalRevenue === 0 ? (
        // Trạng thái rỗng tử tế: biểu đồ trắng trông như lỗi.
        <Card>
          <CardContent className='flex flex-col items-center gap-3 py-16 text-center'>
            <p className='font-medium'>
              Chưa có hoá đơn nào trong khoảng thời gian đã chọn
            </p>
            <p className='text-muted-foreground text-sm'>
              Chỉ hoá đơn đã hoàn tất được tính vào doanh thu.
            </p>
            <Button onClick={() => onRangeChange(lastDaysRange(90))}>
              Xem 90 ngày gần nhất
            </Button>
          </CardContent>
        </Card>
      ) : data ? (
        <div className='space-y-4'>
          {isRealDomain('report') && (
            // Đợt 3 BE: số liệu cache ≤ 60 giây; doanh thu = tiền thực giữ lại (đơn huỷ sau thu trừ đúng số đã hoàn
            // vào ngày thu gốc) nên huỷ hoàn một phần làm tổng doanh thu lệch doanh thu theo sản phẩm (chủ ý).
            <div className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
              <Info className='mt-0.5 size-4 shrink-0' />
              <p>
                Doanh thu là số tiền thực giữ lại: hoá đơn huỷ sau khi thu bị trừ đúng số tiền đã hoàn vào ngày thu
                gốc. Huỷ có hoàn một phần thì tổng doanh thu và doanh thu theo sản phẩm chênh nhau đúng phần không
                hoàn. Số liệu có thể trễ tối đa 1 phút.
              </p>
            </div>
          )}
          <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
            <KpiCard label='Tổng doanh thu' value={formatMoney(data.totalRevenue)} />
            <KpiCard label='Số hoá đơn' value={data.orderCount} />
            <KpiCard label='Giá trị trung bình / hoá đơn' value={formatMoney(Math.round(data.avgOrderValue))} />
            <BestDay daily={data.daily} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Doanh thu theo ngày</CardTitle>
              <CardDescription>Ngày không có hoá đơn được tính 0 đồng</CardDescription>
            </CardHeader>
            <CardContent className='ps-2'>
              <RevenueAreaChart daily={data.daily} />
            </CardContent>
          </Card>

          {branchCount > 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Theo chi nhánh</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Chi nhánh</TableHead>
                      <TableHead className='text-end'>Số hoá đơn</TableHead>
                      <TableHead className='text-end'>Doanh thu</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.byBranch.map((b) => (
                      <TableRow key={b.branchId}>
                        <TableCell>{b.branchName}</TableCell>
                        <TableCell className='text-end tabular-nums'>{b.orderCount}</TableCell>
                        <TableCell className='text-end tabular-nums'>{formatMoney(b.revenue)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Top 10 thuốc bán chạy</CardTitle>
              <CardDescription>Xếp theo doanh thu; số lượng tính theo đơn vị gốc</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className='w-10'>#</TableHead>
                    <TableHead>Thuốc</TableHead>
                    <TableHead className='text-end'>Số lượng</TableHead>
                    <TableHead className='text-end'>Doanh thu</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.topDrugs.map((d, i) => (
                    <TableRow key={d.drugId}>
                      <TableCell>{i + 1}</TableCell>
                      <TableCell>{d.drugName}</TableCell>
                      <TableCell className='text-end tabular-nums'>
                        {d.qtyInBase.toLocaleString('vi-VN')}
                      </TableCell>
                      <TableCell className='text-end tabular-nums'>{formatMoney(d.revenue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </ReportQueryGate>
  )
}

/** Ô thứ tư: ngày bán tốt nhất trong khoảng. */
function BestDay({ daily }: { daily: { date: string; revenue: number }[] }) {
  const best = daily.reduce((a, b) => (b.revenue > a.revenue ? b : a), daily[0])
  return (
    <KpiCard
      label='Ngày bán tốt nhất'
      value={best ? formatMoney(best.revenue) : '—'}
      note={best ? formatIsoDate(best.date) : undefined}
    />
  )
}
