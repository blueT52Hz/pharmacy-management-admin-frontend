import { http, HttpResponse, type RequestHandler } from 'msw'
import type { z } from 'zod'
import { can } from '@/lib/authz'
import { recordAudit } from '@/mocks/domain/audit'
import { apiError } from '@/mocks/lib/crud-handlers'
import { requireAuth } from './auth'

type NamedItem = { id: string; name: string }

interface NameCatalogConfig<T extends NamedItem> {
  /** Đường dẫn không có /api. */
  path: string
  idPrefix: string
  auditEntityType: string
  /** Nhãn loại, vd 'Đường dùng' — dùng trong message và audit. */
  label: string
  createSchema: z.ZodType<{ name: string }>
  collection: () => T[]
  setCollection: (next: T[]) => void
  /** Số hàng hóa đang dùng mục này — > 0 thì chặn xoá (IN_USE). */
  usageCount: (id: string) => number
}

let seq = 3000
const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase('vi') === b.trim().toLocaleLowerCase('vi')

/**
 * CRUD cho danh mục chỉ có tên (Đường dùng, Vị trí). Khác createCrudHandlers:
 * quyền ghi = product:create HOẶC product:update (tạo inline trong form hàng hóa),
 * trùng tên không phân biệt hoa thường, xoá cứng nhưng chặn khi đang dùng.
 */
export function createNameCatalogHandlers<T extends NamedItem>(cfg: NameCatalogConfig<T>): RequestHandler[] {
  const base = `/api/${cfg.path}`
  const forbidden = () => apiError(403, 'FORBIDDEN', `Bạn không có quyền sửa danh mục ${cfg.label.toLowerCase()}`)
  const duplicate = () => apiError(409, 'DUPLICATE_NAME', `${cfg.label} này đã tồn tại`)

  /** Đăng nhập + quyền ghi (product:create HOẶC product:update); trả Response nếu lỗi. */
  function authorizeWrite(request: Request) {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'product:create') && !can(auth.session, 'product:update')) return forbidden()
    return auth
  }

  return [
    http.get(base, ({ request }) => {
      const auth = requireAuth(request)
      if (auth instanceof Response) return auth
      return HttpResponse.json([...cfg.collection()].sort((a, b) => a.name.localeCompare(b.name, 'vi')))
    }),

    http.post(base, async ({ request }) => {
      const auth = authorizeWrite(request)
      if (auth instanceof Response) return auth
      const parsed = cfg.createSchema.safeParse(await request.json())
      if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
      const name = parsed.data.name.trim()
      if (cfg.collection().some((it) => sameName(it.name, name))) return duplicate()
      const item = { id: `${cfg.idPrefix}-${++seq}`, name } as T
      cfg.collection().push(item)
      recordAudit({
        actor: auth.user, action: 'create', entityType: cfg.auditEntityType,
        entityId: item.id, entityLabel: `${cfg.label} ${name}`, summary: 'Tạo mới',
      })
      return HttpResponse.json(item, { status: 201 })
    }),

    http.put(`${base}/:id`, async ({ request, params }) => {
      const auth = authorizeWrite(request)
      if (auth instanceof Response) return auth
      const item = cfg.collection().find((it) => it.id === params.id)
      if (!item) return apiError(404, 'NOT_FOUND', `Không tìm thấy ${cfg.label.toLowerCase()}`)
      const parsed = cfg.createSchema.safeParse(await request.json())
      if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
      const name = parsed.data.name.trim()
      if (cfg.collection().some((it) => it.id !== item.id && sameName(it.name, name))) return duplicate()
      item.name = name
      recordAudit({
        actor: auth.user, action: 'update', entityType: cfg.auditEntityType,
        entityId: item.id, entityLabel: `${cfg.label} ${name}`, summary: 'Cập nhật thông tin',
      })
      return HttpResponse.json(item)
    }),

    http.delete(`${base}/:id`, ({ request, params }) => {
      const auth = authorizeWrite(request)
      if (auth instanceof Response) return auth
      const item = cfg.collection().find((it) => it.id === params.id)
      if (!item) return apiError(404, 'NOT_FOUND', `Không tìm thấy ${cfg.label.toLowerCase()}`)
      const used = cfg.usageCount(item.id)
      if (used > 0) {
        return apiError(409, 'IN_USE', `Không thể xoá: còn ${used} hàng hóa đang dùng ${cfg.label.toLowerCase()} này`)
      }
      cfg.setCollection(cfg.collection().filter((it) => it.id !== item.id))
      recordAudit({
        actor: auth.user, action: 'delete', entityType: cfg.auditEntityType,
        entityId: item.id, entityLabel: `${cfg.label} ${item.name}`, summary: 'Xoá',
      })
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}
