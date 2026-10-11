import { STOCK_COUNT_STATUS_LABELS, type StockCountStatus } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

const STATUS_CLASS: Record<StockCountStatus, string> = {
  draft: 'bg-muted/50 text-muted-foreground',
  counting: 'bg-blue-500/10 text-blue-700 border-blue-500/20 dark:text-blue-400',
  completed:
    'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  cancelled: 'bg-muted text-muted-foreground line-through',
}

export function StockCountStatusBadge({ status }: { status: StockCountStatus }) {
  return (
    <Badge variant='outline' className={cn(STATUS_CLASS[status])}>
      {STOCK_COUNT_STATUS_LABELS[status]}
    </Badge>
  )
}
