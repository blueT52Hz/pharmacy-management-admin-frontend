import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { bePageSchema } from '@/api/contract'
import type { BeProductPayload } from '@/api/adapters/be-product-payload'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import { handledByCaller } from './use-rbac-invalidate'

/**
 * Ghi thuốc vào BE `/product` (domain `product` thật). Đọc vẫn đi `GET /drugs` của mock — store mock đã được
 * cầu nối nạp danh mục BE (mocks/bridge/catalog-bridge.ts); sau mỗi lần ghi thì upsert lại đúng thuốc đó.
 */

const idOnly = z.object({ id: z.string() })
/** POST /product trả chi tiết sản phẩm — đọc thêm `code` để báo mã hàng BE vừa tự sinh. */
const createdProduct = z.object({ id: z.string(), code: z.string().optional() })

/** Chi tiết 1 thuốc BE (gồm `units`) — dạng thô, adapter `toBridgedDrug` đọc. */
export async function fetchBeProduct(id: string): Promise<unknown> {
  return (await api.get(`/product/${id}`)).data
}

/** Toàn bộ thuốc BE kèm `units`: lặp trang (BE tối đa 100/trang) rồi lấy chi tiết, song song 6 request. */
export async function fetchAllBeProductsWithUnits(): Promise<unknown[]> {
  const ids: string[] = []
  for (let page = 1; ; page++) {
    const res = bePageSchema(idOnly).parse((await api.get('/product', { params: { page, limit: 100 } })).data)
    ids.push(...res.hits.map((h) => h.id))
    if (page >= res.totalPages) break
  }
  const out: unknown[] = new Array(ids.length)
  let next = 0
  const worker = async () => {
    while (next < ids.length) {
      const i = next++
      out[i] = await fetchBeProduct(ids[i])
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, ids.length) }, worker))
  return out
}

// Import lười: cầu nối nằm trong mocks/ — không kéo MSW vào bundle khi không dùng.
const bridge = () => import('@/mocks/bridge/catalog-bridge')

export function useAfterWrite() {
  const qc = useQueryClient()
  /** `sharedDrugIds`: có = vừa sửa thuốc dùng chung, nạp lại cả sản phẩm khác gắn thuốc cũ/mới (`upsertBridgedDrugSiblings`). */
  return async (id: string, removed = false, sharedDrugIds?: string[]) => {
    // BE đã ghi xong: đồng bộ store mock hỏng thì chỉ cảnh báo, KHÔNG làm mutation reject (form sẽ báo lỗi
    // rồi người dùng bấm lưu lại → trùng mã).
    try {
      const b = await bridge()
      if (removed) b.removeBridgedProduct(id)
      else await b.upsertBridgedProduct(id)
      if (!removed && sharedDrugIds) await b.upsertBridgedDrugSiblings(id, sharedDrugIds)
    } catch (error) {
      console.warn('[catalog-bridge] không đồng bộ được thuốc vào store mock', id, error)
    }
    await Promise.all(
      ['drugs', 'drug-detail', 'stock', 'drug-categories', 'price-books'].map((k) =>
        qc.invalidateQueries({ queryKey: [k] })
      )
    )
  }
}

export function useCreateProduct() {
  const afterWrite = useAfterWrite()
  return useMutation({
    mutationFn: async (input: BeProductPayload) => createdProduct.parse((await api.post('/product', input)).data),
    onSuccess: (p) => afterWrite(p.id),
    onError: handledByCaller,
  })
}

/**
 * PATCH: chỉ trường đã đổi; có `units` thì BE thay toàn bộ cấu hình đơn vị. `drugId` = thuốc đang gắn lúc mở form:
 * gửi khối `drug` / `resolution` thì nạp lại cả sản phẩm khác gắn thuốc cũ / thuốc đích.
 */
export function useUpdateProduct() {
  const afterWrite = useAfterWrite()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: BeProductPayload; drugId?: string }) =>
      idOnly.parse((await api.patch(`/product/${id}`, input)).data),
    onSuccess: (p, { input, drugId }) =>
      afterWrite(
        p.id,
        false,
        input.drug || input.resolution
          ? [drugId, input.resolution?.drugId].filter((d): d is string => !!d)
          : undefined
      ),
    onError: handledByCaller,
  })
}

