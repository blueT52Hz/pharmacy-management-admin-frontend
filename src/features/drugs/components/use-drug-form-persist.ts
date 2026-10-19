import type { DrugListItem, UpdateDrugInput } from '@/api/contract'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { toBeProductCreate, toBeProductPatch } from '@/api/adapters/be-product-payload'
import { useCreateProduct, useUpdateProduct } from '@/api/hooks/use-products-be'
import { useCreateDrug, useUpdateDrug } from '@/api/hooks/use-drugs'
import { toFormValues } from './drug-form-values'

/**
 * Lưu form thuốc: mock toàn phần gọi `/drugs`, chế độ BE (domain `product` thật) ghi thẳng `/product`.
 * Lỗi được ném lại cho drawer gắn vào ô hoặc toast. Trả `false` khi sửa mà không có gì đổi (không gọi API).
 */
export function useDrugFormPersist() {
  const createDrug = useCreateDrug()
  const updateDrug = useUpdateDrug()
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()

  const persist = async (data: UpdateDrugInput, currentRow?: DrugListItem): Promise<boolean> => {
    if (!isProductFromBe()) {
      if (currentRow) await updateDrug.mutateAsync({ id: currentRow.id, input: data })
      else await createDrug.mutateAsync(data)
      return true
    }
    // "Sao chép" cũng đi đường tạo (currentRow trống).
    if (!currentRow) {
      await createProduct.mutateAsync(toBeProductCreate(data))
      return true
    }
    // PATCH chỉ trường đã đổi so với lúc mở form; rỗng = không có gì để lưu.
    const patch = toBeProductPatch(data, toFormValues(currentRow))
    if (Object.keys(patch).length === 0) return false
    await updateProduct.mutateAsync({ id: currentRow.id, input: patch })
    return true
  }

  const isPending =
    createDrug.isPending || updateDrug.isPending || createProduct.isPending || updateProduct.isPending
  return { persist, isPending }
}
