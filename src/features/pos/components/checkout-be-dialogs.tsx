import { DocCancelReasonDialog } from '@/components/stock-doc/doc-cancel-reason-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type Props = {
  pendingCode?: string
  cancelOpen: boolean
  onCancelOpenChange: (open: boolean) => void
  onCancelConfirm: (reason: string) => Promise<void>
  leaveOpen: boolean
  onLeaveOpenChange: (open: boolean) => void
  /** Người bán chọn "Vẫn đóng" dù còn đơn PENDING. */
  onLeaveConfirm: () => void
}

/** Hai dialog app của checkout BE: huỷ đơn PENDING (lý do) và nhắc khi đóng lúc còn đơn giữ hàng. */
export function CheckoutBeDialogs({
  pendingCode, cancelOpen, onCancelOpenChange, onCancelConfirm, leaveOpen, onLeaveOpenChange, onLeaveConfirm,
}: Props) {
  return (
    <>
      <DocCancelReasonDialog
        open={cancelOpen}
        onOpenChange={onCancelOpenChange}
        title={`Huỷ đơn ${pendingCode ?? ''}`}
        description='Hàng đang giữ cho đơn này sẽ được trả về tồn. Gợi ý lý do: Khách không thanh toán.'
        onConfirm={onCancelConfirm}
      />
      <Dialog open={leaveOpen} onOpenChange={onLeaveOpenChange}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>Đơn đang giữ hàng</DialogTitle>
            <DialogDescription>
              Đơn {pendingCode} đang giữ hàng; tự huỷ sau 30 phút hoặc huỷ ở Hoá đơn bán.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant='outline' onClick={() => onLeaveOpenChange(false)}>Ở lại thu tiền</Button>
            <Button onClick={onLeaveConfirm}>Vẫn đóng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
