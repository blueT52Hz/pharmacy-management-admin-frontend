import { useState } from 'react'
import { toast } from 'sonner'
import { useCancelGoodsReceipt } from '@/api/hooks/use-goods-receipts'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toastReceiptWarnings } from '../lib/toast-receipt-warnings'

const MAX_REASON = 500

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  receipt: { id: string; code: string; status: string }
  /** Gọi sau khi huỷ thành công (vd editor điều hướng về danh sách). */
  onCancelled?: () => void
}

/**
 * Huỷ phiếu nhập. Chế độ BE: bắt buộc lý do (≤500), huỷ được cả phiếu đã xác nhận (tồn bị đảo).
 * Mock: chỉ huỷ nháp, không lý do — giữ như cũ.
 */
export function GoodsReceiptCancelDialog({ open, onOpenChange, receipt, onCancelled }: Props) {
  const cancel = useCancelGoodsReceipt()
  const real = isRealDomain('goods-receipt')
  const [reason, setReason] = useState('')
  const trimmed = reason.trim()
  const confirmed = receipt.status === 'confirmed'

  const submit = async () => {
    try {
      const res = await cancel.mutateAsync(real ? { id: receipt.id, reason: trimmed } : receipt.id)
      toast.success(`Đã huỷ phiếu ${receipt.code}`)
      toastReceiptWarnings(res.warnings)
      setReason('')
      onOpenChange(false)
      onCancelled?.()
    } catch (e) {
      // 1707/1701...: hiện nguyên câu BE. 1713: phiếu còn phiếu chi lập tay (câu BE liệt kê mã TTPN) → gợi ý huỷ phiếu chi trước.
      const err = getApiError(e)
      toast.error(err?.message ?? (e instanceof Error ? e.message : 'Huỷ phiếu thất bại'),
        err?.code === 'RECEIPT_HAS_PAYMENTS' ? { description: 'Huỷ các phiếu chi đó ở tab Công nợ của nhà cung cấp (hoặc tab Lịch sử thanh toán), rồi huỷ lại phiếu nhập.' } : undefined)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !cancel.isPending && onOpenChange(v)}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Huỷ phiếu {receipt.code}?</DialogTitle>
          <DialogDescription>
            {confirmed
              ? 'Phiếu đã nhập kho: huỷ sẽ trừ lại tồn kho của các lô đã nhập (không huỷ được nếu lô đã xuất bán hoặc còn phiếu chi lập tay). Phiếu chi tự sinh khi hoàn thành sẽ được huỷ theo.'
              : 'Phiếu tạm sẽ chuyển sang Đã huỷ. Tồn kho không bị ảnh hưởng.'}
          </DialogDescription>
        </DialogHeader>
        {real && (
          <div className='space-y-1.5'>
            <Label htmlFor='gr-cancel-reason'>Lý do huỷ <span className='text-destructive'>*</span></Label>
            <Textarea
              id='gr-cancel-reason'
              rows={3}
              maxLength={MAX_REASON}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder='Nhập lý do huỷ phiếu'
            />
            <p className='text-muted-foreground text-end text-xs'>{reason.length}/{MAX_REASON}</p>
          </div>
        )}
        <DialogFooter>
          <Button variant='outline' disabled={cancel.isPending} onClick={() => onOpenChange(false)}>Đóng</Button>
          <Button variant='destructive' disabled={cancel.isPending || (real && !trimmed)} onClick={() => void submit()}>
            {cancel.isPending ? 'Đang huỷ…' : 'Huỷ phiếu'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
