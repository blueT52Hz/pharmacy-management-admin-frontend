import { cn } from '@/lib/utils'

export const BE_MISSING_TITLE = 'BE chưa có trường này - giá trị minh hoạ'

/**
 * Giá trị minh hoạ cho trường BE chưa có: chữ đỏ gạch ngang để người xem không nhầm với dữ liệu thật.
 * Danh sách chữ đỏ trên màn hình chính là danh sách việc còn thiếu ở BE.
 */
export function BeMissing({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('text-destructive line-through', className)} title={BE_MISSING_TITLE}>
      {children}
    </span>
  )
}

/** Ghi chú dưới ô form bị khoá vì BE chưa hỗ trợ — giá trị ô này không được gửi lên. */
export function BeMissingNote({ className }: { className?: string }) {
  return <p className={cn('text-muted-foreground text-xs', className)}>BE chưa hỗ trợ</p>
}
