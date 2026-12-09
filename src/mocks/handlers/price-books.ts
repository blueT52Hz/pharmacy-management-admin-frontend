import { http, HttpResponse } from 'msw'
import { setGeneralPriceSchema } from '@/api/contract'
import { can } from '@/lib/authz'
import { toBeUnits } from '@/api/adapters/be-product-payload'
import { isRealDomain } from '@/api/real-domains'
import { apiError } from '@/mocks/lib/crud-handlers'
import { beError } from '@/mocks/lib/be-error'
import { paginate } from '@/mocks/lib/paginate'
import { buildGroupedPriceRows, buildPriceRows, type PriceRowFilter } from '@/mocks/domain/price-book-rows'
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

/** Khớp BE: đọc bảng giá chung cần `product:read`, sửa giá chung cần `price-book:update`. */
const FORBIDDEN = () => apiError(403, 'FORBIDDEN', 'Không có quyền thiết lập giá')
const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])

/** Query hợp lệ của rows/grouped-rows (như BE: trường lạ → 400). */
const ALLOWED_QUERY = new Set(['codes', 'code', 'name', 'categoryIds', 'page', 'pageSize'])

function parseRowsQuery(url: URL) {
  const unknown = [...url.searchParams.keys()].filter((k) => !ALLOWED_QUERY.has(k))
  if (unknown.length) return { error: apiError(400, 'VALIDATION_ERROR', `Tham số không hợp lệ: ${unknown.join(', ')}`) }
  const get = (k: string) => url.searchParams.get(k)
  const filter: PriceRowFilter = {
    codes: list(get('codes')),
    code: get('code') ?? '',
    name: get('name') ?? '',
    categoryIds: list(get('categoryIds')),
  }
  return { filter, page: Number(get('page') ?? 1), pageSize: Number(get('pageSize') ?? 15) }
}

export const priceBookHandlers = [
  http.get('/api/price-books/rows', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'product:read')) return FORBIDDEN()
    const q = parseRowsQuery(new URL(request.url))
    if (q.error) return q.error
    return HttpResponse.json(paginate(buildPriceRows(q.filter), q.page, q.pageSize))
  }),

  http.get('/api/price-books/grouped-rows', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'product:read')) return FORBIDDEN()
    const q = parseRowsQuery(new URL(request.url))
    if (q.error) return q.error
    return HttpResponse.json(paginate(buildGroupedPriceRows(q.filter), q.page, q.pageSize))
  }),

  http.put('/api/price-books/general-price', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'price-book:update')) return FORBIDDEN()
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
]
