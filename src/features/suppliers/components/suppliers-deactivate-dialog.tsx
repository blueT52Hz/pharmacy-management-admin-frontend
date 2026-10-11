import { toast } from 'sonner'
import type { Supplier } from '@/api/contract'
import { useDeactivateSupplier } from '@/api/hooks/use-suppliers'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: Supplier
}

export function SuppliersDeactivateDialog({
  open,
  onOpenChange,
  currentRow,
}: Props) {
  const deactivate = useDeactivateSupplier()

  const handleConfirm = async () => {
    try {
      await deactivate.mutateAsync(currentRow.id)
      toast.success(`Đã ngừng hợp tác với ${currentRow.name}`)
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={deactivate.isPending}
      className='max-w-md'
      title={`Ngừng hợp tác với ${currentRow.name}?`}
      desc={
        <>
          Nhà cung cấp <strong>{currentRow.code}</strong> sẽ chuyển sang trạng
          thái ngừng hợp tác và không còn xuất hiện khi tạo phiếu nhập. Lịch sử
          nhập hàng vẫn được giữ.
        </>
      }
      confirmText='Ngừng hợp tác'
    />
  )
}
