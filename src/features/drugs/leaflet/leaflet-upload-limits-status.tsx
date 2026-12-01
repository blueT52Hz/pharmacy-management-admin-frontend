import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Props = { failed: boolean; retrying: boolean; onRetry: () => void }

/** Trạng thái lấy giới hạn tải ảnh: đang tải, hoặc lỗi kèm nút thử lại. */
export function LeafletUploadLimitsStatus({ failed, retrying, onRetry }: Props) {
  if (!failed) {
    return (
      <p role='status' className='text-muted-foreground flex items-center justify-center gap-2 py-6 text-sm'>
        <Loader2 className='size-4 animate-spin' /> Đang tải giới hạn tải ảnh...
      </p>
    )
  }
  return (
    <div role='alert' className='flex flex-wrap items-center justify-between gap-2'>
      <p className='text-destructive text-sm'>Không tải được giới hạn tải ảnh.</p>
      <Button type='button' variant='outline' size='sm' disabled={retrying} onClick={onRetry}>
        Thử lại
      </Button>
    </div>
  )
}
