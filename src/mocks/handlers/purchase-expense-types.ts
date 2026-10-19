import { http, HttpResponse } from 'msw'
import { purchaseExpenseTypeInputSchema, type PurchaseExpenseType } from '@/api/contract'
import { can } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

// Cùng quyền với trang Thiết lập → Hàng hóa (store-settings).
const FORBIDDEN = () => apiError(403, 'FORBIDDEN', 'Bạn không có quyền thay đổi thiết lập mua hàng')
let seq = 0
const CODE_PREFIX = 'CHK'

/** Mã CHK000001… tăng dần, không dùng lại mã đã xoá. */
const nextCode = () => {
  const max = store.purchaseExpenseTypes.reduce((m, t) => Math.max(m, Number(t.code.replace(CODE_PREFIX, '')) || 0), 0)
  return `${CODE_PREFIX}${String(max + 1).padStart(6, '0')}`
}
const inUse = (id: string) => store.goodsReceipts.some((r) => (r.expenses ?? []).some((e) => e.expenseTypeId === id))

export const purchaseExpenseTypeHandlers = [
  // Ai đăng nhập cũng đọc được: màn nhập hàng cần danh mục.
  http.get('/api/purchase-expense-types', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(store.purchaseExpenseTypes)
  }),

  http.post('/api/purchase-expense-types', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'product:update')) return FORBIDDEN()
    const parsed = purchaseExpenseTypeInputSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const row: PurchaseExpenseType = {
      ...parsed.data,
      name: parsed.data.name.trim(),
      branchIds: parsed.data.scope === 'all' ? [] : parsed.data.branchIds,
      id: `pet-${++seq}`,
      code: nextCode(),
      isActive: true,
      createdAt: new Date().toISOString(),
    }
    store.purchaseExpenseTypes.push(row)
    return HttpResponse.json(row, { status: 201 })
  }),

  http.put('/api/purchase-expense-types/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'product:update')) return FORBIDDEN()
    const row = store.purchaseExpenseTypes.find((t) => t.id === params.id)
    if (!row) return apiError(404, 'NOT_FOUND', 'Không tìm thấy loại chi phí')
    const parsed = purchaseExpenseTypeInputSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    // Phiếu cũ giữ bản chụp → sửa danh mục an toàn.
    Object.assign(row, parsed.data, {
      name: parsed.data.name.trim(),
      branchIds: parsed.data.scope === 'all' ? [] : parsed.data.branchIds,
    })
    return HttpResponse.json(row)
  }),

  http.post('/api/purchase-expense-types/:id/toggle-active', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'product:update')) return FORBIDDEN()
    const row = store.purchaseExpenseTypes.find((t) => t.id === params.id)
    if (!row) return apiError(404, 'NOT_FOUND', 'Không tìm thấy loại chi phí')
    row.isActive = !row.isActive
    return HttpResponse.json(row)
  }),

  http.delete('/api/purchase-expense-types/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'product:update')) return FORBIDDEN()
    const id = String(params.id)
    if (!store.purchaseExpenseTypes.some((t) => t.id === id)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy loại chi phí')
    if (inUse(id)) return apiError(409, 'EXPENSE_TYPE_IN_USE', 'Loại chi phí đã dùng trên phiếu nhập, chỉ có thể ngừng hoạt động')
    store.purchaseExpenseTypes = store.purchaseExpenseTypes.filter((t) => t.id !== id)
    return new HttpResponse(null, { status: 204 })
  }),
]
