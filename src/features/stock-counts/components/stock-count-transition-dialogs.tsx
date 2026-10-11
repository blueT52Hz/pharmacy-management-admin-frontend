import { toast } from 'sonner'
import type { StockCountDetail } from '@/api/contract'
import { useCancelStockCount, useStartStockCount } from '@/api/hooks/use-stock-counts'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  count: StockCountDetail
}

/** Chạy một chuyển tiếp, toast kết quả; lỗi nghiệp vụ hiện nguyên văn message server. */
async function run(action: () => Promise<unknown>, okMsg: string, onDone: () => void) {
  try {
    await action()
    toast.success(okMsg)
    onDone()
  } catch (error) {
    toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
  }
}

export function StartCountDialog({ open, onOpenChange, count }: Props) {
  const start = useStartStockCount()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      isLoading={start.isPending}
      className='max-w-md'
      title={`Bắt đầu kiểm phiếu ${count.code}?`}
      desc={`Phiếu có ${count.lines.length} dòng cần đếm. Sau khi bắt đầu có thể nhập số đếm dần và lưu từng phần.`}
      confirmText='Bắt đầu kiểm'
      cancelBtnText='Để sau'
      handleConfirm={() =>
        run(
          () => start.mutateAsync(count.id),
          `Đã bắt đầu kiểm phiếu ${count.code}`,
          () => onOpenChange(false)
        )
      }
    />
  )
}

export function CancelCountDialog({ open, onOpenChange, count }: Props) {
  const cancel = useCancelStockCount()
  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={onOpenChange}
      isLoading={cancel.isPending}
      className='max-w-md'
      title={`Huỷ phiếu ${count.code}?`}
      desc='Phiếu bị huỷ và không còn sửa được. Số đã đếm sẽ bị bỏ; tồn kho không thay đổi.'
      confirmText='Huỷ phiếu'
      cancelBtnText='Đóng'
      handleConfirm={() =>
        run(
          () => cancel.mutateAsync(count.id),
          `Đã huỷ phiếu ${count.code}`,
          () => onOpenChange(false)
        )
      }
    />
  )
}
