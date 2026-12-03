import { useState } from 'react'
import { Check, Copy, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { vietQrUrl } from '@/lib/vietqr'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { posMoney } from '../lib/pos-format'
import type { PosCheckout } from '../lib/use-checkout'

type Qr = NonNullable<PosCheckout['qr']>

/** Mã QR chuyển khoản của đơn đang chờ thu. Đóng hộp không huỷ đơn: màn bán vẫn theo dõi tiền về. */
export function PosTransferQrDialog({ checkout }: { checkout: PosCheckout }) {
  const { qr } = checkout
  return (
    <Dialog open={!!qr} onOpenChange={(open) => !open && !checkout.busy && checkout.closeQr?.()}>
      <DialogContent className='max-h-[95svh] overflow-y-auto sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Quét mã để thanh toán</DialogTitle>
          <DialogDescription className='sr-only'>Thông tin chuyển khoản của hoá đơn đang chờ thu.</DialogDescription>
        </DialogHeader>
        {qr && <QrBody key={qr.code} qr={qr} checkout={checkout} />}
      </DialogContent>
    </Dialog>
  )
}

function QrBody({ qr, checkout }: { qr: Qr; checkout: PosCheckout }) {
  const [transactionCode, setTransactionCode] = useState('')
  const [failedSrc, setFailedSrc] = useState<string>()
  const { account } = qr
  const src = vietQrUrl({
    bankCode: account.bankCode,
    accountNumber: account.accountNumber,
    accountHolder: account.accountHolder,
    amount: qr.total,
    content: qr.code,
  })

  const copyContent = async () => {
    try {
      await navigator.clipboard.writeText(qr.code)
      toast.success('Đã sao chép nội dung chuyển khoản')
    } catch {
      toast.error('Không sao chép được')
    }
  }

  return (
    <div className='space-y-3 text-center'>
      <p className='text-primary text-2xl font-bold tabular-nums'>{posMoney(qr.total)}</p>
      {failedSrc === src ? (
        <p className='text-muted-foreground rounded-md border border-dashed p-4 text-sm'>
          Không tải được ảnh QR - khách nhập tay theo thông tin bên dưới.
        </p>
      ) : (
        <img src={src} alt={`Mã QR chuyển khoản đơn ${qr.code}`} onError={() => setFailedSrc(src)}
          className='mx-auto aspect-square w-56 rounded-md border bg-white p-2' />
      )}
      <div className='space-y-0.5'>
        <p>{account.bankName}</p>
        <p className='text-lg font-semibold tabular-nums'>{account.accountNumber}</p>
        <p>{account.accountHolder}</p>
        <p className='flex items-center justify-center gap-1'>
          Nội dung: <b>{qr.code}</b>
          <Button type='button' variant='ghost' size='icon' className='size-7' aria-label='Sao chép nội dung'
            onClick={() => void copyContent()}>
            <Copy className='size-4' />
          </Button>
        </p>
      </div>
      <p role='status' className='text-muted-foreground flex items-center justify-center gap-2 text-sm'>
        <Loader2 className='size-4 animate-spin' /> Đang chờ khách chuyển khoản...
      </p>
      {checkout.failure && <p role='alert' className='text-destructive text-sm'>{checkout.failure.message}</p>}
      <Button type='button' size='lg' className='w-full bg-green-600 text-white hover:bg-green-700' disabled={checkout.busy}
        onClick={() => void checkout.confirmTransfer?.(transactionCode)}>
        <Check className='size-5' /> {checkout.busy ? 'Đang xử lý...' : 'Đã nhận chuyển khoản thành công'}
      </Button>
      <Input aria-label='Mã giao dịch' placeholder='Mã giao dịch (tuỳ chọn)' maxLength={100} value={transactionCode}
        disabled={checkout.busy} onChange={(e) => setTransactionCode(e.target.value)} />
      <Button type='button' variant='ghost' className='w-full' disabled={checkout.busy} onClick={() => checkout.closeQr?.()}>
        Đóng, đổi hình thức
      </Button>
    </div>
  )
}
