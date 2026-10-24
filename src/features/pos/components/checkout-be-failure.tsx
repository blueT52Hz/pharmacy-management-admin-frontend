import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import type { BeCheckoutFailure } from '../lib/use-be-checkout'

type Props = {
  failure: BeCheckoutFailure
  /** Đơn PENDING đang giữ hàng (nếu đã tạo). */
  pending?: { id: string; code: string }
  busy: boolean
  onRetry: () => void
  onCancel: () => void
}

/** Lỗi checkout BE. Có đơn PENDING → cho thử thu lại hoặc huỷ đơn (giải phóng hàng giữ). */
export function CheckoutBeFailure({ failure, pending, busy, onRetry, onCancel }: Props) {
  const title =
    failure.code === 'PRICE_CHANGED'
      ? 'Giá đã thay đổi'
      : failure.code === 'INSUFFICIENT_STOCK'
        ? 'Không đủ tồn kho'
        : 'Chưa bán được'
  return (
    <Alert variant='destructive'>
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className='space-y-2'>
        <p>{failure.message}</p>
        {failure.code === 'INSUFFICIENT_STOCK' && (
          <p>Đóng hộp thoại này, giảm số lượng trong giỏ rồi bán lại.</p>
        )}
        {pending ? (
          <>
            <p>
              Đơn <strong>{pending.code}</strong> đang giữ hàng (tự huỷ sau 30 phút). Thử thu lại
              hoặc huỷ đơn để trả hàng về tồn.
            </p>
            <div className='flex gap-2'>
              {failure.code !== 'PRICE_CHANGED' && (
                <Button size='sm' variant='outline' disabled={busy} onClick={onRetry}>
                  Thử thu lại
                </Button>
              )}
              <Button size='sm' variant='outline' disabled={busy} onClick={onCancel}>
                Huỷ đơn
              </Button>
            </div>
          </>
        ) : (
          <p>Chưa có đơn nào được tạo, giỏ hàng vẫn còn nguyên.</p>
        )}
      </AlertDescription>
    </Alert>
  )
}
