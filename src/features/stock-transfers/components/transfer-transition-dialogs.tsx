import { toast } from 'sonner'
import type { StockTransferDetail } from '@/api/contract'
import {
  useApproveTransfer,
  useCancelTransfer,
  useRejectTransfer,
  useSubmitTransfer,
} from '@/api/hooks/use-stock-transfers'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  transfer: StockTransferDetail
}

/** Chạy một chuyển tiếp, toast kết quả; lỗi nghiệp vụ hiện nguyên văn message server. */
async function runTransition(
  action: () => Promise<unknown>,
  successMsg: string,
  onDone: () => void
) {
  try {
    await action()
    toast.success(successMsg)
    onDone()
  } catch (error) {
    toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
  }
}

export function SubmitTransferDialog({ open, onOpenChange, transfer }: Props) {
  const submit = useSubmitTransfer()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      isLoading={submit.isPending}
      className='max-w-md'
      title={`Gửi duyệt phiếu ${transfer.code}?`}
      desc='Phiếu chuyển sang trạng thái chờ duyệt và không sửa được nữa. Chưa có hàng nào bị trừ cho tới khi quản lý chi nhánh gửi duyệt.'
      confirmText='Gửi duyệt'
      cancelBtnText='Để sau'
      handleConfirm={() =>
        runTransition(
          () => submit.mutateAsync(transfer.id),
          `Đã gửi duyệt phiếu ${transfer.code}`,
          () => onOpenChange(false)
        )
      }
    />
  )
}

/** Người duyệt phải biết hàng bị trừ NGAY lúc duyệt, không phải lúc bên kia nhận. */
export function ApproveTransferDialog({ open, onOpenChange, transfer }: Props) {
  const approve = useApproveTransfer()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      isLoading={approve.isPending}
      className='max-w-md'
      title={`Duyệt phiếu ${transfer.code}?`}
      desc={
        <>
          Duyệt phiếu sẽ <strong>trừ hàng khỏi kho chi nhánh gửi ngay bây giờ</strong>.
          Hàng sẽ ở trạng thái đang chuyển cho tới khi chi nhánh nhận xác nhận.
        </>
      }
      confirmText='Duyệt và xuất kho'
      handleConfirm={() =>
        runTransition(
          () => approve.mutateAsync(transfer.id),
          `Đã duyệt phiếu ${transfer.code}, hàng đang chuyển`,
          () => onOpenChange(false)
        )
      }
    />
  )
}

export function RejectTransferDialog({ open, onOpenChange, transfer }: Props) {
  const reject = useRejectTransfer()
  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={onOpenChange}
      isLoading={reject.isPending}
      className='max-w-md'
      title={`Từ chối phiếu ${transfer.code}?`}
      desc='Phiếu quay về trạng thái nháp để người tạo sửa lại. Chưa có hàng nào bị trừ.'
      confirmText='Từ chối'
      handleConfirm={() =>
        runTransition(
          () => reject.mutateAsync(transfer.id),
          `Đã từ chối phiếu ${transfer.code}`,
          () => onOpenChange(false)
        )
      }
    />
  )
}

/** Hai nội dung khác hẳn: nháp chưa trừ gì, đang chuyển thì phải trả hàng về kho gửi. */
export function CancelTransferDialog({ open, onOpenChange, transfer }: Props) {
  const cancel = useCancelTransfer()
  const inTransit = transfer.status === 'in_transit'
  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={onOpenChange}
      isLoading={cancel.isPending}
      className='max-w-md'
      title={`Huỷ phiếu ${transfer.code}?`}
      desc={
        inTransit ? (
          <>
            Phiếu sẽ bị huỷ và{' '}
            <strong>toàn bộ hàng được trả về kho chi nhánh gửi</strong>, đúng lô đã xuất.
          </>
        ) : (
          'Phiếu nháp sẽ bị huỷ. Chưa có hàng nào bị trừ.'
        )
      }
      confirmText='Huỷ phiếu'
      cancelBtnText='Đóng'
      handleConfirm={() =>
        runTransition(
          () => cancel.mutateAsync(transfer.id),
          inTransit
            ? `Đã huỷ phiếu ${transfer.code}, hàng đã trả về kho gửi`
            : `Đã huỷ phiếu ${transfer.code}`,
          () => onOpenChange(false)
        )
      }
    />
  )
}
