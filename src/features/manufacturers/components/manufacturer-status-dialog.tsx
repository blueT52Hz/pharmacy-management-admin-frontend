import { toast } from 'sonner'
import type { Manufacturer } from '@/api/contract'
import { useUpdateManufacturer } from '@/api/hooks/use-manufacturers'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: Manufacturer
}

/** Ngừng / kích hoạt = PATCH status. Nhà sản xuất ngừng không còn hiện trong ô chọn khi tạo hàng hoá mới. */
export function ManufacturerStatusDialog({ open, onOpenChange, currentRow }: Props) {
  const update = useUpdateManufacturer()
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
          ? 'Nhà sản xuất không còn hiện trong ô chọn khi tạo hàng hoá mới. Hàng hoá cũ vẫn giữ nguyên.'
          : 'Nhà sản xuất hiện lại trong ô chọn khi tạo hàng hoá.'
      }
      confirmText={stopping ? 'Ngừng hoạt động' : 'Kích hoạt'}
    />
  )
}
