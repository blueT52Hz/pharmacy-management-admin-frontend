import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** Độ dài tối đa của lý do (BE: ≤500). */
  maxLength?: number
  isLoading?: boolean
  /** Gọi với lý do đã trim (không rỗng). Dialog tự đóng + xoá lý do khi promise thành công; ném lỗi → giữ mở. */
  onConfirm: (reason: string) => void | Promise<void>
}

/**
 * Dialog huỷ phiếu kho có lý do bắt buộc (điều chỉnh/chuyển kho chế độ BE). Dùng Dialog của app,
 * không dùng hộp thoại trình duyệt. Lỗi từ `onConfirm` do nơi gọi tự toast.
 */
export function DocCancelReasonDialog({
  open, onOpenChange, title, description, maxLength = 500, isLoading = false, onConfirm,
}: Props) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const trimmed = reason.trim()
  const running = isLoading || busy

  const submit = async () => {
    if (!trimmed || running) return
    setBusy(true)
    try {
      await onConfirm(trimmed)
      setReason('')
      onOpenChange(false)
    } catch {
      // Giữ dialog mở để người dùng thử lại; thông báo lỗi do onConfirm xử lý.
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !running && onOpenChange(v)}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className='space-y-1.5'>
          <Label htmlFor='doc-cancel-reason'>Lý do hủy <span className='text-destructive'>*</span></Label>
          <Textarea
            id='doc-cancel-reason'
            rows={3}
            maxLength={maxLength}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder='Nhập lý do hủy phiếu'
          />
          <p className='text-muted-foreground text-end text-xs'>{reason.length}/{maxLength}</p>
        </div>
        <DialogFooter>
          <Button variant='outline' disabled={running} onClick={() => onOpenChange(false)}>Đóng</Button>
          <Button variant='destructive' disabled={running || !trimmed} onClick={() => void submit()}>
            {running ? 'Đang hủy…' : 'Hủy phiếu'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
