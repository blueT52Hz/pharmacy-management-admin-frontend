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
      z.array(supplierSchema).parse((await api.get('/suppliers', { params: { q } })).data),
  })
}

/** Danh sách trang NCC: Tổng mua, lọc, sắp xếp, phân trang ở server. */
export function useSupplierList(params: SupplierListParams) {
  return useQuery({
    queryKey: [...KEY, 'list', params],
    placeholderData: (prev) => prev,
    queryFn: async () => supplierListPageSchema.parse((await api.get('/suppliers/list', { params })).data),
  })
}

/** Toàn bộ NCC khớp lọc — cho Xuất file. */
export async function fetchAllSuppliers(params: SupplierListParams): Promise<SupplierListItem[]> {
  const { data } = await api.get('/suppliers/list', { params: { ...params, page: 1, pageSize: 100_000 } })
  return supplierListPageSchema.parse(data).items
}

/** Tab "Lịch sử nhập hàng". */
export function useSupplierReceipts(id: string, page: number) {
  return useQuery({
    queryKey: [...KEY, 'receipts', id, page],
    placeholderData: (prev) => prev,
    queryFn: async () =>
      supplierReceiptPageSchema.parse(
        (await api.get(`/suppliers/${id}/receipts`, { params: { page, pageSize: 10 } })).data
      ),
  })
}

/** Toàn bộ lịch sử nhập của NCC — cho Xuất file ở tab Lịch sử. */
export async function fetchSupplierReceiptsAll(id: string) {
  const { data } = await api.get(`/suppliers/${id}/receipts`, { params: { page: 1, pageSize: 100_000 } })
  return supplierReceiptPageSchema.parse(data).items
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: KEY })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateSupplier() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateSupplierInput) => supplierSchema.parse((await api.post('/suppliers', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateSupplier() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateSupplierInput }) =>
      supplierSchema.parse((await api.put(`/suppliers/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Ngừng / cho phép hoạt động. */
function useSetActive(action: 'activate' | 'deactivate') {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => supplierSchema.parse((await api.post(`/suppliers/${id}/${action}`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
export const useDeactivateSupplier = () => useSetActive('deactivate')
export const useActivateSupplier = () => useSetActive('activate')

/** Xoá hẳn — server trả 409 SUPPLIER_IN_USE nếu đã có phiếu nhập. */
export function useDeleteSupplier() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/suppliers/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
