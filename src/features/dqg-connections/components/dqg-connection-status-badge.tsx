import { DQG_CONNECTION_STATUS_LABELS, type DqgConnectionStatus } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

const STATUS_CLASS: Record<DqgConnectionStatus, string> = {
  not_connected: 'text-muted-foreground',
  needs_mapping: 'border-amber-500/60 text-amber-700 dark:text-amber-400',
  sync_error: 'border-destructive/60 text-destructive',
  connected: 'border-green-500/60 text-green-700 dark:text-green-400',
}

export function DqgConnectionStatusBadge({ status }: { status: DqgConnectionStatus }) {
  return (
    <Badge variant='outline' className={cn(STATUS_CLASS[status])}>
      {DQG_CONNECTION_STATUS_LABELS[status]}
    </Badge>
  )
}
