import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { DrugListItem, UpdateDrugInput } from '@/api/contract'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { uploadPendingImages } from '@/api/adapters/be-product-images'
import { toBeProductCreate, toBeProductPatch, type BeProductPayload } from '@/api/adapters/be-product-payload'
import { createBeOpeningStock, useCreateProduct, useUpdateProduct } from '@/api/hooks/use-products-be'
import { getApiError } from '@/lib/get-api-error'
import { useCreateDrug, useUpdateDrug } from '@/api/hooks/use-drugs'
import { toFormValues } from './drug-form-values'

/** `false` = sửa mà không có gì đổi; `code` = mã hàng của bản vừa tạo. */
type PersistResult = false | { code?: string }

/** Ảnh giữ nguyên thứ tự và nội dung thì không gửi lại. */
const sameImages = (a: string[], b: string[]) => a.length === b.length && a.every((s, i) => s === b[i])

/**
 * Lưu form thuốc: mock toàn phần gọi `/drugs`, chế độ BE (domain `product` thật) ghi thẳng `/product`.
 * Chế độ BE tải ảnh mới (data URL) lên `/product-image` trước rồi gửi `imageUrls`.
 * Lỗi được ném lại cho drawer gắn vào ô hoặc toast. Trả `false` khi sửa mà không có gì đổi (không gọi API);
 * tạo mới thì trả kèm `code` server vừa sinh (form không gửi mã).
 */
export function useDrugFormPersist() {
  const createDrug = useCreateDrug()
  const updateDrug = useUpdateDrug()
  const createProduct = useCreateProduct()
  const updateProduct = useUpdateProduct()
  const qc = useQueryClient()
  // Đang gửi tồn đầu (sau khi tạo hàng xong): vẫn khoá nút Lưu, tránh bấm đúp ghi tồn hai lần (BE M4).
  const [openingPending, setOpeningPending] = useState(false)

  const persist = async (data: UpdateDrugInput, currentRow?: DrugListItem): Promise<PersistResult> => {
    if (!isProductFromBe()) {
      if (currentRow) {
        await updateDrug.mutateAsync({ id: currentRow.id, input: data })
        return {}
      }
      return { code: (await createDrug.mutateAsync(data)).code }
    }
    // "Sao chép" cũng đi đường tạo (currentRow trống).
    if (!currentRow) {
      const created = await createProduct.mutateAsync(toBeProductCreate(data, await uploadPendingImages(data.images)))
      // Tồn đầu (hàng không theo lô): hàng đã tạo xong — lỗi tồn đầu báo riêng, không coi là tạo hàng thất bại.
      if (data.openingStock && !data.trackLots) {
        setOpeningPending(true)
        try {
          await createBeOpeningStock({ productId: created.id, ...data.openingStock })
          await qc.invalidateQueries({ queryKey: ['drugs'] })
        } catch (error) {
          // 1709 (PRODUCT_HAS_STOCK) ngay sau khi vừa tạo hàng: một lần gửi khác đã ghi tồn đầu xong → bỏ qua.
          if (getApiError(error)?.code !== 'PRODUCT_HAS_STOCK') {
            toast.error(`Đã tạo hàng nhưng chưa nhập được tồn đầu: ${getApiError(error)?.message ?? 'lỗi không rõ'}`)
          } else await qc.invalidateQueries({ queryKey: ['drugs'] })
        } finally {
          setOpeningPending(false)
        }
      }
      return { code: created.code }
    }
    const patch = await buildUpdatePatch(data, currentRow)
    if (Object.keys(patch).length === 0) return false
    await updateProduct.mutateAsync({ id: currentRow.id, input: patch })
    return {}
  }

  /**
   * Chế độ BE, sửa: PATCH chỉ trường đã đổi so với lúc mở form; rỗng = không có gì để lưu. Thông tin thuốc không bao
   * giờ đi kèm (sửa ở Danh sách thuốc).
   */
  async function buildUpdatePatch(data: UpdateDrugInput, currentRow: DrugListItem): Promise<BeProductPayload> {
    const initial = toFormValues(currentRow)
    const imageUrls = sameImages(data.images, initial.images) ? undefined : await uploadPendingImages(data.images)
    return toBeProductPatch(data, initial, imageUrls)
  }

  const isPending =
    createDrug.isPending || updateDrug.isPending || createProduct.isPending || updateProduct.isPending ||
    openingPending
  return { persist, isPending }
}
