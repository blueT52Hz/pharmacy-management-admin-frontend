import { toast } from 'sonner'
import type { NationalDrugRow } from '@/api/contract'
import { useDeleteManualDrug } from '@/api/hooks/use-manual-drugs'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  row: NationalDrugRow
  drugId: string
}

/**
 * Xác nhận xoá thuốc tự thêm. BE chặn khi còn hàng hoá dùng thuốc (DRUG_IN_USE, message đã kèm số hàng hoá) - báo
 * nguyên message của BE.
 */
export function NationalDrugDeleteDialog({ open, onOpenChange, row, drugId }: Props) {
  const remove = useDeleteManualDrug()
  const confirm = () =>
    remove.mutate(drugId, {
      onSuccess: () => {
        toast.success('Đã xoá thuốc')
        onOpenChange(false)
      },
      onError: (error) => toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!'),
    })
  return (
    <ConfirmDialog
      destructive
      open={open}
      onOpenChange={onOpenChange}
      handleConfirm={confirm}
      isLoading={remove.isPending}
      className='max-w-md'
      title={`Xoá thuốc ${row.name}?`}
      desc='Chỉ xoá được khi chưa có hàng hóa nào dùng thuốc này.'
      confirmText='Xoá'
    />
  )
}
