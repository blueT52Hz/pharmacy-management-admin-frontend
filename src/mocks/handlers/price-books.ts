import { http, HttpResponse } from 'msw'
import {
  priceBookInputSchema, priceCompareBaseSchema, priceCompareOpSchema, priceStockFilterSchema,
  setBookItemSchema, setGeneralPriceSchema, type Session,
} from '@/api/contract'
import { can } from '@/lib/authz'
import {
  applyFormula, basePriceFor, bookItemsOf, priceBookUnavailableReason, setBookItemPrice, withItemCount,
} from '@/mocks/domain/price-book'
import { buildPriceRows, type PriceRowFilter } from '@/mocks/domain/price-book-rows'
import { toBeUnits } from '@/api/adapters/be-product-payload'
import { isRealDomain } from '@/api/real-domains'
import { apiError } from '@/mocks/lib/crud-handlers'
import { beError } from '@/mocks/lib/be-error'
import { paginate } from '@/mocks/lib/paginate'
import { isUserActive } from '@/mocks/lib/user-view'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

/**
 * Ghi giá chung vào BE: `PATCH /product/:id` với ĐỦ `units` (BE thay toàn bộ cấu hình đơn vị), dòng được sửa
 * mang giá mới. Request đi qua MSW nhưng không có handler (`product` thật) nên tới BE. Trả Response lỗi, hoặc
 * null khi thành công.
 */
async function writeGeneralPriceToBe(request: Request, drugId: string, unitId: string, price: number) {
  const drug = store.drugs.find((d) => d.id === drugId)
  if (!drug) return apiError(400, 'INVALID_UNIT', 'Đơn vị không thuộc hàng này')
  const rows = store.drugUnitConversions
    .filter((c) => c.drugId === drugId)
    .map((c) => (c.unitId === unitId ? { ...c, sellPrice: price } : c))
  const res = await fetch(`/api/product/${drugId}`, {
    method: 'PATCH',
    headers: {
      Authorization: request.headers.get('Authorization') ?? '',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ units: toBeUnits(rows, drug.baseUnitId) }),
  })
  if (res.ok) return null
  const body = (await res.json().catch(() => null)) as { errorCode?: number; message?: string } | null
  return beError(body?.errorCode ?? 1002, body?.message ?? 'Không lưu được giá vào BE')
}

let seq = 3000
const canRead = (s: Session) => can(s, 'product:read')
const canWrite = (s: Session) => can(s, 'price-book:update')
const FORBIDDEN = () => apiError(403, 'FORBIDDEN', 'Bạn không có quyền thiết lập giá')
const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])

/** Đọc bộ lọc dòng giá từ query string (bảng) hoặc object body (áp công thức). */
function rowFilter(get: (k: string) => string | null): PriceRowFilter {
  return {
    codes: list(get('codes')),
    code: get('code') ?? '',
    name: get('name') ?? '',
    categoryIds: list(get('categoryIds')),
    stock: priceStockFilterSchema.catch('all').parse(get('stock') ?? 'all'),
    priceOp: priceCompareOpSchema.optional().catch(undefined).parse(get('priceOp') ?? undefined),
    priceCompare: priceCompareBaseSchema.optional().catch(undefined).parse(get('priceCompare') ?? undefined),
    branchId: get('branchId'),
    bookIds: list(get('bookIds')),
  }
}

const nameTaken = (name: string, exceptId?: string) =>
  store.priceBooks.some((b) => b.id !== exceptId && b.name.trim().toLowerCase() === name.trim().toLowerCase())

