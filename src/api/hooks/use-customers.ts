import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  customerListPageSchema,
  customerOrderPageSchema,
  customerSchema,
  type CreateCustomerInput,
  type Customer,
  type CustomerListItem,
} from '@/api/contract'
import { api } from '@/api/client'
import { isRealDomain } from '@/api/real-domains'
import {
  beCreateCustomer, beCustomerCreators, beCustomerOrders, beDeleteCustomer, beFetchAllCustomerOrders,
  beFetchAllCustomers, beLinkCustomer, beListCustomers, beSaveBranchProfile, beSearchCustomers, beSetCustomerStatus,
  beUpdateCustomer, type CustomerWriteResult,
} from '@/api/customers-be-api'
import { rememberPickedCustomer, usePickedCustomers } from './customer-picked-cache'

/** Tiền tố chung cho mọi query KH (mảng thô, danh sách, lịch sử, địa chỉ) - invalidate một lần. */
const KEY = ['customers']

/** Tham số danh sách KH - đúng tên query string trên URL trang (customers-search.ts). */
export type CustomerListParams = Record<string, string | number | undefined>

/**
 * Mảng thô cho ô chọn KH và tra tên/SĐT theo id. Chế độ BE: có `q` -> `GET /customer/search` (khách của chi nhánh
 * làm việc); không có `q` -> khách phiên này đã chọn/tạo (xem customer-picked-cache.ts). Mock: `GET /customers`.
 */
export function useCustomers(q?: string) {
  const real = isRealDomain('customer')
  const term = q?.trim() ?? ''
  const picked = usePickedCustomers()
  const query = useQuery<Customer[]>({
    queryKey: [...KEY, term],
    enabled: !real || term !== '',
    queryFn: async () =>
      real
        ? beSearchCustomers(term)
        : z.array(customerSchema).parse((await api.get('/customers', { params: { q } })).data),
  })
  return real && term === '' ? { ...query, data: picked.data } : query
}

/** Danh sách trang KH: số liệu bán hàng, lọc, sắp xếp, phân trang ở server. */
export function useCustomerList(params: CustomerListParams) {
  return useQuery({
    queryKey: [...KEY, 'list', params],
    placeholderData: (prev) => prev,
    queryFn: async () =>
      isRealDomain('customer')
        ? beListCustomers(params)
        : customerListPageSchema.parse((await api.get('/customers/list', { params })).data),
  })
}

/** Người đã tạo KH - ô lọc "Người tạo". */
export function useCustomerCreators() {
  return useQuery({
    queryKey: [...KEY, 'creators'],
    queryFn: async () =>
      isRealDomain('customer')
        ? beCustomerCreators()
        : z.array(z.object({ id: z.string(), name: z.string() })).parse((await api.get('/customers/creators')).data),
  })
}

/** Toàn bộ KH khớp lọc - cho Xuất file. */
export async function fetchCustomerListAll(params: CustomerListParams): Promise<CustomerListItem[]> {
  if (isRealDomain('customer')) return beFetchAllCustomers(params)
  const { data } = await api.get('/customers/list', { params: { ...params, page: 1, pageSize: 100_000 } })
  return customerListPageSchema.parse(data).items
}

/** Tab "Lịch sử bán hàng". */
export function useCustomerOrders(id: string, page: number, viewBranch?: string) {
  return useQuery({
    queryKey: [...KEY, 'orders', id, page, viewBranch ?? ''],
    placeholderData: (prev) => prev,
    queryFn: async () =>
      isRealDomain('customer')
        ? beCustomerOrders(id, page, 10, viewBranch)
        : customerOrderPageSchema.parse((await api.get(`/customers/${id}/orders`, { params: { page, pageSize: 10 } })).data),
  })
}

/** Toàn bộ lịch sử bán của KH - cho Xuất file ở tab Lịch sử. */
export async function fetchCustomerOrdersAll(id: string, viewBranch?: string) {
  if (isRealDomain('customer')) return beFetchAllCustomerOrders(id, viewBranch)
  const { data } = await api.get(`/customers/${id}/orders`, { params: { page: 1, pageSize: 100_000 } })
  return customerOrderPageSchema.parse(data).items
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: KEY })
}

/** main.tsx có mutations.onError toàn cục bật toast; caller tự xử lý nên tắt. */
const handledByCaller = () => {}

export function useCreateCustomer() {
  const qc = useQueryClient()
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (input: CreateCustomerInput): Promise<CustomerWriteResult> =>
      isRealDomain('customer')
        ? beCreateCustomer(input)
        : customerSchema.parse((await api.post('/customers', input)).data),
    onSuccess: (saved) => {
      // Khách vừa tạo dùng được ngay ở POS (tra theo id) dù chưa qua ô tìm.
      if (isRealDomain('customer')) rememberPickedCustomer(qc, saved)
      return invalidate()
    },
    onError: handledByCaller,
  })
}

export function useUpdateCustomer() {
  const invalidate = useInvalidate()
  return useMutation({
    // `viewBranch` = branchId trên URL danh sách (chi nhánh ĐANG XEM; 'all' = toàn chuỗi).
    mutationFn: async ({ id, input, viewBranch }: { id: string; input: CreateCustomerInput; viewBranch?: string }) =>
      isRealDomain('customer')
        ? beUpdateCustomer(id, input, viewBranch)
        : customerSchema.parse((await api.put(`/customers/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Đổi nhóm hàng loạt từng KH: bản BE chỉ gọi branch-profile của chi nhánh đang xem (không PUT cả hồ sơ). */
export function useChangeCustomerGroup() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async ({ id, input, viewBranch }: { id: string; input: CreateCustomerInput; viewBranch?: string }) =>
      isRealDomain('customer')
        ? beSaveBranchProfile(id, input, viewBranch)
        : customerSchema.parse((await api.put(`/customers/${id}`, input)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}

/** Thêm khách đã có trong pool vào chi nhánh đang làm việc (sau 409 CUSTOMER_PHONE_EXISTS). */
export function useLinkCustomerBranch() {
  const qc = useQueryClient()
  const invalidate = useInvalidate()
  return useMutation({
    // `input` = giá trị form để lưu nhóm/ghi chú sau khi liên kết (bản BE).
    mutationFn: async ({ id, input }: { id: string; input?: CreateCustomerInput }): Promise<CustomerWriteResult> =>
      isRealDomain('customer')
        ? beLinkCustomer(id, input)
        : customerSchema.parse((await api.post(`/customers/${id}/link-branch`)).data),
    onSuccess: (saved) => {
      if (isRealDomain('customer')) rememberPickedCustomer(qc, saved)
      return invalidate()
    },
    onError: handledByCaller,
  })
}

/** Ngừng / cho phép hoạt động. */
function useSetActive(action: 'activate' | 'deactivate') {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) =>
      isRealDomain('customer')
        ? beSetCustomerStatus(id, action === 'activate')
        : customerSchema.parse((await api.post(`/customers/${id}/${action}`)).data),
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
export const useDeactivateCustomer = () => useSetActive('deactivate')
export const useActivateCustomer = () => useSetActive('activate')

/** Xoá hẳn - server trả 409 CUSTOMER_IN_USE nếu đã có hoá đơn. */
export function useDeleteCustomer() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: async (id: string) => {
      if (isRealDomain('customer')) await beDeleteCustomer(id)
      else await api.delete(`/customers/${id}`)
    },
    onSuccess: invalidate,
    onError: handledByCaller,
  })
}
