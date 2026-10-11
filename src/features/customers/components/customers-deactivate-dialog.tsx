import { toast } from 'sonner'
import type { Customer } from '@/api/contract'
import { useDeactivateCustomer } from '@/api/hooks/use-customers'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: Customer
}

export function CustomersDeactivateDialog({
  open,
  onOpenChange,
  currentRow,
}: Props) {
  const deactivate = useDeactivateCustomer()

  const handleConfirm = async () => {
    try {
      await deactivate.mutateAsync(currentRow.id)
      toast.success(`Đã ngừng theo dõi ${currentRow.name}`)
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
      title={`Ngừng theo dõi ${currentRow.name}?`}
      desc='Khách hàng sẽ không còn xuất hiện khi bán hàng. Lịch sử mua hàng vẫn được giữ.'
      confirmText='Ngừng theo dõi'
    />
  )
}
