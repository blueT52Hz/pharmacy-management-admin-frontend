import { http, HttpResponse } from 'msw'
import { createManufacturerSchema, updateManufacturerSchema } from '@/api/contract'
import { can } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'
import { beError } from '@/mocks/lib/be-error'
import { bePageResponse, readBePageQuery } from '@/mocks/lib/be-page'
import { matchesText } from '@/mocks/lib/paginate'
import type { StoredManufacturer } from '@/mocks/seed/manufacturers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/** Mock theo `ManufacturerController` của BE: cùng đường dẫn, hình dữ liệu, mã lỗi. */

const FORBIDDEN = () => beError(1500, 'Bạn không có quyền thực hiện thao tác này')
const INVALID = (issues: unknown) => apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', issues)
const NOT_FOUND = () => beError(1600, 'Nhà sản xuất không tồn tại')
const DUPLICATE = () =>
  beError(1601, 'Giá trị đã tồn tại: code. Lưu ý bản ghi bị xoá mềm vẫn giữ giá trị duy nhất.')

let seq = 100

const visibleManufacturers = () => store.manufacturers.filter((m) => !m.deletedAt)
const findManufacturer = (id: string) => visibleManufacturers().find((m) => m.id === id)
/** Mã unique ở DB, kể cả bản đã xoá mềm. */
const codeTaken = (code: string, exceptId?: string) =>
  store.manufacturers.some((m) => m.code === code && m.id !== exceptId)

export const manufacturerHandlers = [
  http.get('/api/manufacturer', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'manufacturer:read')) return FORBIDDEN()
    const { q, page, limit, search } = readBePageQuery(request.url)
    const status = q.get('status')
    const rows = visibleManufacturers()
      .filter((m) => !status || m.status === status)
      .filter(
        (m) =>
          !search || [m.code ?? '', m.name, m.country ?? ''].some((v) => matchesText(v, search))
      )
      // Mới tạo lên trước, cùng thời điểm thì theo tên.
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name))
    return bePageResponse(rows, page, limit)
  }),

  http.get('/api/manufacturer/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'manufacturer:read')) return FORBIDDEN()
    const found = findManufacturer(String(params.id))
    return found ? HttpResponse.json(found) : NOT_FOUND()
  }),

  http.post('/api/manufacturer', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'manufacturer:create')) return FORBIDDEN()
    const parsed = createManufacturerSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    const input = parsed.data
    if (input.code && codeTaken(input.code)) return DUPLICATE()
    const manufacturer: StoredManufacturer = {
      id: `m-${++seq}`,
      code: input.code ?? null,
      name: input.name,
      country: input.country || null,
      address: input.address || null,
      note: input.note || null,
      status: input.status ?? 'ACTIVE',
      createdAt: new Date().toISOString(),
    }
    store.manufacturers.push(manufacturer)
    return HttpResponse.json(manufacturer, { status: 201 })
  }),

  http.patch('/api/manufacturer/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'manufacturer:update')) return FORBIDDEN()
    const body = await request.json()
    if (body && typeof body === 'object' && Object.keys(body).length === 0) {
      return beError(1002, 'Cần gửi ít nhất một trường để cập nhật')
    }
    const parsed = updateManufacturerSchema.safeParse(body)
    if (!parsed.success) return INVALID(parsed.error.issues)
    const found = findManufacturer(String(params.id))
    if (!found) return NOT_FOUND()
    const input = parsed.data
    if (input.code && codeTaken(input.code, found.id)) return DUPLICATE()

    // Giữ khoá `undefined` ra ngoài để không ghi đè trường không gửi.
    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined) Object.assign(found, { [key]: value })
    }
    return HttpResponse.json(found)
  }),

  // Xoá mềm; chặn khi còn hàng hoá mang tên nhà sản xuất này (Drug.manufacturer là chuỗi tên).
  http.delete('/api/manufacturer/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'manufacturer:delete')) return FORBIDDEN()
    const found = findManufacturer(String(params.id))
    if (!found) return NOT_FOUND()
    if (store.drugs.some((d) => d.manufacturer === found.name)) {
      return beError(1602, 'Nhà sản xuất đang được dùng cho hàng hoá, không thể xoá')
    }
    found.deletedAt = new Date().toISOString()
    return HttpResponse.json({ success: true })
  }),
]
