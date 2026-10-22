import { BATCH_STATUS_LABELS, type BatchStatus } from '@/api/contract'
import { formatDateTime } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

const STATUS_CLASS: Record<BatchStatus, string> = {
  AVAILABLE: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300',
  QUARANTINE: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300',
  RECALLED: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300',
}

interface Props {
  status: BatchStatus
  reason?: string | null
  blockedAt?: string | null
  blockedByName?: string | null
  className?: string
}

/**
 * Badge trạng thái lô BE (Khả dụng / Cách ly / Thu hồi). Lô bị khoá có tooltip lý do, người khoá, thời điểm
 * (BE chỉ giữ lần đổi gần nhất; lịch sử đầy đủ ở audit — đợt 8).
 */
export function BatchStatusBadge({ status, reason, blockedAt, blockedByName, className }: Props) {
  const badge = (
    <Badge variant='outline' className={cn(STATUS_CLASS[status], className)}>
      {BATCH_STATUS_LABELS[status]}
    </Badge>
  )
  if (status === 'AVAILABLE' || !(reason || blockedAt || blockedByName)) return badge
  return (
    <Tooltip>
      <TooltipTrigger asChild>{badge}</TooltipTrigger>
      <TooltipContent className='max-w-xs space-y-0.5'>
        {reason && <p>Lý do: {reason}</p>}
        {blockedByName && <p>Người khoá: {blockedByName}</p>}
        {blockedAt && <p>Lúc: {formatDateTime(blockedAt)}</p>}
      </TooltipContent>
    </Tooltip>
  )
}
