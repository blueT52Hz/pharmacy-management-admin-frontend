import { toast } from 'sonner'
import type { Branch } from '@/api/contract'
import { useUpdateBranch } from '@/api/hooks/use-branches'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: Branch
}

/** Ngừng / kích hoạt = PATCH status. Chi nhánh ngừng không còn chọn được ở ô chọn chi nhánh. */
export function BranchStatusDialog({ open, onOpenChange, currentRow }: Props) {
  const update = useUpdateBranch()
  const stopping = currentRow.status === 'ACTIVE'

  const handleConfirm = async () => {
    try {
      await update.mutateAsync({
        id: currentRow.id,
        input: { status: stopping ? 'INACTIVE' : 'ACTIVE' },
      })
      toast.success(stopping ? `Đã ngừng ${currentRow.name}` : `Đã kích hoạt ${currentRow.name}`)
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      destructive={stopping}
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={update.isPending}
      className='max-w-md'
      title={stopping ? `Ngừng hoạt động ${currentRow.name}?` : `Kích hoạt ${currentRow.name}?`}
      desc={
        stopping
          ? 'Chi nhánh không còn hiện trong ô chọn chi nhánh và không gán được cho người dùng mới. Dữ liệu cũ vẫn giữ nguyên.'
          : 'Chi nhánh hiện lại trong ô chọn chi nhánh và gán được cho người dùng.'
      }
      confirmText={stopping ? 'Ngừng hoạt động' : 'Kích hoạt'}
    />
  )
}
