import { http, HttpResponse } from 'msw'
import { createBranchSchema, updateBranchSchema, type User } from '@/api/contract'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { beError } from '@/mocks/lib/be-error'
import { matchesText } from '@/mocks/lib/paginate'
import type { StoredBranch } from '@/mocks/seed/branches'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/** Mock theo `BranchController` của BE: cùng đường dẫn, hình dữ liệu, mã lỗi và câu thông báo. */

const FORBIDDEN = (message: string) => beError(1004, message)
const INVALID = (issues: unknown) => apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', issues)
const NOT_FOUND = () => beError(1600, 'Chi nhánh không tồn tại')
const OUT_OF_SCOPE = () => beError(1506, 'Không được thao tác dữ liệu của chi nhánh khác')
const DUPLICATE = () =>
  beError(1601, 'Giá trị đã tồn tại: code. Lưu ý bản ghi bị xoá mềm vẫn giữ giá trị duy nhất.')

let seq = 100

type Auth = Exclude<ReturnType<typeof requireAuth>, Response>

/** Bản ghi chưa xoá mềm. */
const visibleBranches = () => store.branches.filter((b) => !b.deletedAt)

/** Phạm vi BRANCH chỉ đụng tới chi nhánh của mình (như `resolveBranchScope` của BE). */
const inScope = (auth: Auth, branchId: string) =>
  auth.session.branchScope === 'ALL' || auth.stored.branchId === branchId

/** Không có → 1600; có nhưng ngoài phạm vi → 1506 (giống `findInScope` của BE). */
function findInScope(auth: Auth, id: string): StoredBranch | Response {
  const branch = visibleBranches().find((b) => b.id === id)
  if (!branch) return NOT_FOUND()
  return inScope(auth, branch.id) ? branch : OUT_OF_SCOPE()
}

/** Mã unique ở DB, kể cả bản đã xoá mềm. */
const codeTaken = (code: string, exceptId?: string) =>
  store.branches.some((b) => b.code === code && b.id !== exceptId)

const audit = (actor: User, target: StoredBranch, action: 'create' | 'update' | 'delete', summary: string) =>
  recordAudit({
    actor, action, entityType: 'branch', entityId: target.id,
    entityLabel: `Chi nhánh ${target.name}`, summary,
  })

export const branchHandlers = [
  // GET /branch: phân trang kiểu BE `{ hits, total, page, totalPages, limit }`.
  http.get('/api/branch', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'branch:read')) return FORBIDDEN('Bạn không có quyền xem chi nhánh')

    const q = new URL(request.url).searchParams
    const page = Math.max(1, Number(q.get('page') ?? 1))
    const limit = Math.min(100, Math.max(1, Number(q.get('limit') ?? 20)))
    const search = q.get('search')?.trim()

    const rows = visibleBranches()
      .filter((b) => inScope(auth, b.id))
      .filter((b) => !q.get('status') || b.status === q.get('status'))
      .filter((b) => !search || [b.code, b.name, b.phone].some((v) => matchesText(v, search)))
      // Mới tạo lên trước, cùng thời điểm thì theo mã.
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.code.localeCompare(b.code))

    return HttpResponse.json({
      hits: rows.slice((page - 1) * limit, page * limit).map((b) => ({
        ...b,
        dqgConnected: store.dqgConnections.some((c) => c.branchId === b.id),
      })),
      total: rows.length,
      page,
      totalPages: Math.ceil(rows.length / limit),
      limit,
    })
  }),

  http.get('/api/branch/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'branch:read')) return FORBIDDEN('Bạn không có quyền xem chi nhánh')
    const found = findInScope(auth, String(params.id))
    return found instanceof Response ? found : HttpResponse.json(found)
  }),

  http.post('/api/branch', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'branch:create')) return FORBIDDEN('Bạn không có quyền tạo chi nhánh')
    if (auth.session.branchScope !== 'ALL') return OUT_OF_SCOPE()

    const parsed = createBranchSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    const input = parsed.data
    if (codeTaken(input.code)) return DUPLICATE()

    const branch: StoredBranch = {
      id: `b-${++seq}`, createdAt: new Date().toISOString(),
      ...input,
      email: input.email ?? null,
      openingHours: input.openingHours ?? null,
      status: input.status ?? 'ACTIVE',
    }
    store.branches.push(branch)
    audit(auth.user, branch, 'create', 'Tạo chi nhánh')
    return HttpResponse.json(branch, { status: 201 })
  }),

  http.patch('/api/branch/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'branch:update')) return FORBIDDEN('Bạn không có quyền sửa chi nhánh')

    const body = await request.json()
    if (body && typeof body === 'object' && Object.keys(body).length === 0) {
      return beError(1002, 'Cần gửi ít nhất một trường để cập nhật')
    }
    const found = findInScope(auth, String(params.id))
    if (found instanceof Response) return found
    const parsed = updateBranchSchema.safeParse(body)
    if (!parsed.success) return INVALID(parsed.error.issues)
    const input = parsed.data
    if (input.code && codeTaken(input.code, found.id)) return DUPLICATE()

    Object.assign(found, input)
    audit(auth.user, found, 'update', input.status
      ? (input.status === 'ACTIVE' ? 'Kích hoạt chi nhánh' : 'Ngừng hoạt động chi nhánh')
      : 'Cập nhật thông tin')
    return HttpResponse.json(found)
  }),

  // Xoá mềm. Không mô phỏng điều kiện "còn hàng/chứng từ kho" của BE — chỉ kiểm được trên BE thật.
  http.delete('/api/branch/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'branch:delete')) return FORBIDDEN('Bạn không có quyền xoá chi nhánh')
    const found = findInScope(auth, String(params.id))
    if (found instanceof Response) return found

    // Như BE (`countReferencingUsers`): đếm cả user đã xoá mềm — xoá mềm không giải phóng quan hệ.
    if (store.users.some((u) => u.branchId === found.id)) {
      return beError(1602, 'Không thể xoá chi nhánh đang được người dùng tham chiếu')
    }
    found.deletedAt = new Date().toISOString()
    audit(auth.user, found, 'delete', 'Xoá chi nhánh')
    return HttpResponse.json({ success: true })
  }),
]
