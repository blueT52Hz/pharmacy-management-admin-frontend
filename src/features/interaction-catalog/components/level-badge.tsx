import { LEVEL_LABELS } from '@/api/hooks/use-interaction-catalog'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

const LEVEL_CLASS: Record<string, string> = {
  Major: 'border-destructive/30 bg-destructive/10 text-destructive',
  Moderate: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  Minor: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  Unknown: 'text-muted-foreground',
}

/** Nhãn mức độ tương tác, dùng chung các tab của danh mục. */
export const LevelBadge = ({ level }: { level: string }) => (
  <Badge variant='outline' className={cn('whitespace-nowrap', LEVEL_CLASS[level])}>{LEVEL_LABELS[level] ?? level}</Badge>
)
