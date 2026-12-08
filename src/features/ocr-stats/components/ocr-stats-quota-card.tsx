import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { OcrStats } from '../api/ocr-stats-api'
import { formatCount } from '../lib/format-ocr-stats'

/** Quỹ 1.000 request Vision miễn phí của cả hệ thống trong tháng hiện tại. */
export function OcrStatsQuotaCard({ quota }: { quota: OcrStats['visionQuota'] }) {
  const ratio = quota.freeLimit > 0 ? Math.min(1, quota.usedImages / quota.freeLimit) : 1
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quỹ Request Vision miễn phí tháng {quota.month}</CardTitle>
      </CardHeader>
      <CardContent className='space-y-3'>
        <div className='flex items-baseline justify-between gap-4 text-sm'>
          <span className='text-muted-foreground'>
            Đã dùng {formatCount(quota.usedImages)} / {formatCount(quota.freeLimit)} request miễn phí
          </span>
          <span className='font-semibold tabular-nums'>còn {formatCount(quota.remainingFree)} request</span>
        </div>
        <div className='bg-muted h-2 overflow-hidden rounded-full' aria-hidden>
          <div className='bg-primary h-full rounded-full' style={{ width: `${ratio * 100}%` }} />
        </div>
        <p className='text-muted-foreground text-xs leading-relaxed'>
          Quỹ của tháng hiện tại, dùng chung cả hệ thống: {formatCount(quota.freeLimit)} request đầu tháng miễn phí,
          vượt mới tính tiền. Số request Vision ở thẻ tổng hợp phía trên tính trong khoảng ngày đang chọn.
        </p>
      </CardContent>
    </Card>
  )
}
