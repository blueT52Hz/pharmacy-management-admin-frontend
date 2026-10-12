import { toast } from 'sonner'
import type { DrugWithUnits } from '@/api/contract'
import { useActivateDrug, useDeactivateDrug } from '@/api/hooks/use-drugs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { getApiError } from '@/lib/get-api-error'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: DrugWithUnits
  /** deactivate: ngừng kinh doanh (mặc định); activate: kinh doanh lại. */
  mode?: 'deactivate' | 'activate'
}

export function DrugsDeactivateDialog({ open, onOpenChange, currentRow, mode = 'deactivate' }: Props) {
  const deactivate = useDeactivateDrug()
  const activate = useActivateDrug()
  const isActivate = mode === 'activate'
  const mutation = isActivate ? activate : deactivate

  const handleConfirm = async () => {
    try {
      await mutation.mutateAsync(currentRow.id)
      toast.success(
        isActivate
          ? `Đã cho phép kinh doanh lại ${currentRow.name}`
          : `Đã ngừng kinh doanh ${currentRow.name}`
      )
      onOpenChange(false)
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      destructive={!isActivate}
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={handleConfirm}
      isLoading={mutation.isPending}
      className='max-w-md'
      title={isActivate ? `Kinh doanh lại ${currentRow.name}?` : `Ngừng kinh doanh ${currentRow.name}?`}
      desc={
        isActivate ? (
          <>
            Hàng <strong>{currentRow.code}</strong> sẽ được kinh doanh trở lại
            và xuất hiện khi bán hàng.
          </>
        ) : (
          <>
            Hàng <strong>{currentRow.code}</strong> sẽ chuyển sang trạng thái
            ngừng kinh doanh và không còn xuất hiện khi bán hàng. Dữ liệu tồn
            kho và lịch sử bán vẫn được giữ.
          </>
        )
      }
      confirmText={isActivate ? 'Kinh doanh lại' : 'Ngừng kinh doanh'}
    />
  )
}
