import { useState } from 'react'
import { DocCancelReasonDialog } from '@/components/stock-doc/doc-cancel-reason-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import type { PosCheckout } from '../lib/use-checkout'

type Props = {
  checkout: PosCheckout
  /** Số tiền giảm hiện tại — thử thu lại BE phải gửi đúng số đã dùng khi tạo đơn. */
  discount: number
}

/**
 * Lỗi thanh toán: nói rõ đã có hoá đơn nháp (mock) / đơn đang giữ hàng (BE) chưa để
 * người bán khỏi nhập lại. BE còn đơn PENDING → thử thu lại hoặc huỷ để trả hàng về tồn.
 */
export function CheckoutFailureAlert({ checkout, discount }: Props) {
  const [cancelOpen, setCancelOpen] = useState(false)
  const { failure, pending, busy } = checkout
  if (!failure) return null
  const title =
    failure.code === 'PRICE_CHANGED'
      ? 'Giá đã thay đổi'
      : failure.code === 'INSUFFICIENT_STOCK'
        ? 'Không đủ tồn kho'
        : 'Chưa bán được'
  const draftCode = 'draftCode' in failure ? failure.draftCode : undefined

  return (
    <>
      <Alert variant='destructive'>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription className='space-y-2'>
          <p>{failure.message}</p>
          {failure.code === 'INSUFFICIENT_STOCK' && <p>Giảm số lượng trong giỏ rồi thanh toán lại.</p>}
          {pending ? (
            <>
              <p>
                Đơn <strong>{pending.code}</strong> đang giữ hàng (tự huỷ sau 30 phút). Thử thu lại hoặc
                huỷ đơn để trả hàng về tồn.
              </p>
              <div className='flex gap-2'>
                {failure.code !== 'PRICE_CHANGED' && checkout.retryPay && (
                  <Button size='sm' variant='outline' disabled={busy} onClick={() => void checkout.retryPay?.(discount)}>
                    Thử thu lại
                  </Button>
                )}
                <Button size='sm' variant='outline' disabled={busy} onClick={() => setCancelOpen(true)}>
                  Huỷ đơn
                </Button>
              </div>
            </>
          ) : draftCode ? (
            <p>
              Hoá đơn <strong>{draftCode}</strong> đã được lưu ở trạng thái nháp. Bấm THANH TOÁN để thử
              lại, hoặc vào mục Hoá đơn để hoàn tất sau.
            </p>
          ) : (
            <p>Chưa có hoá đơn nào được tạo, giỏ hàng vẫn còn nguyên.</p>
          )}
        </AlertDescription>
      </Alert>
      {checkout.cancelPending && (
        <DocCancelReasonDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          title={`Huỷ đơn ${pending?.code ?? ''}`}
          description='Hàng đang giữ cho đơn này sẽ được trả về tồn. Gợi ý lý do: Khách không thanh toán.'
          onConfirm={checkout.cancelPending}
        />
      )}
    </>
  )
}
