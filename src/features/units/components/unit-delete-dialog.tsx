import { toast } from 'sonner'
import type { Unit } from '@/api/contract'
import { useDeleteUnit } from '@/api/hooks/use-units'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: Unit
}

/**
 * Xoá mềm. BE từ chối (1602 INVALID_REFERENCE) khi còn hàng hoá dùng đơn vị này —
 * hiện nguyên câu BE trả về vì nó nói rõ lý do.
 */
export function UnitDeleteDialog({ open, onOpenChange, currentRow }: Props) {
  const deleteUnit = useDeleteUnit()

  const handleConfirm = async () => {
    try {
      await deleteUnit.mutateAsync(currentRow.id)
      toast.success(`Đã xoá đơn vị ${currentRow.name}`)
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
      isLoading={deleteUnit.isPending}
      className='max-w-md'
      title={`Xoá đơn vị ${currentRow.name}?`}
      desc={`Chỉ xoá được khi không còn hàng hoá nào dùng đơn vị này. Mã ${currentRow.code} vẫn bị giữ, không dùng lại được.`}
      confirmText='Xoá'
    />
  )
}
