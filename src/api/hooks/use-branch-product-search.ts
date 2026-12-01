import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { api } from '@/api/client'
import { toImageSrc } from '@/api/adapters/be-product-images'
import { useAuthStore } from '@/stores/auth-store'

/**
 * Phạm vi tìm hàng ở ô F3 màn soạn phiếu kho (BE `GET /stock/branch-products/search`):
 * - `chain`: cả danh mục đang kinh doanh (Nhập hàng).
 * - `branch-known`: hàng đã có lô ở chi nhánh kể cả tồn 0 (Kiểm kho).
 * - `branch-in-stock`: hàng còn tồn lô > 0 ở chi nhánh (Xuất huỷ, Xuất dùng nội bộ, Trả hàng NCC).
 */
export type BranchProductSearchScope = 'chain' | 'branch-known' | 'branch-in-stock'

export const branchProductHitSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  barcode: z.string().nullish().transform((v) => v ?? ''),
  registrationNumber: z.string().nullish().transform((v) => v ?? ''),
  image: z.string().nullish().transform((v) => (v ? toImageSrc(v) : null)),
  type: z.string(),
  status: z.string(),
  unit: z.object({ id: z.string(), code: z.string(), name: z.string() }),
  qtyOnHand: z.number(),
  hasLot: z.boolean(),
  /** null = chưa có phiếu nhập xác nhận hoặc người gọi thiếu quyền xem giá vốn. */
  lastPurchaseCost: z.number().nullable(),
  avgCost: z.number().nullable(),
})
export type BranchProductHit = z.infer<typeof branchProductHitSchema>

export const branchProductSearchSchema = z.object({
  hits: z.array(branchProductHitSchema),
  limit: z.number(),
  hasMore: z.boolean(),
  branchId: z.string().nullish(),
  scope: z.string(),
})
export type BranchProductSearchResult = z.infer<typeof branchProductSearchSchema>

export interface BranchProductSearchParams {
  branchId?: string | null
  scope: BranchProductSearchScope
  q: string
  limit?: number
  enabled?: boolean
}

/** Gọi API tìm hàng theo chi nhánh. Ngoài hook để màn khác (Excel) dùng lại. */
export async function fetchBranchProductSearch(p: Omit<BranchProductSearchParams, 'enabled'>): Promise<BranchProductSearchResult> {
  const res = await api.get('/stock/branch-products/search', {
    params: { scope: p.scope, q: p.q || undefined, branchId: p.branchId || undefined, limit: p.limit ?? 20 },
  })
  return branchProductSearchSchema.parse(res.data)
}

/** Tìm hàng (mã, tên, barcode, số đăng ký) ở chi nhánh theo phạm vi phiếu; lọc hoàn toàn ở BE. */
export function useBranchProductSearch({ branchId, scope, q, limit = 20, enabled = true }: BranchProductSearchParams) {
  const hasSession = useAuthStore((s) => s.auth.session !== null)
  return useQuery({
    queryKey: ['stock', 'branch-product-search', { branchId: branchId ?? null, scope, q, limit }],
    enabled: hasSession && enabled,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
    queryFn: () => fetchBranchProductSearch({ branchId, scope, q, limit }),
  })
}

/** Trạng thái của một mã hàng khi tra hàng loạt (BE `POST /stock/branch-products/resolve`). */
export const resolveStatusSchema = z.enum(['found', 'not_found', 'inactive', 'not_in_branch', 'out_of_stock'])
export type ResolveStatus = z.infer<typeof resolveStatusSchema>

export const resolvedProductSchema = z.object({
  /** Mã đã chuẩn hoá (trim, bỏ trùng) — đúng thứ tự mã gửi lên. */
  code: z.string(),
  status: resolveStatusSchema,
  /** Khớp theo mã hàng hay barcode; null khi không có hàng. */
  matchedBy: z.enum(['code', 'barcode']).nullish().transform((v) => v ?? null),
  drug: branchProductHitSchema.nullish().transform((v) => v ?? undefined),
})
export type ResolvedProduct = z.infer<typeof resolvedProductSchema>

export const resolveProductCodesSchema = z.object({
  branchId: z.string().nullish(),
  scope: z.string(),
  total: z.number(),
  items: z.array(resolvedProductSchema),
})
export type ResolveProductCodesResult = z.infer<typeof resolveProductCodesSchema>

export interface ResolveProductCodesParams {
  branchId?: string | null
  scope: BranchProductSearchScope
  codes: string[]
}

/** Tra hàng loạt mã hàng (khớp mã trước, không thấy thì barcode) theo phạm vi phiếu — dùng cho nhập Excel. */
export async function resolveProductCodes(p: ResolveProductCodesParams): Promise<ResolveProductCodesResult> {
  const res = await api.post('/stock/branch-products/resolve', {
    scope: p.scope,
    codes: p.codes,
    ...(p.branchId ? { branchId: p.branchId } : {}),
  })
  return resolveProductCodesSchema.parse(res.data)
}

/** Dạng hook của `resolveProductCodes` (mutation: chỉ gọi khi người dùng chọn file). */
export function useResolveProductCodes() {
  return useMutation({ mutationFn: resolveProductCodes })
}
