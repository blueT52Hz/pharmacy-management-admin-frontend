import { http, HttpResponse } from 'msw'
import { z } from 'zod'
import { branchStatusSchema } from '@/api/contract'
import { descendantCategoryIds } from '@/lib/category-tree'
import { can } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'
import { beError } from '@/mocks/lib/be-error'
import { bePageResponse, readBePageQuery } from '@/mocks/lib/be-page'
import { matchesText } from '@/mocks/lib/paginate'
import type { StoredDrugCategory } from '@/mocks/seed/drug-categories'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/**
 * Mock theo `CategoryController` của BE (`/category`): phân trang, xoá mềm, chặn vòng cây và chặn xoá
 * khi còn nhóm con/hàng. Thêm `productCount` (BE không có) để màn hình còn số liệu khi chạy mock.
 */

const FORBIDDEN = () => beError(1500, 'Bạn không có quyền thực hiện thao tác này')
const INVALID = (issues: unknown) => apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', issues)
const NOT_FOUND = () => beError(1600, 'Nhóm hàng không tồn tại')
const DUPLICATE = () =>
  beError(1601, 'Giá trị đã tồn tại: code. Lưu ý bản ghi bị xoá mềm vẫn giữ giá trị duy nhất.')

// Body BE: code/parentId nhận null (xoá), các trường còn lại tuỳ chọn khi PATCH.
const bodySchema = z.object({
  code: z.string().trim().toUpperCase().max(50).nullable().optional(),
  name: z.string().trim().min(1).max(200).optional(),
  parentId: z.string().nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
  status: branchStatusSchema.optional(),
})

let seq = 100

const visible = () => store.drugCategories.filter((c) => !c.deletedAt)
const find = (id: string) => visible().find((c) => c.id === id)
const codeTaken = (code: string, exceptId?: string) =>
  store.drugCategories.some((c) => c.code === code && c.id !== exceptId)

/** Đếm cộng dồn nhóm con, chỉ hàng đang kinh doanh. */
function withCount(c: StoredDrugCategory) {
  const ids = descendantCategoryIds(visible(), [c.id])
  const productCount = store.drugs.filter((d) => d.status === 'active' && ids.has(d.categoryId)).length
  const { deletedAt: _deleted, ...rest } = c
  return { ...rest, productCount }
}

/** Cha phải tồn tại, không phải chính nó và không nằm trong cây con của nó (BE chặn vòng → 1602). */
function checkParent(parentId: string | null | undefined, selfId?: string) {
  if (!parentId) return null
  if (!find(parentId)) return beError(1602, 'Nhóm cha không tồn tại')
  // BE trả HTTP_BAD_REQUEST (1002) cho vòng cây, không phải 1602.
  if (selfId && (parentId === selfId || descendantCategoryIds(visible(), [selfId]).has(parentId))) {
    return beError(1002, 'Không thể chọn chính nhóm này hoặc nhóm con của nó làm nhóm cha')
  }
  return null
}

export const drugCategoryHandlers = [
  http.get('/api/category', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'category:read')) return FORBIDDEN()
    const { q, page, limit, search } = readBePageQuery(request.url)
    const rows = visible()
      .filter((c) => !q.get('status') || c.status === q.get('status'))
      .filter((c) => !q.has('parentId') || c.parentId === (q.get('parentId') || null))
      .filter((c) => !search || [c.code ?? '', c.name].some((v) => matchesText(v, search)))
      .map(withCount)
    return bePageResponse(rows, page, limit)
  }),

  http.get('/api/category/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'category:read')) return FORBIDDEN()
    const c = find(String(params.id))
    return c ? HttpResponse.json(withCount(c)) : NOT_FOUND()
  }),

  http.post('/api/category', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'category:create')) return FORBIDDEN()
    const parsed = bodySchema.required({ name: true }).safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    const input = parsed.data
    if (input.code && codeTaken(input.code)) return DUPLICATE()
    const invalid = checkParent(input.parentId)
    if (invalid) return invalid
    const cat: StoredDrugCategory = {
      id: `c-${++seq}`, name: input.name, code: input.code || null, parentId: input.parentId ?? null,
      sortOrder: input.sortOrder ?? 0, status: input.status ?? 'ACTIVE',
    }
    store.drugCategories.push(cat)
    return HttpResponse.json(withCount(cat), { status: 201 })
  }),

  http.patch('/api/category/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'category:update')) return FORBIDDEN()
    const body = await request.json()
    if (body && typeof body === 'object' && Object.keys(body).length === 0) {
      return beError(1002, 'Cần gửi ít nhất một trường để cập nhật')
    }
    const parsed = bodySchema.safeParse(body)
    if (!parsed.success) return INVALID(parsed.error.issues)
    const cat = find(String(params.id))
    if (!cat) return NOT_FOUND()
    const input = parsed.data
    if (input.code && codeTaken(input.code, cat.id)) return DUPLICATE()
    const invalid = checkParent(input.parentId, cat.id)
    if (invalid) return invalid
    Object.assign(cat, { ...input, code: input.code === undefined ? cat.code : input.code || null })
    return HttpResponse.json(withCount(cat))
  }),

  // Xoá mềm; chặn khi còn nhóm con hoặc còn hàng hoá thuộc nhóm (như `CategoryService.remove`).
  http.delete('/api/category/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'category:delete')) return FORBIDDEN()
    const cat = find(String(params.id))
    if (!cat) return NOT_FOUND()
    // Như BE: đếm cả nhóm con đã xoá mềm — nhóm từng có con thì không xoá được, chỉ ngừng.
    if (store.drugCategories.some((c) => c.parentId === cat.id)) {
      return beError(1602, 'Nhóm còn nhóm con, không thể xoá')
    }
    if (store.drugs.some((d) => d.categoryId === cat.id)) {
      return beError(1602, 'Nhóm còn hàng hoá, không thể xoá')
    }
    cat.deletedAt = new Date().toISOString()
    return HttpResponse.json({ success: true })
  }),
]
