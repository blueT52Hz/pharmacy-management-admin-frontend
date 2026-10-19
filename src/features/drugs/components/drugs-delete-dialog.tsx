import { toast } from 'sonner'
import type { DrugWithUnits } from '@/api/contract'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { useDeleteDrug } from '@/api/hooks/use-drugs'
import { useDeleteProduct } from '@/api/hooks/use-products-be'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { getApiError } from '@/lib/get-api-error'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow: DrugWithUnits
}

/** Xác nhận xoá; hàng đã có phát sinh thì server từ chối và báo dùng Ngừng kinh doanh. */
export function DrugsDeleteDialog({ open, onOpenChange, currentRow }: Props) {
  const mutation = useDeleteDrug()
  // Chế độ BE: xoá mềm ở BE /product (còn tồn/chứng từ dở → 1709 PRODUCT_HAS_STOCK, hiện nguyên message BE).
  const deleteProduct = useDeleteProduct()
  const beMode = isProductFromBe()

  const handleConfirm = async () => {
    try {
      if (beMode) await deleteProduct.mutateAsync(currentRow.id)
      else await mutation.mutateAsync(currentRow.id)
      toast.success(`Đã xóa ${currentRow.name}`)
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
      isLoading={beMode ? deleteProduct.isPending : mutation.isPending}
      className='max-w-md'
      title={`Xóa ${currentRow.name}?`}
      desc={
        beMode ? (
          <>
            Hàng <strong>{currentRow.code}</strong> sẽ bị xóa khỏi danh mục (xóa mềm, mã hàng không dùng lại được).
            Hàng còn tồn hoặc còn chứng từ dở sẽ bị từ chối; hàng đã nhập/bán hãy dùng Ngừng kinh doanh.
          </>
        ) : (
          <>
            Hàng <strong>{currentRow.code}</strong> sẽ bị xóa vĩnh viễn khỏi danh mục, không thể khôi phục.
            Chỉ xóa được hàng chưa có phát sinh giao dịch; hàng đã nhập/bán hãy dùng Ngừng kinh doanh.
          </>
        )
      }
      confirmText='Xóa'
    />
  )
}
