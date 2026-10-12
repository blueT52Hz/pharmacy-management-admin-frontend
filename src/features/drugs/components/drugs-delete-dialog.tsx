import { toast } from 'sonner'
import type { DrugWithUnits } from '@/api/contract'
import { useDeleteDrug } from '@/api/hooks/use-drugs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { getApiError } from '@/lib/get-api-error'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: DrugWithUnits
}

/** Xác nhận xoá cứng; hàng đã có phát sinh thì server từ chối và báo dùng Ngừng kinh doanh. */
export function DrugsDeleteDialog({ open, onOpenChange, currentRow }: Props) {
  const mutation = useDeleteDrug()

  const handleConfirm = async () => {
    try {
      await mutation.mutateAsync(currentRow.id)
      toast.success(`Đã xóa ${currentRow.name}`)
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
      isLoading={mutation.isPending}
      className='max-w-md'
      title={`Xóa ${currentRow.name}?`}
      desc={
        <>
          Hàng <strong>{currentRow.code}</strong> sẽ bị xóa vĩnh viễn khỏi danh mục, không thể khôi phục.
          Chỉ xóa được hàng chưa có phát sinh giao dịch; hàng đã nhập/bán hãy dùng Ngừng kinh doanh.
        </>
      }
      confirmText='Xóa'
    />
  )
}
