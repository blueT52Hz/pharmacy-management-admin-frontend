import type { ReactNode } from 'react'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiError, isForbiddenError } from '@/lib/get-api-error'

/**
 * Bọc trạng thái tải/lỗi cho từng tab: 403 hiện thông báo không có quyền,
 * lỗi khác hiện cảnh báo có nội dung, không để trang trắng.
 */
export function ReportQueryGate({
  isLoading,
  error,
  children,
}: {
  isLoading: boolean
  error: unknown
  children: ReactNode
}) {
  if (isForbiddenError(error)) return <ForbiddenNotice what='báo cáo này' />
  if (error) {
    return (
      <Alert variant='destructive'>
        <AlertTitle>Không tải được báo cáo</AlertTitle>
        <AlertDescription>
          {getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}
        </AlertDescription>
      </Alert>
    )
  }
  if (isLoading) return <Skeleton className='h-72 w-full' />
  return <>{children}</>
}
