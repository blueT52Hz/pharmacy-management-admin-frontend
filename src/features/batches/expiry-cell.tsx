import { daysUntilExpiry, EXPIRY_BADGE_CLASS, expiryStatus } from '@/lib/expiry'
import { formatIsoDate } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

/** Ô HSD: ngày + "còn N ngày" / "quá N ngày" tô màu theo ngưỡng cận hạn chung (lib/expiry). */
export function ExpiryCell({ date }: { date: string }) {
  const days = daysUntilExpiry(date)
  const status = expiryStatus(date)
  return (
    <div className='whitespace-nowrap'>
      <div className='tabular-nums'>{formatIsoDate(date)}</div>
      <Badge variant='outline' className={cn('mt-0.5 text-[11px]', EXPIRY_BADGE_CLASS[status])}>
        {days < 0 ? `Quá hạn ${-days} ngày` : days === 0 ? 'Hết hạn hôm nay' : `Còn ${days} ngày`}
      </Badge>
    </div>
  )
}

