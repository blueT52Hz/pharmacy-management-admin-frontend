import { toast } from 'sonner'
import type { Branch } from '@/api/contract'
import { useDeleteBranch } from '@/api/hooks/use-branches'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: Branch
}

/**
 * Xoá mềm. BE từ chối (1602 INVALID_REFERENCE) khi còn người dùng hoặc còn hàng/chứng từ kho dở —
 * hiện nguyên câu BE trả về vì nó nói rõ lý do.
 */
export function BranchDeleteDialog({ open, onOpenChange, currentRow }: Props) {
  const deleteBranch = useDeleteBranch()

  const handleConfirm = async () => {
    try {
      await deleteBranch.mutateAsync(currentRow.id)
      toast.success(`Đã xoá chi nhánh ${currentRow.name}`)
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
      isLoading={deleteBranch.isPending}
      className='max-w-md'
      title={`Xoá chi nhánh ${currentRow.name}?`}
      desc={`Chỉ xoá được khi chi nhánh chưa từng gán cho người dùng nào (kể cả người dùng đã xoá) và không còn hàng tồn hay chứng từ kho dở. Muốn thôi dùng chi nhánh thì chọn "Ngừng hoạt động". Mã ${currentRow.code} vẫn bị giữ, không dùng lại được.`}
      confirmText='Xoá'
    />
  )
}
