import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  supplierListPageSchema,
  supplierReceiptPageSchema,
  supplierSchema,
  type CreateSupplierInput,
  type Supplier,
  type SupplierListItem,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import { beFetchAllSupplierReceipts, beListSupplierReceipts } from './goods-receipts-be-api'
import { beSupplierTotals } from './supplier-debt-be-api'
import {
  beCreateSupplier, beDeleteSupplier, beFetchAllSuppliers, beListSuppliers, beSetSupplierStatus,
  beSuppliersForPicker, beUpdateSupplier,
} from './suppliers-be-api'

const KEY = ['suppliers']

export interface SupplierListParams {
  q?: string
  /** Tìm nâng cao "Theo ghi chú". */
  note?: string
  groupId?: string
  /** Không có = 'active' (mặc định KiotViet). */
  status?: 'active' | 'inactive' | 'all'
  purchaseMin?: number
  purchaseMax?: number
  /** Lọc Nợ cần trả hiện tại (server bỏ qua nếu thiếu quyền xem nợ). */
  debtMin?: number
  debtMax?: number
  /** YYYY-MM-DD — khoảng tính Tổng mua; không có = toàn thời gian. */
  from?: string
  to?: string
  sort?: string
  page?: number
  pageSize?: number
}

/** Mảng thô cho ô chọn NCC (Nhập hàng, Hàng hoá). */
export function useSuppliers(q?: string) {
  return useQuery<Supplier[]>({
    queryKey: [...KEY, q ?? ''],
    queryFn: async () =>
      isRealDomain('supplier')
        ? beSuppliersForPicker(q)
        : z.array(supplierSchema).parse((await api.get('/suppliers', { params: { q } })).data),
  })
}

/**
 * Chế độ BE + phiếu nhập BE: điền Tổng mua / Nợ từ Map gom phiếu CONFIRMED (R11, Task 8). `from/to` của bộ lọc
 * → fromDate/toDate. NCC không có phiếu → 0. Gom lỗi (vd. 403 thiếu quyền phiếu nhập) → giữ 0 + cảnh báo console,
 * danh sách NCC vẫn hiện.
 */
async function withBeTotals(items: SupplierListItem[], params: SupplierListParams): Promise<SupplierListItem[]> {
  if (!isRealDomain('goods-receipt')) return items
  let totals: Awaited<ReturnType<typeof beSupplierTotals>>
  try {
    totals = await beSupplierTotals({ from: params.from, to: params.to })
  } catch (error) {
    console.warn('[supplier] không gom được Tổng mua/Nợ từ phiếu nhập BE', error)
    return items
  }
  return items.map((s) => ({ ...s, totalPurchase: totals.get(s.id)?.totalPurchase ?? 0, currentDebt: totals.get(s.id)?.currentDebt ?? 0 }))
}

/** Danh sách trang NCC: Tổng mua, lọc, sắp xếp, phân trang ở server. */
export function useSupplierList(params: SupplierListParams) {
  return useQuery({
    queryKey: [...KEY, 'list', params],
    placeholderData: (prev) => prev,
    queryFn: async () => {
      if (!isRealDomain('supplier')) return supplierListPageSchema.parse((await api.get('/suppliers/list', { params })).data)
      const page = await beListSuppliers(params)
      const items = await withBeTotals(page.items, params)
      // Dòng tổng = tổng của trang (R10), cộng lại theo số thật vừa điền.
      return {
        ...page,
        items,
        summary: {
          totalPurchase: items.reduce((s, i) => s + i.totalPurchase, 0),
          currentDebt: items.reduce((s, i) => s + i.currentDebt, 0),
        },
      }
    },
  })
}

/** Toàn bộ NCC khớp lọc — cho Xuất file. */
export async function fetchAllSuppliers(params: SupplierListParams): Promise<SupplierListItem[]> {
  if (isRealDomain('supplier')) return withBeTotals(await beFetchAllSuppliers(params), params)
  const { data } = await api.get('/suppliers/list', { params: { ...params, page: 1, pageSize: 100_000 } })
  return supplierListPageSchema.parse(data).items
}

/** Tab "Lịch sử nhập hàng". */
export function useSupplierReceipts(id: string, page: number) {
  return useQuery({
    queryKey: [...KEY, 'receipts', id, page],
    placeholderData: (prev) => prev,
    queryFn: async () =>
      isRealDomain('supplier')
        ? beListSupplierReceipts(id, page)
        : supplierReceiptPageSchema.parse(
            (await api.get(`/suppliers/${id}/receipts`, { params: { page, pageSize: 10 } })).data
          ),
  })
}

/** Toàn bộ lịch sử nhập của NCC — cho Xuất file ở tab Lịch sử. */
export async function fetchSupplierReceiptsAll(id: string) {
  if (isRealDomain('supplier')) return beFetchAllSupplierReceipts(id)
  const { data } = await api.get(`/suppliers/${id}/receipts`, { params: { page: 1, pageSize: 100_000 } })
  return supplierReceiptPageSchema.parse(data).items
}

function useInvalidate() {
  const qc = useQueryClient()
  return async () => {
    // Chế độ BE: nạp lại NCC vào store mock trước (màn trả hàng NCC…) rồi mới làm mới truy vấn. Lỗi cầu nối
    // chỉ cảnh báo — BE đã ghi xong, không được làm mutation reject (người dùng sẽ bấm lưu lại → trùng mã).
    if (isRealDomain('supplier')) {
      try {
        await (await import('@/mocks/bridge/supplier-bridge')).refreshBridgedSuppliers()
      } catch (error) {
        console.warn('[supplier-bridge] không đồng bộ được NCC vào store mock', error)
      }
    }
    await qc.invalidateQueries({ queryKey: KEY })
  }
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateSupplier() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateSupplierInput) =>
      isRealDomain('supplier')
        ? beCreateSupplier(input)
        : supplierSchema.parse((await api.post('/suppliers', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateSupplier() {
  const invalidate = useInvalidate()
  return useMutation({
    // Chế độ BE trả thêm `unchanged: true` khi không có gì đổi (không gọi API) → form báo "Không có thay đổi".
    mutationFn: async ({ id, input }: { id: string; input: CreateSupplierInput }): Promise<Supplier & { unchanged?: boolean }> =>
      isRealDomain('supplier')
        ? beUpdateSupplier(id, input)
        : supplierSchema.parse((await api.put(`/suppliers/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Ngừng / cho phép hoạt động. */
function useSetActive(action: 'activate' | 'deactivate') {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      isRealDomain('supplier')
        ? beSetSupplierStatus(id, action === 'activate')
        : supplierSchema.parse((await api.post(`/suppliers/${id}/${action}`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
export const useDeactivateSupplier = () => useSetActive('deactivate')
export const useActivateSupplier = () => useSetActive('activate')

/** Xoá — mock: 409 SUPPLIER_IN_USE; BE: xoá mềm, 1602 (INVALID_REFERENCE) nếu đã có chứng từ kho. */
export function useDeleteSupplier() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      if (isRealDomain('supplier')) await beDeleteSupplier(id)
      else await api.delete(`/suppliers/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
