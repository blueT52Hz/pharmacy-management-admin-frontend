import {
  EXPIRY_BADGE_CLASS,
  EXPIRY_LABELS,
  daysUntilExpiry,
  expiryStatus,
} from '@/lib/expiry'
import { isNoExpiry } from '@/lib/default-lot'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

/**
 * Badge hạn dùng dùng chung (tồn kho, bán hàng, điều chuyển...) để màu và
 * câu chữ nhất quán ở mọi màn hình. Hiện "còn N ngày" / "quá hạn N ngày".
 */
export function ExpiryBadge({
  expDate,
  className,
}: {
  expDate: string
  className?: string
}) {
  // Hàng không theo lô không có hạn dùng — không có gì để cảnh báo.
  if (isNoExpiry(expDate)) return null

  const status = expiryStatus(expDate)
  const days = daysUntilExpiry(expDate)

  const text =
    days > 0
      ? `còn ${days} ngày`
      : days === 0
        ? 'hết hạn hôm nay'
        : `quá hạn ${Math.abs(days)} ngày`

  return (
    <Badge
      variant='outline'
      title={EXPIRY_LABELS[status]}
      className={cn(EXPIRY_BADGE_CLASS[status], className)}
    >
      {text}
    </Badge>
  )
}
