import { http, HttpResponse } from 'msw'
import {
  createCustomerSchema, missingRequiredCustomerFields,
  type CreateCustomerInput, type Customer, type PermissionCode,
} from '@/api/contract'
import { can } from '@/lib/authz'
import { todayIso } from '@/lib/format-display'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let seq = 3000
const label = (c: Customer) => `Khách hàng ${c.name}`
const FORBIDDEN = () => apiError(403, 'FORBIDDEN', 'Bạn không có quyền với khách hàng')
const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy khách hàng')

/** Mã kế tiếp: max số của mã dạng KH<số> (không phân biệt hoa thường) + 1, 6 chữ số như KiotViet (KH000001). */
export function nextCustomerCode(): string {
  const max = store.customers.reduce((m, c) => {
    const hit = /^KH(\d+)$/i.exec(c.code)
    return hit ? Math.max(m, Number(hit[1])) : m
  }, 0)
  return `KH${String(max + 1).padStart(6, '0')}`
}

/**
 * Thiếu trường bắt buộc, trùng mã / SĐT / MST, nhóm không tồn tại, ngày sinh tương lai. `prev` = KH đang sửa.
 * Khách là hồ sơ dùng chung (không còn chi nhánh): trùng SĐT trả 409 CUSTOMER_PHONE_EXISTS kèm khách đang giữ SĐT.
 */
function checkInput(input: CreateCustomerInput, prev?: Customer) {
  const missing = missingRequiredCustomerFields(input, store.settings.customerRequiredFields)
  if (missing.length > 0) return apiError(400, 'VALIDATION_ERROR', 'Thiếu thông tin bắt buộc', missing)
  const others = store.customers.filter((c) => c.id !== prev?.id)
  if (others.some((c) => c.code.toLowerCase() === input.code.toLowerCase()))
    return apiError(409, 'DUPLICATE_CODE', `Mã ${input.code} đã tồn tại`)
  // SĐT là khoá duy nhất toàn chuỗi; chỉ kiểm khi SĐT đổi để không chặn việc sửa trường khác của khách cũ.
  const holder = !prev || prev.phone !== input.phone ? others.find((c) => c.phone === input.phone) : undefined
  if (holder)
    return apiError(409, 'CUSTOMER_PHONE_EXISTS', 'Số điện thoại đã có khách khác dùng', {
      id: holder.id, code: holder.code, name: holder.name, isActive: holder.isActive, isDeleted: false,
    })
  if (input.taxCode && others.some((c) => c.taxCode === input.taxCode))
    return apiError(409, 'DUPLICATE_TAX_CODE', 'Mã số thuế đã tồn tại')
  if (input.groupId && !store.customerGroups.some((g) => g.id === input.groupId))
    return apiError(400, 'GROUP_NOT_FOUND', 'Nhóm khách hàng không còn tồn tại, hãy chọn lại')
  if (input.birthday && input.birthday > todayIso())
    return apiError(400, 'VALIDATION_ERROR', 'Ngày sinh không hợp lệ', [
      { path: ['birthday'], message: 'Ngày sinh không hợp lệ' },
    ])
  return null
}

/** Xác thực + quyền + tìm KH theo :id — dùng chung cho các route ghi theo id. */
function load(request: Request, id: unknown, perm: PermissionCode) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  if (!can(auth.session, perm)) return FORBIDDEN()
  const customer = store.customers.find((c) => c.id === id)
  return customer ? { auth, customer } : NOT_FOUND()
}

/** Ngừng / cho phép hoạt động: quyền customer:manage (khớp BE và UI). */
function setActive(request: Request, id: unknown, active: boolean) {
  const r = load(request, id, 'customer:manage')
  if (r instanceof Response) return r
  // Đã đúng trạng thái → không đổi gì, không ghi thêm nhật ký.
  if (r.customer.isActive === active) return HttpResponse.json(r.customer)
  r.customer.isActive = active
  recordAudit({
    actor: r.auth.user,
    action: active ? 'activate' : 'deactivate',
    entityType: 'customer',
    entityId: r.customer.id,
    entityLabel: label(r.customer),
    summary: active ? 'Cho phép hoạt động' : 'Ngừng hoạt động',
  })
  return HttpResponse.json(r.customer)
}

export const customerWriteHandlers = [
  http.post('/api/customers', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'customer:create')) return FORBIDDEN()
    const parsed = createCustomerSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = { ...parsed.data, code: parsed.data.code || nextCustomerCode() }
    const bad = checkInput(input)
    if (bad) return bad
    const { branchId: _branchId, ...fields } = input
    const customer: Customer = {
      ...fields,
      id: `k-${++seq}`,
      isActive: true,
      createdAt: new Date().toISOString(),
      createdBy: auth.user.id,
    }
    store.customers.push(customer)
    recordAudit({ actor: auth.user, action: 'create', entityType: 'customer', entityId: customer.id, entityLabel: label(customer), summary: 'Tạo mới' })
    return HttpResponse.json(customer, { status: 201 })
  }),

  http.put('/api/customers/:id', async ({ request, params }) => {
    const r = load(request, params.id, 'customer:update')
    if (r instanceof Response) return r
    const parsed = createCustomerSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    // Ô Mã để trống khi sửa = giữ mã cũ (không sinh mã mới).
    const input = { ...parsed.data, code: parsed.data.code || r.customer.code }
    const bad = checkInput(input, r.customer)
    if (bad) return bad
    const prev = r.customer
    const { branchId: _branchId, ...fields } = input
    const next: Customer = { ...fields, id: prev.id, isActive: prev.isActive, createdAt: prev.createdAt, createdBy: prev.createdBy }
    store.customers = store.customers.map((c) => (c.id === prev.id ? next : c))
    recordAudit({ actor: r.auth.user, action: 'update', entityType: 'customer', entityId: next.id, entityLabel: label(next), summary: 'Cập nhật thông tin' })
    return HttpResponse.json(next)
  }),

  // Thêm khách có sẵn vào chi nhánh: mock không tách khách theo chi nhánh nên chỉ trả lại khách.
  http.post('/api/customers/:id/link-branch', ({ request, params }) => {
    const r = load(request, params.id, 'customer:create')
    if (r instanceof Response) return r
    return HttpResponse.json(r.customer)
  }),

  http.post('/api/customers/:id/deactivate', ({ request, params }) => setActive(request, params.id, false)),
  http.post('/api/customers/:id/activate', ({ request, params }) => setActive(request, params.id, true)),

  // Xoá hẳn — chỉ khi chưa hoá đơn nào (kể cả nháp/huỷ) trỏ tới; xoá kèm địa chỉ nhận hàng.
  http.delete('/api/customers/:id', ({ request, params }) => {
    const r = load(request, params.id, 'customer:delete')
    if (r instanceof Response) return r
    const id = r.customer.id
    if (store.salesOrders.some((o) => o.customerId === id))
      return apiError(409, 'CUSTOMER_IN_USE', 'Khách hàng đã có hoá đơn, chỉ có thể ngừng hoạt động')
    store.customers = store.customers.filter((c) => c.id !== id)
    store.customerAddresses = store.customerAddresses.filter((a) => a.customerId !== id)
    recordAudit({ actor: r.auth.user, action: 'delete', entityType: 'customer', entityId: id, entityLabel: label(r.customer), summary: 'Xoá khỏi danh mục' })
    return new HttpResponse(null, { status: 204 })
  }),
]
