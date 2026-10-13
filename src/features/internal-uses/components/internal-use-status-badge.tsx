import { INTERNAL_USE_STATUS_LABELS, type InternalUseStatus } from '@/api/contract'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

const STATUS_CLASS: Record<InternalUseStatus, string> = {
  draft: 'bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-400',
  completed: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
}

export function InternalUseStatusBadge({ status }: { status: InternalUseStatus }) {
  return (
    <Badge variant='outline' className={cn(STATUS_CLASS[status])}>
      {INTERNAL_USE_STATUS_LABELS[status]}
    </Badge>
  )
}
