import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import type { CheckoutFailure } from '../lib/use-checkout'

/** Lỗi thanh toán: nói rõ đã có hoá đơn nháp chưa để người bán khỏi nhập lại. */
export function CheckoutFailureAlert({ failure }: { failure: CheckoutFailure }) {
  const stock = failure.code === 'INSUFFICIENT_STOCK'
  return (
    <Alert variant='destructive'>
      <AlertTitle>{stock ? 'Không đủ tồn kho' : 'Chưa bán được'}</AlertTitle>
      <AlertDescription className='space-y-1'>
        <p>{failure.message}</p>
        {stock && <p>Giảm số lượng trong giỏ rồi thanh toán lại.</p>}
        {failure.draftCode ? (
          <p>
            Hoá đơn <strong>{failure.draftCode}</strong> đã được lưu ở trạng thái nháp.
            Bấm THANH TOÁN để thử lại, hoặc vào mục Hoá đơn để hoàn tất sau.
          </p>
        ) : (
          <p>Chưa có hoá đơn nào được tạo, giỏ hàng vẫn còn nguyên.</p>
        )}
      </AlertDescription>
    </Alert>
  )
}
