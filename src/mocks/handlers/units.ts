import { http, HttpResponse } from 'msw'
import { createUnitSchema, updateUnitSchema } from '@/api/contract'
import { can } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'
import { beError } from '@/mocks/lib/be-error'
import { bePageResponse, readBePageQuery } from '@/mocks/lib/be-page'
import { matchesText } from '@/mocks/lib/paginate'
import type { StoredUnit } from '@/mocks/seed/units'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/** Mock theo `UnitController` của BE: cùng đường dẫn, hình dữ liệu, mã lỗi. */

const FORBIDDEN = () => beError(1500, 'Bạn không có quyền thực hiện thao tác này')
const INVALID = (issues: unknown) => apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', issues)
const NOT_FOUND = () => beError(1600, 'Đơn vị tính không tồn tại')
const DUPLICATE = () =>
  beError(1601, 'Giá trị đã tồn tại: code. Lưu ý bản ghi bị xoá mềm vẫn giữ giá trị duy nhất.')

let seq = 100

const visibleUnits = () => store.units.filter((u) => !u.deletedAt)
const findUnit = (id: string) => visibleUnits().find((u) => u.id === id)
/** Mã unique ở DB, kể cả bản đã xoá mềm. */
const codeTaken = (code: string, exceptId?: string) =>
  store.units.some((u) => u.code === code && u.id !== exceptId)

/** Đơn vị đang là đơn vị gốc của hàng, hoặc nằm trong quy đổi của hàng nào đó. */
const unitInUse = (id: string) =>
  store.drugs.some((d) => d.baseUnitId === id) || store.drugUnitConversions.some((c) => c.unitId === id)

export const unitHandlers = [
  http.get('/api/unit', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'unit:read')) return FORBIDDEN()
    const { page, limit, search } = readBePageQuery(request.url)
    const rows = visibleUnits().filter(
      (u) => !search || [u.code, u.name].some((v) => matchesText(v, search))
    )
    return bePageResponse(rows, page, limit)
  }),

  http.get('/api/unit/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'unit:read')) return FORBIDDEN()
    const unit = findUnit(String(params.id))
    return unit ? HttpResponse.json(unit) : NOT_FOUND()
  }),

  http.post('/api/unit', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'unit:create')) return FORBIDDEN()
    const parsed = createUnitSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    if (codeTaken(parsed.data.code)) return DUPLICATE()
    const unit: StoredUnit = {
      id: `u-${++seq}`, ...parsed.data, note: parsed.data.note || null, createdAt: new Date().toISOString(),
    }
    store.units.push(unit)
    return HttpResponse.json(unit, { status: 201 })
  }),

  http.patch('/api/unit/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'unit:update')) return FORBIDDEN()
    const parsed = updateUnitSchema.safeParse(await request.json())
    if (!parsed.success) return INVALID(parsed.error.issues)
    const unit = findUnit(String(params.id))
    if (!unit) return NOT_FOUND()
    if (parsed.data.code && codeTaken(parsed.data.code, unit.id)) return DUPLICATE()
    Object.assign(unit, parsed.data)
    return HttpResponse.json(unit)
  }),

  // Xoá mềm; chặn khi hàng hoá còn dùng đơn vị này (như `UnitService.remove`).
  http.delete('/api/unit/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'unit:delete')) return FORBIDDEN()
    const unit = findUnit(String(params.id))
    if (!unit) return NOT_FOUND()
    if (unitInUse(unit.id)) return beError(1602, 'Đơn vị đang được dùng cho hàng hoá, không thể xoá')
    unit.deletedAt = new Date().toISOString()
    return HttpResponse.json({ success: true })
  }),
]