/** Bấm sao ở danh sách (chế độ BE): cùng chữ ký với `useToggleFavourite` của mock để ô sao dùng chung. */
export function useSetProductFavourite() {
  const afterWrite = useAfterWrite()
  return useMutation({
    mutationFn: async ({ id, isFavourite }: { id: string; isFavourite: boolean }) =>
      idOnly.parse((await api.patch(`/product/${id}`, { isFavourite })).data),
    onSuccess: (p) => afterWrite(p.id),
  })
}

export function useSetProductStatus() {
  const afterWrite = useAfterWrite()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      idOnly.parse((await api.patch(`/product/${id}`, { status })).data),
    onSuccess: (p) => afterWrite(p.id),
    onError: handledByCaller,
  })
}

/** Xoá mềm — BE trả 1709 PRODUCT_HAS_STOCK khi còn tồn hoặc còn chứng từ dở. */
export function useDeleteProduct() {
  const afterWrite = useAfterWrite()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/product/${id}`)
      return id
    },
    onSuccess: (id) => afterWrite(id, true),
    onError: handledByCaller,
  })
}

/** Gọi trực tiếp (không qua hook) cho thao tác hàng loạt chạy tuần tự. */
/**
 * Tồn đầu hàng không theo lô (`POST /stock/opening`) ngay sau khi tạo hàng ở BE, rồi ghi luôn vào store mock
 * (POS/danh sách thấy tồn không cần F5). Lỗi ghi store chỉ cảnh báo — BE đã ghi xong.
 */
export async function createBeOpeningStock(input: {
  productId: string; branchId: string; qtyInBase: number; unitCost: number
}): Promise<void> {
  const unitCost = Math.round(input.unitCost)
  await api.post('/stock/opening', {
    branchId: input.branchId, productId: input.productId, quantity: input.qtyInBase, unitCost,
  })
  try {
    const mod = await import('@/mocks/bridge/stock-bridge-replay')
    mod.applyBeOpeningStockToStore(
      input.branchId, input.productId, input.qtyInBase, unitCost, useAuthStore.getState().auth.user?.id ?? 'be-unknown'
    )
  } catch (error) {
    console.warn('[stock-bridge] không ghi được tồn đầu vào store mock', error)
  }
}

export const beProductApi = {
  setStatus: (id: string, status: 'ACTIVE' | 'INACTIVE') => api.patch(`/product/${id}`, { status }),
  setCategory: (id: string, categoryId: string) => api.patch(`/product/${id}`, { categoryId }),
  remove: (id: string) => api.delete(`/product/${id}`),
}

/** Dòng "Hàng hoá đã xoá" (`GET /product?deleted=true`) — dòng không có đơn vị bán, mã vạch đã nhả. */
const beDeletedProductSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  type: z.enum(['DRUG', 'GOODS']).optional(),
  updatedAt: z.string().nullish(),
  category: z.object({ name: z.string() }).nullish(),
})
export type BeDeletedProduct = z.infer<typeof beDeletedProductSchema>

/** Hàng hoá đã xoá (BE 19/11): cần `product:delete` (thiếu → 403 code 1500). */
export function useDeletedProductsPage(query: { page: number; limit: number; search?: string }, enabled = true) {
  return useQuery({
    queryKey: ['drugs', 'deleted', query],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async () =>
      bePageSchema(beDeletedProductSchema).parse((await api.get('/product', { params: { ...query, deleted: true } })).data),
  })
}

/**
 * Khôi phục hàng đã xoá (`POST /product/:id/restore`, quyền `product:delete`): mã giữ nguyên, MÃ VẠCH TRỐNG (đã nhả
 * khi xoá) → nhắc nhập lại. Lỗi: 1600 chưa xoá, 1701 không xác định đơn vị bán, 1601 trùng thuốc + quy cách, 1602 thuốc
 * liên kết đã ngừng / bị xoá.
 */
export function useRestoreProduct() {
  const afterWrite = useAfterWrite()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/product/${id}/restore`)
      return id
    },
    onSuccess: (id) => afterWrite(id),
    onError: handledByCaller,
  })
}
