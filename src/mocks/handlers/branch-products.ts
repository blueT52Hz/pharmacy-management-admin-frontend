import { http, HttpResponse } from 'msw'
import { upsertBranchProductSchema, type Session } from '@/api/contract'
import { can, canAccessAllBranches } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'
import { beError } from '@/mocks/lib/be-error'
import { bePageResponse, readBePageQuery } from '@/mocks/lib/be-page'
import { store, type StoredBranchProduct } from '@/mocks/store'
import { requireAuth } from './auth'

/** Mock theo `BranchProductController` của BE: cùng đường dẫn, hình dữ liệu, mã lỗi. */

const FORBIDDEN = () => beError(1500, 'Bạn không có quyền thực hiện thao tác này')
const INVALID = (issues: unknown) => apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', issues)

let seq = 100

/** Hình trả về như `ROW_SELECT` của BE: kèm chi nhánh và sản phẩm rút gọn (ngưỡng chung của sản phẩm). */
function toRow(bp: StoredBranchProduct) {
  const branch = store.branches.find((b) => b.id === bp.branchId)
  const drug = store.drugs.find((d) => d.id === bp.productId)
  return {
    id: bp.id, branchId: bp.branchId, productId: bp.productId, minStockLevel: bp.minStockLevel,
    branch: { id: bp.branchId, code: branch?.code ?? '', name: branch?.name ?? '' },
    product: {
      id: bp.productId, code: drug?.code ?? '', name: drug?.name ?? '', minStockLevel: drug?.minStock ?? 0,
    },
  }
}

/** Chi nhánh người gọi được thấy: ALL = mọi chi nhánh, còn lại chỉ chi nhánh được gán. */
const inScope = (s: Session, branchId: string) =>
  canAccessAllBranches(s) || s.user.branchIds.includes(branchId)

/**
 * Chi nhánh ghi: phạm vi BRANCH bỏ trống = chi nhánh mình, ngoài phạm vi → 1506; phạm vi ALL bắt buộc chọn.
 * Trả `Response` lỗi hoặc `branchId`.
 */
function resolveWriteBranch(s: Session, requested: string | null | undefined): string | Response {
  if (!canAccessAllBranches(s)) {
    const id = requested ?? s.user.branchIds[0]
    if (!id || !inScope(s, id)) return beError(1506, 'Bạn không có quyền truy cập chi nhánh này')
    return id
  }
  return requested || apiError(400, 'VALIDATION_ERROR', 'Cần chọn chi nhánh (branchId)')
}

const alive = () => store.branchProducts.filter((bp) => !bp.deletedAt)

export const branchProductHandlers = [
  http.get('/api/branch-product', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'branch-product:read')) return FORBIDDEN()
    const { q, page, limit } = readBePageQuery(request.url)
    const branchId = q.get('branchId')
    const productId = q.get('productId')
    if (branchId && !inScope(auth.session, branchId)) return beError(1506, 'Bạn không có quyền truy cập chi nhánh này')
    const rows = alive()
      .filter((bp) => inScope(auth.session, bp.branchId))
      .filter((bp) => (!branchId || bp.branchId === branchId) && (!productId || bp.productId === productId))
      .map(toRow)
      .sort((a, b) => a.product.name.localeCompare(b.product.name, 'vi'))
    return bePageResponse(rows, page, limit)
  }),

  // Upsert theo (chi nhánh, sản phẩm); bản đã bỏ được hồi sinh.
  http.put('/api/branch-product', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'branch-product:update')) return FORBIDDEN()
    const body = (await request.json()) as Record<string, unknown>
    const branchId = resolveWriteBranch(auth.session, typeof body.branchId === 'string' ? body.branchId : null)
    if (branchId instanceof Response) return branchId
    const parsed = upsertBranchProductSchema.safeParse({ ...body, branchId })
    if (!parsed.success) return INVALID(parsed.error.issues)

    const branchOk = store.branches.some((b) => b.id === branchId && !b.deletedAt)
    const drugOk = store.drugs.some((d) => d.id === parsed.data.productId && d.status === 'active')
    if (!branchOk || !drugOk) return beError(1602, 'Chi nhánh hoặc sản phẩm không tồn tại')

    let bp = store.branchProducts.find((x) => x.branchId === branchId && x.productId === parsed.data.productId)
    if (bp) {
      bp.minStockLevel = parsed.data.minStockLevel
      delete bp.deletedAt
    } else {
      bp = { id: `bp-${++seq}`, branchId, productId: parsed.data.productId, minStockLevel: parsed.data.minStockLevel }
      store.branchProducts.push(bp)
    }
    return HttpResponse.json(toRow(bp))
  }),

  // Xoá mềm; chưa đặt ngưỡng riêng → 1600.
  http.delete('/api/branch-product/:productId', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'branch-product:update')) return FORBIDDEN()
    const branchId = resolveWriteBranch(auth.session, new URL(request.url).searchParams.get('branchId'))
    if (branchId instanceof Response) return branchId
    const bp = alive().find((x) => x.branchId === branchId && x.productId === String(params.productId))
    if (!bp) return beError(1600, 'Chưa đặt ngưỡng riêng')
    bp.deletedAt = new Date().toISOString()
    return HttpResponse.json({ success: true })
  }),
]
