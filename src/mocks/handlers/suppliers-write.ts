import { http, HttpResponse } from 'msw'
import { createSupplierSchema, type CreateSupplierInput, type PermissionCode, type Supplier } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

let seq = 3000
const label = (s: Supplier) => `Nhà cung cấp ${s.name}`
const FORBIDDEN = () => apiError(403, 'FORBIDDEN', 'Bạn không có quyền với nhà cung cấp')
const NOT_FOUND = () => apiError(404, 'NOT_FOUND', 'Không tìm thấy nhà cung cấp')

/** Mã kế tiếp: max số của mã dạng NCC<số> (không phân biệt hoa thường) + 1, tối thiểu 4 chữ số như KiotViet (NCC0001). */
export function nextSupplierCode(): string {
  const max = store.suppliers.reduce((m, s) => {
    const hit = /^NCC(\d+)$/i.exec(s.code)
    return hit ? Math.max(m, Number(hit[1])) : m
  }, 0)
  return `NCC${String(max + 1).padStart(4, '0')}`
}

/** Trùng mã (không phân biệt hoa thường), trùng MST (khi có), nhóm không tồn tại. */
function checkInput(input: CreateSupplierInput, editingId?: string) {
  const others = store.suppliers.filter((s) => s.id !== editingId)
  if (others.some((s) => s.code.toLowerCase() === input.code.toLowerCase()))
    return apiError(409, 'DUPLICATE_CODE', `Mã ${input.code} đã tồn tại`)
  if (input.taxCode && others.some((s) => s.taxCode === input.taxCode))
    return apiError(409, 'DUPLICATE_TAX_CODE', 'Mã số thuế đã tồn tại')
  if (input.groupId && !store.supplierGroups.some((g) => g.id === input.groupId))
    return apiError(400, 'GROUP_NOT_FOUND', 'Nhóm nhà cung cấp không còn tồn tại, hãy chọn lại')
  return null
}

/** Xác thực + quyền + tìm NCC theo :id — dùng chung cho các route ghi theo id. */
function load(request: Request, id: unknown, perm: PermissionCode) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  if (!can(auth.session, perm)) return FORBIDDEN()
  const supplier = store.suppliers.find((s) => s.id === id)
  return supplier ? { auth, supplier } : NOT_FOUND()
}

/** Ngừng / cho phép hoạt động: cùng quyền supplier:delete. */
function setActive(request: Request, id: unknown, active: boolean) {
  const r = load(request, id, 'supplier:delete')
  if (r instanceof Response) return r
  // Đã đúng trạng thái → không đổi gì, không ghi thêm nhật ký.
  if (r.supplier.isActive === active) return HttpResponse.json(r.supplier)
  r.supplier.isActive = active
  recordAudit({
    actor: r.auth.user,
    action: active ? 'activate' : 'deactivate',
    entityType: 'supplier',
    entityId: r.supplier.id,
    entityLabel: label(r.supplier),
    summary: active ? 'Cho phép hoạt động' : 'Ngừng hoạt động',
  })
  return HttpResponse.json(r.supplier)
}

export const supplierWriteHandlers = [
  http.post('/api/suppliers', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'supplier:create')) return FORBIDDEN()
    const parsed = createSupplierSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const input = { ...parsed.data, code: parsed.data.code || nextSupplierCode() }
    const bad = checkInput(input)
    if (bad) return bad
    const supplier: Supplier = {
      ...input,
      id: `s-${++seq}`,
      isActive: true,
      createdAt: new Date().toISOString(),
      createdBy: auth.user.id,
    }
    store.suppliers.push(supplier)
    recordAudit({ actor: auth.user, action: 'create', entityType: 'supplier', entityId: supplier.id, entityLabel: label(supplier), summary: 'Tạo mới' })
    return HttpResponse.json(supplier, { status: 201 })
  }),

  http.put('/api/suppliers/:id', async ({ request, params }) => {
    const r = load(request, params.id, 'supplier:update')
    if (r instanceof Response) return r
    const parsed = createSupplierSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    // Ô Mã để trống khi sửa = giữ mã cũ (không sinh mã mới).
    const input = { ...parsed.data, code: parsed.data.code || r.supplier.code }
    const bad = checkInput(input, r.supplier.id)
    if (bad) return bad
    const prev = r.supplier
    const next: Supplier = { ...input, id: prev.id, isActive: prev.isActive, createdAt: prev.createdAt, createdBy: prev.createdBy }
    store.suppliers = store.suppliers.map((s) => (s.id === prev.id ? next : s))
    recordAudit({ actor: r.auth.user, action: 'update', entityType: 'supplier', entityId: next.id, entityLabel: label(next), summary: 'Cập nhật thông tin' })
    return HttpResponse.json(next)
  }),

  http.post('/api/suppliers/:id/deactivate', ({ request, params }) => setActive(request, params.id, false)),
  http.post('/api/suppliers/:id/activate', ({ request, params }) => setActive(request, params.id, true)),

  // Xoá hẳn — chỉ khi chưa phiếu nhập nào (kể cả nháp/đã huỷ) trỏ tới.
  http.delete('/api/suppliers/:id', ({ request, params }) => {
    const r = load(request, params.id, 'supplier:delete')
    if (r instanceof Response) return r
    const id = r.supplier.id
    if (
      store.goodsReceipts.some((g) => g.supplierId === id) ||
      store.supplierPayments.some((p) => p.supplierId === id) ||
      store.supplierDebtAdjustments.some((d) => d.supplierId === id)
    )
      return apiError(409, 'SUPPLIER_IN_USE', 'Nhà cung cấp đã có phiếu nhập hoặc chứng từ công nợ, chỉ có thể ngừng hoạt động')
    store.suppliers = store.suppliers.filter((s) => s.id !== r.supplier.id)
    recordAudit({ actor: r.auth.user, action: 'delete', entityType: 'supplier', entityId: r.supplier.id, entityLabel: label(r.supplier), summary: 'Xoá khỏi danh mục' })
    return new HttpResponse(null, { status: 204 })
  }),
]
