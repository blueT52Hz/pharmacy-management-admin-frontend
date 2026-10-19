import { Link } from '@tanstack/react-router'
import { useStock } from '@/api/hooks/use-stock'
import { daysUntilExpiry } from '@/lib/expiry'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { cn } from '@/lib/utils'
import { useBranchStore } from '@/stores/branch-store'
import { useCan } from '@/hooks/use-can'
import { ExpiryBadge } from '@/components/expiry-badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/** Cùng ngưỡng 'info' của expiry.ts: chỉ liệt kê lô trong 90 ngày tới (gồm đã quá hạn). */
const WINDOW_DAYS = 90
const MAX_ROWS = 10

/**
 * 10 lô cận hạn nhất của chi nhánh đang chọn, lô đã hết hạn lên đầu (tô nền
 * destructive). Đặt ở trang tổng quan vì đây là thứ cần thấy mỗi ngày.
 */
export function ExpiryAlerts() {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const canViewReports = useCan('report:read')
  const { data, isLoading } = useStock({ branchId })

  // HSD tăng dần: ngày âm (đã quá hạn) tự nhiên đứng đầu.
  const rows = (data ?? [])
    .filter((r) => daysUntilExpiry(r.lot.expDate) <= WINDOW_DAYS)
    .sort((a, b) => a.lot.expDate.localeCompare(b.lot.expDate))
  const shown = rows.slice(0, MAX_ROWS)

  return (
    <Card>
      <CardHeader className='flex flex-row items-start justify-between gap-2'>
        <div>
          <CardTitle>Lô cận hạn cần xử lý</CardTitle>
          <CardDescription>
            {rows.length > MAX_ROWS
              ? `${MAX_ROWS} lô gần hạn nhất trong ${rows.length} lô dưới ${WINDOW_DAYS} ngày`
              : `Các lô còn dưới ${WINDOW_DAYS} ngày hoặc đã quá hạn`}
          </CardDescription>
        </div>
        {/* Không có report:read mà hiện nút là dẫn tới 403. */}
        {canViewReports && (
          <Button asChild variant='outline' size='sm'>
            <Link to='/reports' search={{ tab: 'expiring' }}>
              Xem báo cáo cận hạn
            </Link>
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className='h-32 w-full' />
        ) : shown.length === 0 ? (
          <p className='text-muted-foreground text-sm'>
            Không có lô nào cận hạn.
          </p>
        ) : (
          <ul className='divide-y'>
            {shown.map((r) => {
              const expired = daysUntilExpiry(r.lot.expDate) <= 0
              return (
                <li
                  key={r.lot.id}
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-2 px-2 py-2 text-sm',
                    expired && 'bg-destructive/10'
                  )}
                >
                  <div className='min-w-0'>
                    <div className='truncate font-medium'>{r.drugName}</div>
                    <div className='text-muted-foreground text-xs'>
                      Lô {formatLotNumber(r.lot.lotNumber)} · HSD {formatIsoDate(r.lot.expDate)} ·
                      tồn {r.qtyOnHand.toLocaleString('vi-VN')}{' '}
                      {r.baseUnitName.toLowerCase()}
                    </div>
                  </div>
                  <ExpiryBadge expDate={r.lot.expDate} />
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
