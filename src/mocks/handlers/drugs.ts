import { http, HttpResponse } from 'msw'
import {
  createDrugSchema, updateDrugSchema,
  type ApiError, type Drug, type DrugUnitConversion,
} from '@/api/contract'
import { can } from '@/lib/authz'
import { validateConversions } from '@/lib/unit-conversion'
import { recordAudit } from '@/mocks/domain/audit'
import { hasAnyMovement } from '@/mocks/domain/stock'
import { matchesText, paginate } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

const err = (status: number, code: string, message: string, details?: unknown) =>
  HttpResponse.json({ code, message, details } satisfies ApiError, { status })

const convsOf = (drugId: string) =>
  store.drugUnitConversions.filter((c) => c.drugId === drugId)

const withUnits = (d: Drug) => ({ ...d, conversions: convsOf(d.id) })

let seq = 1000
const nextId = (prefix: string) => `${prefix}-${++seq}`

export const drugHandlers = [
  http.get('/api/drugs', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const url = new URL(request.url)
    const q = url.searchParams.get('q') ?? ''
    const rx = url.searchParams.get('isPrescriptionOnly')
    const page = Number(url.searchParams.get('page') ?? 1)
    const pageSize = Number(url.searchParams.get('pageSize') ?? 10)

    /** Mảng truyền dạng "a,b,c" — xem comment ở use-drugs.ts. */
    const csv = (key: string) => {
      const raw = url.searchParams.get(key)
      return raw ? raw.split(',').filter(Boolean) : []
    }
    const categoryIds = csv('categoryIds')
    const dosageForms = csv('dosageForms')
    const statuses = csv('statuses')

    const filtered = store.drugs.filter((d) => {
      if (categoryIds.length > 0 && !categoryIds.includes(d.categoryId)) return false
      if (dosageForms.length > 0 && !dosageForms.includes(d.dosageForm)) return false
      if (statuses.length > 0 && !statuses.includes(d.status)) return false
      if (rx === 'true' && !d.isPrescriptionOnly) return false
      if (rx === 'false' && d.isPrescriptionOnly) return false
      if (q) {
        // Tìm theo tên thương mại, hoạt chất, mã thuốc và số đăng ký —
        // dược sĩ tra bằng hoạt chất nhiều hơn tên thương mại.
        const hit =
          matchesText(d.name, q) ||
          matchesText(d.genericName, q) ||
          matchesText(d.code, q) ||
          matchesText(d.registrationNumber, q)
        if (!hit) return false
      }
      return true
    })

    const pageData = paginate(filtered, page, pageSize)
    return HttpResponse.json({
      ...pageData,
      items: pageData.items.map(withUnits),
    })
  }),

  http.get('/api/drugs/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const drug = store.drugs.find((d) => d.id === params.id)
    if (!drug) return err(404, 'NOT_FOUND', 'Không tìm thấy thuốc')
    return HttpResponse.json(withUnits(drug))
  }),

  http.get('/api/drugs/:id/units', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(convsOf(String(params.id)))
  }),

  http.post('/api/drugs', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'drug:create')) {
      return err(403, 'FORBIDDEN', 'Bạn không có quyền sửa danh mục thuốc')
    }

    const parsed = createDrugSchema.safeParse(await request.json())
    if (!parsed.success) {
      return err(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data

    if (store.drugs.some((d) => d.code === input.code)) {
      return err(409, 'DUPLICATE_CODE', `Mã thuốc ${input.code} đã tồn tại`)
    }
    if (store.drugs.some((d) => d.registrationNumber === input.registrationNumber)) {
      return err(409, 'DUPLICATE_REGISTRATION', 'Số đăng ký đã tồn tại')
    }

    const convErrors = validateConversions(input.baseUnitId, input.conversions)
    if (convErrors.length > 0) {
      return err(400, 'INVALID_CONVERSIONS', convErrors[0], convErrors)
    }

    const id = nextId('d')
    const { conversions, ...rest } = input
    const drug: Drug = { ...rest, id, status: 'active' }
    store.drugs.push(drug)
    conversions.forEach((c, i) => {
      store.drugUnitConversions.push({ ...c, id: `${id}-c${i + 1}`, drugId: id })
    })
    recordAudit({
      actor: auth.user,
      action: 'create',
      entityType: 'drug',
      entityId: id,
      entityLabel: `Thuốc ${drug.name}`,
      summary: 'Tạo mới',
    })

    return HttpResponse.json(withUnits(drug), { status: 201 })
  }),

  http.put('/api/drugs/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'drug:update')) {
      return err(403, 'FORBIDDEN', 'Bạn không có quyền sửa danh mục thuốc')
    }

    const index = store.drugs.findIndex((d) => d.id === params.id)
    if (index === -1) return err(404, 'NOT_FOUND', 'Không tìm thấy thuốc')

    const parsed = updateDrugSchema.safeParse(await request.json())
    if (!parsed.success) {
      return err(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    const input = parsed.data
    const id = String(params.id)

    // Đổi đơn vị gốc khi đã có biến động kho sẽ làm MỌI số lượng đã lưu sai
    // theo hệ số quy đổi — không crash, chỉ sai số. Chặn hẳn.
    const existing = store.drugs[index]
    if (input.baseUnitId !== existing.baseUnitId && hasAnyMovement(id)) {
      return err(
        409,
        'BASE_UNIT_LOCKED',
        'Không thể đổi đơn vị gốc: thuốc đã có phát sinh nhập/xuất kho. Mọi số lượng đã lưu đang tính theo đơn vị gốc hiện tại.'
      )
    }

    if (store.drugs.some((d) => d.code === input.code && d.id !== id)) {
      return err(409, 'DUPLICATE_CODE', `Mã thuốc ${input.code} đã tồn tại`)
    }
    if (
      store.drugs.some(
        (d) => d.registrationNumber === input.registrationNumber && d.id !== id
      )
    ) {
      return err(409, 'DUPLICATE_REGISTRATION', 'Số đăng ký đã tồn tại')
    }

    const convErrors = validateConversions(input.baseUnitId, input.conversions)
    if (convErrors.length > 0) {
      return err(400, 'INVALID_CONVERSIONS', convErrors[0], convErrors)
    }

    const { conversions, ...rest } = input
    const oldName = existing.name
    // Mã quốc gia CHỈ ghi qua màn hình ghép mã: form thuốc không gửi nó, PUT này
    // thay toàn bộ nên phải giữ lại mã cũ, nếu không sửa tên thuốc là mất ghép mã.
    store.drugs[index] = { ...rest, id, nationalDrugId: existing.nationalDrugId }
    recordAudit({
      actor: auth.user,
      action: 'update',
      entityType: 'drug',
      entityId: id,
      // Nhãn ghi tên LÚC XẢY RA (tên mới); lần đổi tên được nêu rõ trong summary.
      entityLabel: `Thuốc ${rest.name}`,
      summary:
        oldName !== rest.name
          ? `Cập nhật thông tin, đổi tên "${oldName}" → "${rest.name}"`
          : 'Cập nhật thông tin',
    })

    // Thay toàn bộ bộ quy đổi. Ở Plan 04+ khi lô đã tham chiếu đơn vị thì
    // phải kiểm tra trước khi xoá — ghi chú lại để không quên.
    const oldNationalUnitIds = new Map(
      store.drugUnitConversions
        .filter((c) => c.drugId === id)
        .map((c) => [c.unitId, c.nationalUnitId] as const)
    )
    store.drugUnitConversions = store.drugUnitConversions.filter(
      (c) => c.drugId !== id
    )
    const fresh: DrugUnitConversion[] = conversions.map((c, i) => ({
      ...c, id: `${id}-c${i + 1}`, drugId: id,
      nationalUnitId: oldNationalUnitIds.get(c.unitId),
    }))
    store.drugUnitConversions.push(...fresh)

    return HttpResponse.json(withUnits(store.drugs[index]))
  }),

  // Ngừng kinh doanh thay vì xoá cứng: thuốc đã có lô/đã bán không được xoá.
  http.post('/api/drugs/:id/deactivate', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'drug:delete')) {
      return err(403, 'FORBIDDEN', 'Bạn không có quyền sửa danh mục thuốc')
    }

    const drug = store.drugs.find((d) => d.id === params.id)
    if (!drug) return err(404, 'NOT_FOUND', 'Không tìm thấy thuốc')

    drug.status = 'inactive'
    recordAudit({
      actor: auth.user,
      action: 'deactivate',
      entityType: 'drug',
      entityId: drug.id,
      entityLabel: `Thuốc ${drug.name}`,
      summary: 'Ngừng kinh doanh',
    })
    return HttpResponse.json(withUnits(drug))
  }),
]
