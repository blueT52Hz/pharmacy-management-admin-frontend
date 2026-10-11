import { DQG_TX_STATUS_LABELS, type DqgTxStatus } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

const STATUS_CLASS: Record<DqgTxStatus, string> = {
  not_sent: 'text-muted-foreground',
  skipped: 'border-dashed text-muted-foreground',
  accepted: 'border-blue-500/60 text-blue-700 dark:text-blue-400',
  processing: 'border-amber-500/60 text-amber-700 dark:text-amber-400',
  completed: 'border-green-500/60 text-green-700 dark:text-green-400',
  error: 'border-destructive/60 text-destructive',
  rejected: 'border-destructive/60 text-destructive',
}

export function DqgTxStatusBadge({ status }: { status: DqgTxStatus }) {
  return (
    <Badge variant='outline' className={cn(STATUS_CLASS[status])}>
      {DQG_TX_STATUS_LABELS[status]}
    </Badge>
  )
}
