import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  customerDebtLedgerPageSchema,
  customerListPageSchema,
  customerOrderPageSchema,
  customerSchema,
  type CreateCustomerInput,
  type Customer,
  type CustomerListItem,
} from '@/api/contract'
import { api } from '@/api/client'

/** Tiền tố chung cho mọi query KH (mảng thô, danh sách, lịch sử, sổ nợ, địa chỉ) — invalidate một lần. */
const KEY = ['customers']

/** Tham số `GET /customers/list` — đúng tên query string trên URL trang (customers-search.ts). */
export type CustomerListParams = Record<string, string | number | undefined>

/**
 * Mảng thô cho ô chọn KH (POS, hoá đơn). `branchId` chỉ ô chọn KH ở POS truyền khi bật
 * "Quản lý KH theo chi nhánh"; các nơi tra tên KH theo id gọi không lọc.
 */
export function useCustomers(q?: string, opts?: { branchId?: string }) {
  const branchId = opts?.branchId
  return useQuery<Customer[]>({
    queryKey: [...KEY, q ?? '', branchId ?? ''],
    queryFn: async () =>
      z.array(customerSchema).parse((await api.get('/customers', { params: { q, branchId } })).data),
  })
}

/** Danh sách trang KH: số liệu bán hàng, lọc, sắp xếp, phân trang ở server. */
export function useCustomerList(params: CustomerListParams) {
  return useQuery({
    queryKey: [...KEY, 'list', params],
    placeholderData: (prev) => prev,
    queryFn: async () => customerListPageSchema.parse((await api.get('/customers/list', { params })).data),
  })
}

/** Người đã tạo KH — ô lọc "Người tạo". */
export function useCustomerCreators() {
  return useQuery({
    queryKey: [...KEY, 'creators'],
    queryFn: async () =>
      z.array(z.object({ id: z.string(), name: z.string() })).parse((await api.get('/customers/creators')).data),
  })
}

/** Toàn bộ KH khớp lọc — cho Xuất file. */
export async function fetchCustomerListAll(params: CustomerListParams): Promise<CustomerListItem[]> {
  const { data } = await api.get('/customers/list', { params: { ...params, page: 1, pageSize: 100_000 } })
  return customerListPageSchema.parse(data).items
}

/** Tab "Lịch sử bán hàng". */
export function useCustomerOrders(id: string, page: number) {
  return useQuery({
    queryKey: [...KEY, 'orders', id, page],
    placeholderData: (prev) => prev,
    queryFn: async () =>
      customerOrderPageSchema.parse((await api.get(`/customers/${id}/orders`, { params: { page, pageSize: 10 } })).data),
  })
}

/** Toàn bộ lịch sử bán của KH — cho Xuất file ở tab Lịch sử. */
export async function fetchCustomerOrdersAll(id: string) {
  const { data } = await api.get(`/customers/${id}/orders`, { params: { page: 1, pageSize: 100_000 } })
  return customerOrderPageSchema.parse(data).items
}

/** Tab "Nợ cần thu từ khách" (khối 1 luôn rỗng). */
export function useCustomerDebtLedger(id: string, page: number) {
  return useQuery({
    queryKey: [...KEY, 'debt-ledger', id, page],
    placeholderData: (prev) => prev,
    queryFn: async () =>
      customerDebtLedgerPageSchema.parse(
        (await api.get(`/customers/${id}/debt-ledger`, { params: { page, pageSize: 10 } })).data
      ),
  })
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: KEY })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateCustomer() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateCustomerInput) => customerSchema.parse((await api.post('/customers', input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

export function useUpdateCustomer() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: CreateCustomerInput }) =>
      customerSchema.parse((await api.put(`/customers/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Ngừng / cho phép hoạt động. */
function useSetActive(action: 'activate' | 'deactivate') {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => customerSchema.parse((await api.post(`/customers/${id}/${action}`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
export const useDeactivateCustomer = () => useSetActive('deactivate')
export const useActivateCustomer = () => useSetActive('activate')

/** Xoá hẳn — server trả 409 CUSTOMER_IN_USE nếu đã có hoá đơn. */
export function useDeleteCustomer() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/customers/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
