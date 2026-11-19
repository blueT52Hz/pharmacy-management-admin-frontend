import { AlertTriangle, RotateCw } from 'lucide-react'
import { getApiError, isForbiddenError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'

/** Câu báo lỗi tải danh sách: ưu tiên message BE, mất mạng / 5xx thì câu chung. Hàm thuần để test. */
export function loadErrorMessage(error: unknown): string {
  if (isForbiddenError(error)) return 'Bạn không có quyền xem dữ liệu này.'
  const msg = getApiError(error)?.message
  return msg ?? 'Máy chủ không phản hồi hoặc mất kết nối mạng.'
}

/**
 * F9 (20/11): ô thay cho "Chưa có … nào" / "Không tìm thấy kết quả" khi TẢI LỖI — trước đây BE lỗi trông như danh
 * sách rỗng, người dùng tưởng mất dữ liệu.
 */
export function TableLoadError({
  what,
  error,
  onRetry,
}: {
  what: string
  error: unknown
  onRetry?: () => void
}) {
  return (
    <div
      role='alert'
      className='flex flex-col items-center gap-2 py-12 text-center'
    >
      <AlertTriangle className='size-8 text-destructive' />
      <p className='font-medium'>Không tải được {what}</p>
      <p className='max-w-md text-sm text-muted-foreground'>
        {loadErrorMessage(error)}
      </p>
      {onRetry && !isForbiddenError(error) && (
        <Button variant='outline' size='sm' onClick={onRetry}>
          <RotateCw className='size-4' /> Thử lại
        </Button>
      )}
    </div>
  )
}