export const priceBookHandlers = [
  http.get('/api/price-books', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canRead(auth.session)) return FORBIDDEN()
    return HttpResponse.json(store.priceBooks.map(withItemCount))
  }),

  http.get('/api/price-books/rows', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canRead(auth.session)) return FORBIDDEN()
    const url = new URL(request.url)
    const rows = buildPriceRows(rowFilter((k) => url.searchParams.get(k)))
    return HttpResponse.json(
      paginate(rows, Number(url.searchParams.get('page') ?? 1), Number(url.searchParams.get('pageSize') ?? 15))
    )
  }),

  // Danh sách người bán cho tab "Phạm vi áp dụng" — chỉ {id, fullName}, không cần quyền user:read
  // (vẫn phải giới hạn được bảng giá theo nhân viên khi thiếu user:read).
  http.get('/api/price-books/sellers', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canWrite(auth.session)) return FORBIDDEN()
    return HttpResponse.json(
      store.users.filter(isUserActive).map((u) => ({ id: u.id, fullName: u.fullName }))
    )
  }),

  // Cho POS: chỉ bảng đang áp dụng được cho (chi nhánh, người đăng nhập), kèm toàn bộ giá.
  http.get('/api/price-books/applicable', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const branchId = new URL(request.url).searchParams.get('branchId') ?? ''
    const books = store.priceBooks
      .filter((b) => priceBookUnavailableReason(b, branchId, auth.user.id) === null)
      .map((b) => ({ ...withItemCount(b), items: bookItemsOf(b.id) }))
    return HttpResponse.json(books)
  }),

  http.post('/api/price-books', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canWrite(auth.session)) return FORBIDDEN()
    const parsed = priceBookInputSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const { reapplyFormula: _ignored, ...input } = parsed.data
    if (nameTaken(input.name)) return apiError(409, 'DUPLICATE_NAME', 'Tên bảng giá đã tồn tại')
    const book = { ...input, name: input.name.trim(), id: `pb-${++seq}`, createdAt: new Date().toISOString() }
    store.priceBooks.push(book)
    return HttpResponse.json(withItemCount(book), { status: 201 })
  }),

  // Đặt TRƯỚC PUT /:id để MSW không hiểu "general-price" là id.
  http.put('/api/price-books/general-price', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canWrite(auth.session)) return FORBIDDEN()
    const parsed = setGeneralPriceSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Giá không hợp lệ', parsed.error.issues)
    const conv = store.drugUnitConversions.find(
      (c) => c.drugId === parsed.data.drugId && c.unitId === parsed.data.unitId
    )
    if (!conv) return apiError(400, 'INVALID_UNIT', 'Đơn vị không thuộc hàng này')
    // Giá chung = salePrice của BE (user quyết, đợt 3): ghi xuyên trước, BE từ chối thì không đổi store.
    if (isRealDomain('product')) {
      const failed = await writeGeneralPriceToBe(request, parsed.data.drugId, conv.unitId, parsed.data.price)
      if (failed) return failed
    }
    conv.sellPrice = parsed.data.price
    return HttpResponse.json({ ok: true })
  }),

  http.put('/api/price-books/:id', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canWrite(auth.session)) return FORBIDDEN()
    const book = store.priceBooks.find((b) => b.id === params.id)
    if (!book) return apiError(404, 'NOT_FOUND', 'Không tìm thấy bảng giá')
    const parsed = priceBookInputSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    const { reapplyFormula, ...input } = parsed.data
    if (input.formula?.base === book.id) return apiError(400, 'INVALID_FORMULA', 'Không lấy chính bảng này làm giá gốc')
    if (nameTaken(input.name, book.id)) return apiError(409, 'DUPLICATE_NAME', 'Tên bảng giá đã tồn tại')
    // formula: undefined phải XOÁ công thức cũ → gán thẳng, không spread giữ lại.
    Object.assign(book, { ...input, name: input.name.trim(), formula: input.formula })
    if (reapplyFormula && input.formula) {
      const branchId = new URL(request.url).searchParams.get('branchId')
      for (const item of bookItemsOf(book.id)) {
        const base = basePriceFor(input.formula.base, branchId, item.drugId, item.unitId)
        if (base !== null) item.price = applyFormula(input.formula, base)
      }
    }
    return HttpResponse.json(withItemCount(book))
  }),

  http.delete('/api/price-books/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canWrite(auth.session)) return FORBIDDEN()
    const idx = store.priceBooks.findIndex((b) => b.id === params.id)
    if (idx < 0) return apiError(404, 'NOT_FOUND', 'Không tìm thấy bảng giá')
    store.priceBooks.splice(idx, 1)
    store.priceBookItems = store.priceBookItems.filter((i) => i.priceBookId !== params.id)
    // Bảng khác lấy bảng này làm giá gốc → bỏ công thức đó (gốc không còn).
    for (const b of store.priceBooks) if (b.formula?.base === params.id) b.formula = undefined
    return HttpResponse.json({ ok: true })
  }),

  http.put('/api/price-books/:id/items', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canWrite(auth.session)) return FORBIDDEN()
    if (!store.priceBooks.some((b) => b.id === params.id)) return apiError(404, 'NOT_FOUND', 'Không tìm thấy bảng giá')
    const parsed = setBookItemSchema.safeParse(await request.json())
    if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Giá không hợp lệ', parsed.error.issues)
    const { drugId, unitId, price } = parsed.data
    if (!store.drugUnitConversions.some((c) => c.drugId === drugId && c.unitId === unitId)) {
      return apiError(400, 'INVALID_UNIT', 'Đơn vị không thuộc hàng này')
    }
    setBookItemPrice(String(params.id), drugId, unitId, price)
    return HttpResponse.json({ ok: true })
  }),

  // Thêm/cập nhật mọi dòng khớp bộ lọc theo công thức của bảng. Body = bộ lọc như query của /rows.
  http.post('/api/price-books/:id/apply-formula', async ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!canWrite(auth.session)) return FORBIDDEN()
    const book = store.priceBooks.find((b) => b.id === params.id)
    if (!book) return apiError(404, 'NOT_FOUND', 'Không tìm thấy bảng giá')
    if (!book.formula) return apiError(400, 'NO_FORMULA', 'Bảng giá chưa có công thức')
    const body = (await request.json()) as Record<string, string | undefined>
    const f = rowFilter((k) => body[k] ?? null)
    let count = 0
    for (const row of buildPriceRows({ ...f, bookIds: [] })) {
      const base = basePriceFor(book.formula.base, f.branchId, row.drugId, row.unitId)
      if (base === null) continue
      setBookItemPrice(book.id, row.drugId, row.unitId, applyFormula(book.formula, base))
      count++
    }
    return HttpResponse.json({ count })
  }),
]
