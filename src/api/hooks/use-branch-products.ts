import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  bePageSchema, branchProductSchema, type BranchProduct, type UpsertBranchProductInput,
} from '@/api/contract'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth-store'
import { handledByCaller } from './use-rbac-invalidate'

const pageSchema = bePageSchema(branchProductSchema)

/**
 * Ngưỡng riêng của một thuốc ở các chi nhánh người gọi thấy (BE tự lọc theo phạm vi).
 * Tối đa 100 dòng — đủ cho một chuỗi nhà thuốc. Chi nhánh không có dòng = dùng ngưỡng chung.
 */
export function useBranchProducts(productId: string, enabled = true) {
  const hasSession = useAuthStore((s) => s.auth.session !== null)
  return useQuery<BranchProduct[]>({
    queryKey: ['branch-products', productId],
    enabled: hasSession && enabled,
    queryFn: async () =>
      pageSchema.parse((await api.get('/branch-product', { params: { productId, limit: 100 } })).data).hits,
  })
}

function useInvalidateBranchProducts(productId: string) {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['branch-products', productId] })
}

/** Đặt/sửa ngưỡng riêng (PUT là upsert; bản đã bỏ trước đó được hồi sinh). */
export function useUpsertBranchProduct(productId: string) {
  const invalidate = useInvalidateBranchProducts(productId)
  return useMutation({
    mutationFn: async (input: UpsertBranchProductInput) =>
      branchProductSchema.parse((await api.put('/branch-product', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Bỏ ngưỡng riêng — chi nhánh quay về ngưỡng chung. Chưa đặt mà bỏ → BE 1600 "Chưa đặt ngưỡng riêng". */
export function useDeleteBranchProduct(productId: string) {
  const invalidate = useInvalidateBranchProducts(productId)
  return useMutation({
    mutationFn: async (branchId: string) => {
      await api.delete(`/branch-product/${productId}`, { params: { branchId } })
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
