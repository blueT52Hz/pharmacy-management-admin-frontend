import { useState } from 'react'
import { AxiosError } from 'axios'
import { Monitor } from 'lucide-react'
import { toast } from 'sonner'
import { MAX_AUTH_SESSIONS, type AuthSession } from '@/api/contract'
import { useAuthSessions, useRevokeAuthSession } from '@/api/hooks/use-account'
import { getApiError } from '@/lib/get-api-error'
import { formatDateTime, formatLastActive } from '@/lib/format-display'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useEndSession } from './use-end-session'

/** Phiên không còn / không thuộc mình: BE trả 404 SESSION_NOT_FOUND. */
const isSessionNotFound = (error: unknown) =>
  getApiError(error)?.code === 'SESSION_NOT_FOUND' ||
  (error instanceof AxiosError && error.response?.status === 404)

/** BE throttle `/auth/sessions`: 429 chỉ là bấm quá nhanh — phiên vẫn sống, không coi là đã đăng xuất. */
const isThrottled = (error: unknown) => error instanceof AxiosError && error.response?.status === 429
const THROTTLED_MESSAGE = 'Thao tác quá nhanh, thử lại sau'

/**
 * Thiết bị đang đăng nhập (đa phiên, tối đa 5): đăng nhập thiết bị thứ 6 thì cả 5 phiên cũ bị đăng xuất.
 * Đăng xuất từng thiết bị có hộp xác nhận; đăng xuất chính thiết bị này thì kết thúc phiên như nút Đăng xuất.
 */
export function SessionsCard() {
  const { data: sessions, isPending, isError, error, refetch } = useAuthSessions()
  const { mutate, isPending: isRevoking } = useRevokeAuthSession()
  const endSession = useEndSession()
  const [target, setTarget] = useState<AuthSession | null>(null)

  const handleConfirm = () => {
    if (!target) return
    const { sid, current } = target
    mutate(
      { sid, current },
      {
        onSuccess: () => {
          setTarget(null)
          if (current) {
            toast.success('Đã đăng xuất thiết bị này')
            void endSession()
          } else {
            toast.success('Đã đăng xuất thiết bị')
          }
        },
        onError: (error) => {
          setTarget(null)
          if (isThrottled(error)) {
            toast.error(THROTTLED_MESSAGE)
          } else if (isSessionNotFound(error)) {
            // Thiết bị đã tự đăng xuất / hết hạn trong lúc xem: danh sách tự tải lại (onSettled của hook).
            toast.info('Thiết bị đã đăng xuất')
            if (current) void endSession()
          } else {
            toast.error(getApiError(error)?.message ?? 'Không đăng xuất được thiết bị')
          }
        },
      }
    )
  }

  if (isPending) {
    return (
      <div className='col-span-full space-y-2'>
        <Skeleton className='h-16 w-full' />
        <Skeleton className='h-16 w-full' />
      </div>
    )
  }

  if (isError) {
    return (
      <div className='col-span-full flex items-center gap-3 text-sm text-muted-foreground'>
        {isThrottled(error) ? `${THROTTLED_MESSAGE}.` : 'Không tải được danh sách thiết bị.'}
        <Button type='button' variant='outline' size='sm' onClick={() => void refetch()}>
          Thử lại
        </Button>
      </div>
    )
  }

  return (
    <div className='col-span-full space-y-3'>
      <p className='text-sm text-muted-foreground'>
        <span className='font-medium text-foreground'>
          {sessions.length}/{MAX_AUTH_SESSIONS} thiết bị
        </span>
        {' '}· Đăng nhập trên thiết bị thứ {MAX_AUTH_SESSIONS + 1} sẽ đăng xuất mọi thiết bị cũ.
      </p>
      <ul className='divide-y rounded-md border'>
        {sessions.map((s) => (
          <li key={s.sid} data-testid='auth-session-row' className='flex items-center gap-3 p-3'>
            <Monitor className='size-5 shrink-0 text-muted-foreground' />
            <div className='min-w-0 flex-1 space-y-0.5'>
              <div className='flex flex-wrap items-center gap-2'>
                <span className='truncate text-sm font-medium' title={s.userAgent ?? undefined}>
                  {s.device || 'Thiết bị không xác định'}
                </span>
                {s.current && <Badge variant='secondary'>Thiết bị này</Badge>}
              </div>
              <p className='text-xs text-muted-foreground'>
                IP {s.ip ?? '—'} · Đăng nhập lúc {formatDateTime(s.createdAt)} · Hoạt động{' '}
                {formatLastActive(s.lastUsedAt ?? s.createdAt).toLowerCase()}
              </p>
            </div>
            <Button type='button' variant='outline' size='sm' onClick={() => setTarget(s)}>
              Đăng xuất
            </Button>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title={target?.current ? 'Đăng xuất thiết bị này' : 'Đăng xuất thiết bị'}
        desc={
          target?.current
            ? 'Bạn sẽ bị đăng xuất khỏi thiết bị đang dùng và cần đăng nhập lại.'
            : `Thiết bị "${target?.device ?? ''}" sẽ bị đăng xuất và cần đăng nhập lại để tiếp tục sử dụng.`
        }
        confirmText='Đăng xuất'
        destructive
        isLoading={isRevoking}
        handleConfirm={handleConfirm}
        className='sm:max-w-sm'
      />
    </div>
  )
}
