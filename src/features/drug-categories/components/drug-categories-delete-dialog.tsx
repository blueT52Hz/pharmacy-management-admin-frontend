import { toast } from 'sonner'
import type { DrugCategory } from '@/api/contract'
import { useDeleteDrugCategory } from '@/api/hooks/use-drug-categories'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: DrugCategory
}

export function DrugCategoriesDeleteDialog({
  open,
  onOpenChange,
  currentRow,
}: Props) {
  const remove = useDeleteDrugCategory()

  const handleConfirm = async () => {
    try {
      await remove.mutateAsync(currentRow.id)
      toast.success(`Đã xoá nhóm ${currentRow.name}`)
      onOpenChange(false)
    } catch (error) {
      // DELETE_BLOCKED: server đã ghi rõ còn bao nhiêu thuốc — hiện nguyên văn.
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
      onOpenChange(false)
    }
  }

  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={remove.isPending}
      className='max-w-md'
      title={`Xoá nhóm ${currentRow.name}?`}
      desc='Xoá mềm: chỉ xoá được khi nhóm chưa từng có nhóm con và không có hàng hóa nào thuộc nhóm. Muốn thôi dùng nhóm thì chuyển sang "Ngừng hoạt động". Mã nhóm vẫn bị giữ.'
      confirmText='Xoá'
    />
  )
}
