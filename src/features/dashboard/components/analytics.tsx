import { useCanSeeCost } from '@/hooks/use-can'
import { useInventoryReport, useSalesReport } from '@/api/hooks/use-reports'
import { lastDaysRange } from '@/lib/date-range'
import { formatMoney } from '@/lib/format-display'
import { KpiCard } from '@/components/kpi-card'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { BranchViewScope } from '@/hooks/use-branch-view-scope'
import { isChainScope, scopeBranchIds } from '../lib/dashboard-scope'
import { RevenueAreaChart } from './analytics-chart'
import { ScopeHeading } from './scope-heading'

/**
 * Phần dành cho manager/owner: doanh thu 30 ngày, giá trị tồn, top thuốc.
 * Tách thành component riêng để pharmacist/warehouse KHÔNG bao giờ mount nó,
 * tức không bao giờ gọi /reports (sẽ ăn 403).
 */
export function Analytics({ scope, label }: { scope: BranchViewScope; label: string }) {
  // Cùng phạm vi với các thẻ vận hành: chi nhánh đang xem → branchIds = [id]; Toàn chuỗi → không gửi (BE gộp mọi
  // chi nhánh). Khoảng ngày theo giờ địa phương.
  const branchIds = scopeBranchIds(scope)
  const chain = isChainScope(scope)
  const range = { ...lastDaysRange(30), branchIds }
  const { data: sales, isLoading } = useSalesReport(range)
  const { data: inventory } = useInventoryReport(branchIds)
  // Giá trị tồn tính theo giá nhập lô — người không có quyền xem giá nhập (K8) nhận 0 → ẩn thẻ.
  const seeCost = useCanSeeCost()

  if (isLoading || !sales) return <Skeleton className='h-80 w-full' />

  return (
    <section className='space-y-3'>
      <ScopeHeading title='Doanh thu & tồn kho' label={label} chain={chain} />
      <div className={seeCost ? 'grid gap-3 sm:grid-cols-3' : 'grid gap-3 sm:grid-cols-2'}>
        <KpiCard
          label='Doanh thu 30 ngày'
          value={formatMoney(sales.totalRevenue)}
          note='Chỉ tính hoá đơn đã hoàn tất'
        />
        <KpiCard label='Số hoá đơn' value={sales.orderCount} />
        {seeCost && (
          <KpiCard
            label='Giá trị tồn ước tính'
            value={inventory ? formatMoney(inventory.estimatedValue) : '...'}
            note='Theo giá nhập gần nhất của từng lô'
          />
        )}
      </div>
      <div className='grid grid-cols-1 gap-4 lg:grid-cols-7'>
        <Card className='col-span-1 lg:col-span-4'>
          <CardHeader>
            <CardTitle>Doanh thu theo ngày</CardTitle>
            <CardDescription>
              30 ngày gần nhất · {chain ? 'gộp mọi chi nhánh' : label}
            </CardDescription>
          </CardHeader>
          <CardContent className='ps-2'>
            {/* Như tab Doanh thu: đơn huỷ hoàn một phần vẫn có doanh thu dù 0 hoá đơn hoàn tất. */}
            {sales.orderCount === 0 && sales.totalRevenue === 0 ? (
              <p className='text-muted-foreground py-16 text-center text-sm'>
                Chưa có hoá đơn nào trong 30 ngày qua
              </p>
            ) : (
              <RevenueAreaChart daily={sales.daily} />
            )}
          </CardContent>
        </Card>
        <Card className='col-span-1 lg:col-span-3'>
          <CardHeader>
            <CardTitle>Top 5 thuốc bán chạy</CardTitle>
            <CardDescription>Theo doanh thu, 30 ngày gần nhất · {chain ? 'toàn chuỗi' : label}</CardDescription>
          </CardHeader>
          <CardContent>
            {sales.topDrugs.length === 0 ? (
              <p className='text-muted-foreground text-sm'>
                Chưa có dữ liệu bán hàng
              </p>
            ) : (
              <ol className='space-y-3'>
                {sales.topDrugs.slice(0, 5).map((d, i) => (
                  <li
                    key={d.drugId}
                    className='flex items-center justify-between gap-3 text-sm'
                  >
                    <span className='min-w-0 truncate'>
                      <span className='text-muted-foreground me-2'>{i + 1}.</span>
                      {d.drugName}
                    </span>
                    <span className='font-medium tabular-nums'>
                      {formatMoney(d.revenue)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
