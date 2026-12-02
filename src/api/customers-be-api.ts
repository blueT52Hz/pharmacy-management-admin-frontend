import type {
  CreateCustomerInput, Customer, CustomerListItem, CustomerListPage, CustomerOrderPage,
} from '@/api/contract'
import { z } from 'zod'
import {
  beCustomerLookupSchema, beCustomerOrderPageSchema, beCustomerPageSchema, beCustomerSchema,
  toBeBranchProfile, toBeCustomerCreate, toBeCustomerUpdate, toFeCustomer, toFeCustomerListItem,
  toFeCustomerOrders,
} from '@/api/adapters/be-customer-adapter'
import { api } from '@/api/client'
import { datePresetRange, DATE_PRESETS, type DatePreset } from '@/lib/date-presets'
import { useBranchStore } from '@/stores/branch-store'
import type { CustomerListParams } from './hooks/use-customers'

/**
 * Gọi BE `/customer` (pool khách dùng chung, hiển thị theo liên kết chi nhánh) cho hook KH khi domain `customer`
 * thật. Số liệu bán hàng, nhóm, ghi chú luôn là của CHI NHÁNH ĐANG XEM; toàn chuỗi thì nhóm/ghi chú null.
 */

/** Chi nhánh đang làm việc (tài khoản toàn chuỗi cần gửi để thấy nhóm/ghi chú; nhân viên chi nhánh trùng chi nhánh mình). */
const workingBranchId = () => useBranchStore.getState().selectedBranchId ?? undefined

/** `branchId` trên URL: không có = chi nhánh đang làm việc, 'all' = toàn chuỗi (không gửi branchId). */
const viewBranchOf = (picked?: string | number) =>
  picked === 'all' ? undefined : picked ? String(picked) : workingBranchId()

const SORTABLE = new Set(['code', 'name', 'totalSales', 'createdAt'])

/** Sort FE (`name`, `-createdAt`) -> BE (`name:asc`, `createdAt:desc`). Khoá lạ (vd cột đã bỏ) -> mới nhất trước. */
function toBeSort(sort?: string | number): string {
  const raw = typeof sort === 'string' ? sort : ''
  const desc = raw.startsWith('-')
  const key = desc ? raw.slice(1) : raw
  return SORTABLE.has(key) ? `${key}:${desc ? 'desc' : 'asc'}` : 'createdAt:desc'
}

/** Khoảng ngày tạo: `createdFrom/To` (Tuỳ chỉnh) hoặc mốc nhanh `created` đổi ra khoảng. */
function createdRange(params: CustomerListParams): { createdFrom?: string; createdTo?: string } {
  const from = params.createdFrom ? String(params.createdFrom) : undefined
  const to = params.createdTo ? String(params.createdTo) : undefined
  const preset = String(params.created ?? '')
  if (from || to || !DATE_PRESETS.includes(preset as DatePreset)) return { createdFrom: from, createdTo: to }
  const r = datePresetRange(preset as DatePreset)
  return { createdFrom: r.from, createdTo: r.to }
}

/**
 * Query danh sách BE. BE chỉ lọc: từ khoá, chi nhánh, nhóm, trạng thái (mặc định đang hoạt động), người tạo,
 * ngày tạo; các bộ lọc cũ của mock (loại, giới tính, sinh nhật, giao dịch cuối, tổng bán, khu vực) ẩn ở UI bản thật.
 */
function toBeQuery(params: CustomerListParams): Record<string, string | number | undefined> {
  const status = params.status ?? 'active'
  return {
    keyword: params.q ? String(params.q) : undefined,
    branchId: viewBranchOf(params.branchId),
    groupId: params.groupId ? String(params.groupId) : undefined,
    status: status === 'all' ? undefined : status === 'inactive' ? 'INACTIVE' : 'ACTIVE',
    createdBy: params.createdBy ? String(params.createdBy) : undefined,
    ...createdRange(params),
    sort: toBeSort(params.sort),
  }
}

export async function beListCustomers(params: CustomerListParams): Promise<CustomerListPage> {
  const query = { ...toBeQuery(params), page: params.page ?? 1, pageSize: params.pageSize ?? 15 }
  const res = beCustomerPageSchema.parse((await api.get('/customer', { params: query })).data)
  return { ...res, items: res.items.map(toFeCustomerListItem) }
}

/** Toàn bộ KH khớp lọc - cho Xuất file (lặp từng trang 100, tối đa 100 trang). */
export async function beFetchAllCustomers(params: CustomerListParams): Promise<CustomerListItem[]> {
  const out: CustomerListItem[] = []
  for (let page = 1; page <= 100; page++) {
    const res = await beListCustomers({ ...params, page, pageSize: 100 })
    out.push(...res.items)
    if (out.length >= res.total || res.items.length === 0) break
  }
  return out
}

/** Ô tìm KH ở POS: tên hoặc một phần SĐT, chỉ khách đã liên kết chi nhánh làm việc (tối đa 20). */
export async function beSearchCustomers(q: string): Promise<Customer[]> {
  const params = { q, branchId: workingBranchId() }
  return z.array(beCustomerSchema).parse((await api.get('/customer/search', { params })).data).map(toFeCustomer)
}

/** Tra trọn SĐT trong pool chung: thấy cả khách chưa liên kết chi nhánh (chỉ lộ id/mã/tên/SĐT/trạng thái). */
export async function beLookupCustomer(phone: string): Promise<{ customer: Customer | null; linkedToBranch: boolean }> {
  const params = { phone, branchId: workingBranchId() }
  const res = beCustomerLookupSchema.parse((await api.get('/customer/lookup', { params })).data)
  return { customer: res.customer ? toFeCustomer(res.customer) : null, linkedToBranch: res.linkedToBranch }
}

