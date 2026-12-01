import { cn } from '@/lib/utils'
import { MAX_DOC_LINES } from './doc-excel-resolve'

/** Từ ngưỡng này ghi chú đổi sang màu cảnh báo. */
const WARN_AT = 180

/** Ghi chú ngắn ở thanh công cụ phiếu: trần dòng của BE (mỗi lô = 1 dòng) + số dòng hiện có. */
export function DocLineLimitNote({ count, className }: { count: number; className?: string }) {
  return (
    <span
      data-testid='doc-line-limit-note'
      title='Phiếu vượt 200 dòng sẽ không lưu được; nhập Excel quá trần sẽ bị chặn cả file.'
      className={cn(
        'text-xs',
        count >= MAX_DOC_LINES ? 'text-destructive font-semibold' : count >= WARN_AT ? 'font-medium text-amber-600 dark:text-amber-500' : 'text-muted-foreground',
        className
      )}
    >
      Mỗi phiếu tối đa {MAX_DOC_LINES} dòng (mỗi lô là 1 dòng). Hiện có {count}/{MAX_DOC_LINES}.
    </span>
  )
}
