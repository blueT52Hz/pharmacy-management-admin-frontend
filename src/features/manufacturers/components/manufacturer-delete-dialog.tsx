import { toast } from 'sonner'
import type { Manufacturer } from '@/api/contract'
import { useDeleteManufacturer } from '@/api/hooks/use-manufacturers'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: Manufacturer
}

/**
 * Xoá mềm. BE từ chối (1602 INVALID_REFERENCE) khi còn hàng hoá dùng nhà sản xuất này —
 * hiện nguyên câu BE trả về vì nó nói rõ lý do.
 */
export function ManufacturerDeleteDialog({ open, onOpenChange, currentRow }: Props) {
  const deleteManufacturer = useDeleteManufacturer()

  const handleConfirm = async () => {
    try {
      await deleteManufacturer.mutateAsync(currentRow.id)
      toast.success(`Đã xoá nhà sản xuất ${currentRow.name}`)
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  const codeNote = currentRow.code ? ` Mã ${currentRow.code} vẫn bị giữ, không dùng lại được.` : ''

  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={deleteManufacturer.isPending}
      className='max-w-md'
      title={`Xoá nhà sản xuất ${currentRow.name}?`}
      desc={`Chỉ xoá được khi không còn hàng hoá nào dùng nhà sản xuất này. Muốn thôi dùng thì chọn "Ngừng hoạt động".${codeNote}`}
      confirmText='Xoá'
    />
  )
}
