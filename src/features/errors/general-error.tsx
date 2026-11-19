import { useNavigate, useRouter } from '@tanstack/react-router'
import { isTransientAuthError } from '@/api/client'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

type GeneralErrorProps = React.HTMLAttributes<HTMLDivElement> & {
  minimal?: boolean
  /** Router truyền lỗi khi dùng làm errorComponent. */
  error?: unknown
}

/** F12: F5 lúc máy chủ tắt / mất mạng / bị giới hạn tần suất — nói rõ thay vì "Đã có lỗi xảy ra" chung chung. */
function transientCopy(error: unknown): { title: string; body: string } | null {
  if (!isTransientAuthError(error)) return null
  const status = (error as { response?: { status?: number } }).response?.status
  if (status === 429) return { title: 'Máy chủ đang bận', body: 'Quá nhiều yêu cầu cùng lúc. Đợi vài giây rồi bấm Tải lại.' }
  if (status === undefined) {
    return { title: 'Không kết nối được máy chủ', body: 'Kiểm tra mạng hoặc máy chủ đang tạm dừng. Phiên đăng nhập vẫn giữ — bấm Tải lại khi có mạng.' }
  }
  return { title: 'Máy chủ đang gặp lỗi', body: 'Phiên đăng nhập vẫn giữ. Vui lòng thử lại sau ít phút.' }
}

export function GeneralError({
  className,
  minimal = false,
  error,
}: GeneralErrorProps) {
  const navigate = useNavigate()
  const { history } = useRouter()
  const transient = transientCopy(error)
  return (
    <div className={cn('h-svh w-full', className)}>
      <div className='m-auto flex h-full w-full flex-col items-center justify-center gap-2'>
        {!minimal && !transient && (
          <h1 className='text-[7rem] leading-tight font-bold'>500</h1>
        )}
        <span className='font-medium'>{transient?.title ?? 'Rất tiếc! Đã có lỗi xảy ra'}</span>
        <p className='text-center text-muted-foreground'>
          {transient ? transient.body : <>Xin lỗi vì sự bất tiện. <br /> Vui lòng thử lại sau.</>}
        </p>
        {!minimal && (
          <div className='mt-6 flex gap-4'>
            <Button variant='outline' onClick={() => history.go(-1)}>
              Quay lại
            </Button>
            <Button variant='outline' onClick={() => navigate({ to: '/' })}>Về trang chủ</Button>
            {/* Lỗi tạm thời (máy chủ bận, mất mạng) thường hết sau ít giây — tải lại là đủ. */}
            <Button onClick={() => window.location.reload()}>Tải lại</Button>
          </div>
        )}
      </div>
    </div>
  )
}