export async function beCustomerCreators(): Promise<{ id: string; name: string }[]> {
  const params = { branchId: workingBranchId() }
  return z.array(z.object({ id: z.string(), name: z.string() })).parse((await api.get('/customer/creators', { params })).data)
}

export async function beCustomerOrders(id: string, page: number, pageSize = 10, picked?: string): Promise<CustomerOrderPage> {
  const params = { page, pageSize, branchId: viewBranchOf(picked) }
  return toFeCustomerOrders(beCustomerOrderPageSchema.parse((await api.get(`/customer/${id}/orders`, { params })).data))
}

/** Toàn bộ lịch sử bán của KH - cho Xuất file ở tab Lịch sử (lặp từng trang 100). */
export async function beFetchAllCustomerOrders(id: string, viewBranch?: string): Promise<CustomerOrderPage['items']> {
  const out: CustomerOrderPage['items'] = []
  for (let page = 1; page <= 100; page++) {
    const res = await beCustomerOrders(id, page, 100, viewBranch)
    out.push(...res.items)
    if (out.length >= res.total || res.items.length === 0) break
  }
  return out
}

/** Kết quả ghi hồ sơ 2 bước: `profileFailed` = hồ sơ đã lưu nhưng bước nhóm/ghi chú lỗi (UI cảnh báo, vẫn coi là đã tạo). */
export type CustomerWriteResult = Customer & { profileFailed?: boolean }

/** Nhóm + ghi chú của chi nhánh (bước ghi thứ hai sau tạo/sửa hồ sơ). */
export async function saveBranchProfile(id: string, input: CreateCustomerInput, branchId?: string): Promise<Customer> {
  const body = toBeBranchProfile(input, branchId)
  return toFeCustomer(beCustomerSchema.parse((await api.put(`/customer/${id}/branch-profile`, body)).data))
}

/**
 * Tạo hồ sơ rồi (nếu có chọn nhóm / nhập ghi chú) lưu nhóm + ghi chú của chi nhánh. Trùng SĐT: BE trả 409
 * `CUSTOMER_PHONE_EXISTS` kèm `details { id, code, name }` - form hỏi "Thêm vào chi nhánh này?" rồi gọi `beLinkCustomer`.
 */
export async function beCreateCustomer(input: CreateCustomerInput): Promise<CustomerWriteResult> {
  const branchId = input.branchId || workingBranchId()
  const created = toFeCustomer(beCustomerSchema.parse((await api.post('/customer', toBeCustomerCreate({ ...input, branchId }))).data))
  return withProfile(created, input, branchId)
}

/** Bước 2 (nhóm + ghi chú) chỉ khi form có nhập; lỗi bước này không làm mất khách vừa tạo/liên kết. */
async function withProfile(customer: Customer, input: CreateCustomerInput, branchId?: string): Promise<CustomerWriteResult> {
  if (!input.groupId && !input.note.trim()) return customer
  try {
    return await saveBranchProfile(customer.id, input, branchId)
  } catch {
    return { ...customer, profileFailed: true }
  }
}

/**
 * Sửa hồ sơ (PUT) rồi ghi nhóm + ghi chú của chi nhánh ĐANG XEM (`viewBranch` = giá trị `branchId` trên URL).
 * Xem toàn chuỗi: nhóm/ghi chú không thuộc chi nhánh nào nên không gọi branch-profile.
 */
export async function beUpdateCustomer(id: string, input: CreateCustomerInput, viewBranch?: string): Promise<Customer> {
  const branchId = viewBranchOf(viewBranch)
  const res = await api.put(`/customer/${id}`, toBeCustomerUpdate(input, branchId))
  if (!branchId) return toFeCustomer(beCustomerSchema.parse(res.data))
  return saveBranchProfile(id, input, branchId)
}

/** Chỉ đổi nhóm (và giữ ghi chú) của chi nhánh đang xem - dùng cho đổi nhóm hàng loạt. Toàn chuỗi: không hỗ trợ. */
export async function beSaveBranchProfile(id: string, input: CreateCustomerInput, viewBranch?: string): Promise<Customer> {
  const branchId = viewBranchOf(viewBranch)
  if (!branchId) throw new Error('Chọn một chi nhánh cụ thể để đổi nhóm')
  return saveBranchProfile(id, input, branchId)
}

/**
 * Liên kết khách đã có trong pool với chi nhánh đang làm việc (sau khi người dùng xác nhận ở form tạo), rồi lưu
 * nhóm + ghi chú đã nhập (nếu có).
 */
export async function beLinkCustomer(id: string, input?: CreateCustomerInput): Promise<CustomerWriteResult> {
  const branchId = workingBranchId()
  const linked = toFeCustomer(beCustomerSchema.parse((await api.post(`/customer/${id}/link-branch`, { branchId })).data))
  return input ? withProfile(linked, input, branchId) : linked
}

/** Ngừng / cho phép hoạt động lại (cần `customer:manage`). */
export async function beSetCustomerStatus(id: string, active: boolean): Promise<Customer> {
  const res = await api.post(`/customer/${id}/${active ? 'activate' : 'deactivate'}`)
  return toFeCustomer(beCustomerSchema.parse(res.data))
}

/** Xoá cứng - BE trả 409 `CUSTOMER_IN_USE` khi khách đã có đơn (chỉ có thể ngừng hoạt động). */
export async function beDeleteCustomer(id: string): Promise<void> {
  await api.delete(`/customer/${id}`)
}
