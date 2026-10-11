import { toast } from 'sonner'
import type { DrugWithUnits } from '@/api/contract'
import { useDeactivateDrug } from '@/api/hooks/use-drugs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { getApiError } from '@/lib/get-api-error'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: DrugWithUnits
}

export function DrugsDeactivateDialog({ open, onOpenChange, currentRow }: Props) {
  const deactivate = useDeactivateDrug()

  const handleConfirm = async () => {
    try {
      await deactivate.mutateAsync(currentRow.id)
      toast.success(`Đã ngừng kinh doanh ${currentRow.name}`)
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
      title={`Ngừng kinh doanh ${currentRow.name}?`}
      desc={
        <>
          Thuốc <strong>{currentRow.code}</strong> sẽ chuyển sang trạng thái
          ngừng kinh doanh và không còn xuất hiện khi bán hàng. Dữ liệu tồn
          kho và lịch sử bán vẫn được giữ.
        </>
      }
      confirmText='Ngừng kinh doanh'
    />
  )
}
