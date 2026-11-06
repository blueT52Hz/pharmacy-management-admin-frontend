import { toast } from 'sonner'
import type { StockTransferDetail } from '@/api/contract'
import {
  useApproveTransfer,
  useCancelTransfer,
  useRejectTransfer,
  useShipTransfer,
  useSubmitTransfer,
} from '@/api/hooks/use-stock-transfers'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DocCancelReasonDialog } from '@/components/stock-doc/doc-cancel-reason-dialog'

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
    toast.error(getApiError(error)?.message ?? (error instanceof Error && error.message ? error.message : 'Đã có lỗi xảy ra!'))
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

/** Chế độ BE: "Gửi hàng" (ship) — cũng dùng làm câu hỏi "Gửi hàng luôn?" sau khi tạo phiếu. */
function ShipTransferDialog({ open, onOpenChange, transfer }: Props) {
  const ship = useShipTransfer()
  // BE (audit v2.1): phiếu chờ gửi tạo trước khi lý do chuyển thành bắt buộc thì không ship được tới khi sửa bổ sung.
  const missingNote = !transfer.note?.trim()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      isLoading={ship.isPending}
      disabled={missingNote}
      className='max-w-md'
      title={`Gửi hàng phiếu ${transfer.code}?`}
      desc={
        missingNote ? (
          <span className='text-destructive'>
            Phiếu chưa có <strong>lý do chuyển</strong> nên chưa gửi hàng được. Bấm <strong>Sửa</strong> phiếu để
            bổ sung lý do rồi gửi lại.
          </span>
        ) : (
          <>
            Gửi hàng sẽ <strong>trừ hàng khỏi kho chi nhánh gửi ngay bây giờ</strong>. Hàng ở
            trạng thái đang chuyển cho tới khi chi nhánh nhận xác nhận.
          </>
        )
      }
      confirmText='Gửi hàng'
      cancelBtnText='Để sau'
      handleConfirm={() =>
        runTransition(
          () => ship.mutateAsync(transfer.id),
          `Đã gửi hàng phiếu ${transfer.code}`,
          () => onOpenChange(false)
        )
      }
    />
  )
}

/** Người duyệt phải biết hàng bị trừ NGAY lúc duyệt, không phải lúc bên kia nhận. */
export function ApproveTransferDialog({ open, onOpenChange, transfer }: Props) {
  if (isRealDomain('stock-transfer')) {
    return <ShipTransferDialog open={open} onOpenChange={onOpenChange} transfer={transfer} />
  }
  return <MockApproveDialog open={open} onOpenChange={onOpenChange} transfer={transfer} />
}

function MockApproveDialog({ open, onOpenChange, transfer }: Props) {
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
  // Chế độ BE: huỷ bắt buộc lý do (≤500) qua dialog dùng chung.
  if (isRealDomain('stock-transfer')) {
    return (
      <DocCancelReasonDialog
        open={open}
        onOpenChange={onOpenChange}
        title={`Huỷ phiếu ${transfer.code}?`}
        description={
          inTransit
            ? 'Toàn bộ hàng được trả về kho chi nhánh gửi, đúng lô đã xuất.'
            : 'Phiếu chờ gửi hàng sẽ bị huỷ. Chưa có hàng nào bị trừ.'
        }
        isLoading={cancel.isPending}
        onConfirm={async (reason) => {
          try {
            await cancel.mutateAsync({ id: transfer.id, reason })
            toast.success(`Đã huỷ phiếu ${transfer.code}`)
          } catch (error) {
            toast.error(getApiError(error)?.message ?? (error instanceof Error && error.message ? error.message : 'Đã có lỗi xảy ra!'))
            throw error
          }
        }}
      />
    )
  }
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
