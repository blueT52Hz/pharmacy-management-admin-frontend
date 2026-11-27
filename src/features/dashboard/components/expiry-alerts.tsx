import { Link } from '@tanstack/react-router'
import type { StockBatchRow } from '@/api/contract'
import { isRealDomain } from '@/api/real-domains'
import { useNearExpiryAlerts } from '@/api/hooks/use-stock-batches'
import { useStock } from '@/api/hooks/use-stock'
import { daysUntilExpiry } from '@/lib/expiry'
import { formatIsoDate } from '@/lib/format-display'
import { formatLotNumber } from '@/lib/default-lot'
import { cn } from '@/lib/utils'
import type { BranchViewScope } from '@/hooks/use-branch-view-scope'
import { useCan } from '@/hooks/use-can'
import { BatchStatusBadge } from '@/components/stock-ledger/batch-status-badge'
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
import { isChainScope } from '../lib/dashboard-scope'
import { ScopeTag } from './scope-heading'

/** Cùng ngưỡng 'info' của expiry.ts: chỉ liệt kê lô trong 90 ngày tới (gồm đã quá hạn). */
const WINDOW_DAYS = 90
const MAX_ROWS = 10

/**
 * 10 lô cận hạn nhất trong phạm vi đang xem (chi nhánh / Toàn chuỗi), lô đã hết hạn lên đầu (tô nền destructive).
 * Toàn chuỗi: mỗi dòng ghi tên chi nhánh. Đặt ở trang tổng quan vì đây là thứ cần thấy mỗi ngày.
 */
export function ExpiryAlerts({
  scope,
  label,
  branches,
}: {
  scope: BranchViewScope
  label: string
  /** Mọi chi nhánh, kể cả đã ngừng (lô còn tồn ở chi nhánh ngừng vẫn hiện). */
  branches: readonly { id: string; name: string }[]
}) {
  const { branchId } = scope
  const chain = isChainScope(scope)
  const canViewReports = useCan('report:read')
  const be = isRealDomain('stock')
  // Hai hook luôn gọi (đúng quy tắc hook); hook không dùng sẽ tự tắt (BE) hoặc bị bỏ qua (mock).
  // Mock chỉ có một chi nhánh (Tổng quan ở Toàn chuỗi bị chặn khi `stock` mock — chain-view-routes).
  const mockQ = useStock({ branchId: be ? null : branchId })
  const beQ = useNearExpiryAlerts(branchId, WINDOW_DAYS, MAX_ROWS, { enabled: scope.ready })
  const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? 'Chi nhánh khác'
  const isLoading = be ? beQ.isLoading : mockQ.isLoading

  // BE: server đã lọc/sắp HSD + trả tổng. Mock: HSD tăng dần, ngày âm (đã quá hạn) đứng đầu.
  const rows: StockBatchRow[] = be
    ? (beQ.data?.items ?? [])
    : (mockQ.data ?? [])
        .filter((r) => daysUntilExpiry(r.lot.expDate) <= WINDOW_DAYS)
        .sort((a, b) => a.lot.expDate.localeCompare(b.lot.expDate))
  const totalCount = be ? (beQ.data?.total ?? rows.length) : rows.length
  const shown = rows.slice(0, MAX_ROWS)

  return (
    <Card>
      <CardHeader className='flex flex-row items-start justify-between gap-2'>
        <div>
          <CardTitle className='flex flex-wrap items-center gap-2'>
            Lô cận hạn cần xử lý
            <ScopeTag label={label} chain={chain} />
          </CardTitle>
          <CardDescription>
            {totalCount > MAX_ROWS
              ? `${MAX_ROWS} lô gần hạn nhất trong ${totalCount} lô dưới ${WINDOW_DAYS} ngày`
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
                      {chain && `${branchName(r.branchId)} · `}Lô {formatLotNumber(r.lot.lotNumber)} · HSD {formatIsoDate(r.lot.expDate)} ·
                      tồn {r.qtyOnHand.toLocaleString('vi-VN')}{' '}
                      {r.baseUnitName.toLowerCase()}
                    </div>
                  </div>
                  <span className='inline-flex items-center gap-2'>
                    {r.be && r.be.status !== 'AVAILABLE' && <BatchStatusBadge status={r.be.status} />}
                    <ExpiryBadge expDate={r.lot.expDate} />
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
