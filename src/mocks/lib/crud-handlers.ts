import { http, HttpResponse, type RequestHandler } from 'msw'
import type { z } from 'zod'
import type { ApiError, PermissionModule } from '@/api/contract'
import { can } from '@/lib/authz'
import { requireAuth } from '@/mocks/handlers/auth'
import { recordAudit } from '@/mocks/domain/audit'
import { matchesText } from './paginate'

export const apiError = (
  status: number,
  code: string,
  message: string,
  details?: unknown
) => HttpResponse.json({ code, message, details } satisfies ApiError, { status })

interface CrudConfig<T extends { id: string }, TInput> {
  /** Module quyền: POST cần `<prefix>:create`, PUT `:update`, DELETE `:delete`. */
  permissionPrefix: Extract<PermissionModule, 'drug_category' | 'supplier' | 'customer'>
  /** Đường dẫn không có /api, ví dụ 'suppliers'. */
  path: string
  /** Lấy mảng từ store — truyền hàm để luôn đọc mảng hiện tại, không bị giữ tham chiếu cũ. */
  collection: () => T[]
  /** Ghi lại mảng vào store (cần cho xoá cứng). */
  setCollection?: (next: T[]) => void
  createSchema: z.ZodType<TInput>
  /** Tiền tố id mới, ví dụ 's' → 's-1001'. */
  idPrefix: string
  /** Trường để tìm kiếm tự do. */
  searchFields: (item: T) => string[]
  /** Kiểm tra trùng. Trả { code, message } nếu trùng, null nếu không. */
  checkDuplicate?: (
    input: TInput,
    items: T[],
    editingId?: string
  ) => { code: string; message: string } | null
  /** Chặn xoá. Trả thông báo nếu không được xoá. */
  blockDelete?: (item: T) => string | null
  /** Cách "xoá": soft (đổi isActive) hay hard (bỏ khỏi mảng). */
  deleteMode: 'soft' | 'hard'
  /** Giá trị mặc định khi tạo, ví dụ { isActive: true }. */
  createDefaults: Partial<T>
  /** Tên loại thực thể cho audit, ví dụ 'supplier'. */
  auditEntityType: string
  /** Nhãn người đọc hiểu, ví dụ (s) => `Nhà cung cấp ${s.name}`. */
  auditLabel: (item: T) => string
}

const FORBIDDEN_CATALOG = () =>
  apiError(403, 'FORBIDDEN', 'Bạn không có quyền sửa danh mục này')

let seq = 2000
const nextId = (prefix: string) => `${prefix}-${++seq}`

export function createCrudHandlers<T extends { id: string }, TInput>(
  cfg: CrudConfig<T, TInput>
): RequestHandler[] {
  const base = `/api/${cfg.path}`

  return [
    http.get(base, ({ request }) => {
      const auth = requireAuth(request)
      if (auth instanceof Response) return auth

      const url = new URL(request.url)
      const q = url.searchParams.get('q') ?? ''
      const items = cfg
        .collection()
        .filter((it) =>
          q ? cfg.searchFields(it).some((f) => matchesText(f, q)) : true
        )

      // Không phân trang ở đây: ba danh mục này nhỏ, bảng lọc ở client là đủ.
      return HttpResponse.json(items)
    }),

    http.post(base, async ({ request }) => {
      const auth = requireAuth(request)
      if (auth instanceof Response) return auth
      if (!can(auth.session, `${cfg.permissionPrefix}:create`)) return FORBIDDEN_CATALOG()

      const parsed = cfg.createSchema.safeParse(await request.json())
      if (!parsed.success) {
        return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
      }

      const dup = cfg.checkDuplicate?.(parsed.data, cfg.collection())
      if (dup) return apiError(409, dup.code, dup.message)

      const item = {
        ...cfg.createDefaults,
        ...parsed.data,
        id: nextId(cfg.idPrefix),
      } as unknown as T
      cfg.collection().push(item)
      recordAudit({
        actor: auth.user,
        action: 'create',
        entityType: cfg.auditEntityType,
        entityId: item.id,
        entityLabel: cfg.auditLabel(item),
        summary: 'Tạo mới',
      })
      return HttpResponse.json(item, { status: 201 })
    }),

    http.put(`${base}/:id`, async ({ request, params }) => {
      const auth = requireAuth(request)
      if (auth instanceof Response) return auth
      if (!can(auth.session, `${cfg.permissionPrefix}:update`)) return FORBIDDEN_CATALOG()

      const items = cfg.collection()
      const index = items.findIndex((it) => it.id === params.id)
      if (index === -1) return apiError(404, 'NOT_FOUND', 'Không tìm thấy dữ liệu')

      const parsed = cfg.createSchema.safeParse(await request.json())
      if (!parsed.success) {
        return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
      }

      const dup = cfg.checkDuplicate?.(parsed.data, items, String(params.id))
      if (dup) return apiError(409, dup.code, dup.message)

      // PUT thay thế toàn bộ trường nhập (không merge), để xoá được trường tuỳ chọn
      // như số điện thoại khách. Chỉ giữ lại id và isActive (nếu có) của bản ghi cũ.
      const prev = items[index]
      const next = { ...parsed.data, id: prev.id } as unknown as T
      if ('isActive' in prev) {
        ;(next as unknown as { isActive: unknown }).isActive = (
          prev as unknown as { isActive: unknown }
        ).isActive
      }
      items[index] = next
      recordAudit({
        actor: auth.user,
        action: 'update',
        entityType: cfg.auditEntityType,
        entityId: next.id,
        // Nhãn tên SAU khi sửa; tên cũ vẫn nằm ở các bản ghi audit trước đó.
        entityLabel: cfg.auditLabel(next),
        summary: 'Cập nhật thông tin',
      })
      return HttpResponse.json(next)
    }),

    http.delete(`${base}/:id`, ({ request, params }) => {
      const auth = requireAuth(request)
      if (auth instanceof Response) return auth
      if (!can(auth.session, `${cfg.permissionPrefix}:delete`)) return FORBIDDEN_CATALOG()

      const items = cfg.collection()
      const item = items.find((it) => it.id === params.id)
      if (!item) return apiError(404, 'NOT_FOUND', 'Không tìm thấy dữ liệu')

      const blocked = cfg.blockDelete?.(item)
      if (blocked) return apiError(409, 'DELETE_BLOCKED', blocked)

      const deleted = cfg.deleteMode !== 'soft'
      recordAudit({
        actor: auth.user,
        action: deleted ? 'delete' : 'deactivate',
        entityType: cfg.auditEntityType,
        entityId: item.id,
        entityLabel: cfg.auditLabel(item),
        summary: deleted ? 'Xoá khỏi danh mục' : 'Ngừng sử dụng',
      })

      if (!deleted) {
        ;(item as unknown as { isActive: boolean }).isActive = false
        return HttpResponse.json(item)
      }

      cfg.setCollection?.(items.filter((it) => it.id !== item.id))
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}
