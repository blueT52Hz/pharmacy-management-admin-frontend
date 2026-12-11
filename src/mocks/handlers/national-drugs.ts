import { http, HttpResponse, passthrough } from 'msw'
import type { LeafletLevel, NationalDrugRow, NationalSearchField } from '@/api/contract'
import { matchesText, paginate } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

const LEVEL_ORDER: LeafletLevel[] = ['EXTRACTED', 'ATTACHED', 'NONE']

/** Mock: cấp độ HDSD xoay vòng theo thứ tự seed để thấy đủ ba cấp trên UI. */
export const mockLeafletLevel = (index: number): LeafletLevel => LEVEL_ORDER[index % 3]

/** Lọc theo `leafletLevels` (nối dấu phẩy) rồi, nếu `leafletPriority`, xếp EXTRACTED > ATTACHED > NONE (ổn định). */
export function applyLeafletQuery(rows: NationalDrugRow[], priority: boolean, levels: string): NationalDrugRow[] {
  const wanted = levels.split(',').filter(Boolean)
  const kept = wanted.length ? rows.filter((r) => wanted.includes(r.leafletLevel ?? 'NONE')) : rows
  if (!priority) return kept
  const rank = (r: NationalDrugRow) => LEVEL_ORDER.indexOf(r.leafletLevel ?? 'NONE')
  return [...kept].sort((a, b) => rank(a) - rank(b))
}

const LEAFLET_FIELDS_MOCK = {
  dosageFormText: 'Viên nén', packagingSpec: 'Hộp 10 vỉ x 10 viên', indications: 'Giảm đau, hạ sốt.\nĐau đầu, đau răng.',
  contraindications: 'Quá mẫn với thành phần của thuốc.', dosage: 'Người lớn: 1 viên/lần, 3 lần/ngày.',
  sideEffects: 'Hiếm: ban da, buồn nôn.', warnings: 'Thận trọng với người suy gan, suy thận.',
  storage: 'Nơi khô, dưới 30°C.', interactions: 'Thận trọng khi dùng cùng thuốc chống đông.',
  pregnancyLactation: 'Hỏi ý kiến bác sĩ trước khi dùng.', overdose: 'Rửa dạ dày, điều trị triệu chứng.', shelfLife: '36 tháng',
}

/** Chi tiết thuốc (chế độ không BE): cùng cấu trúc `GET /drug/:id`; `id` là mã DQG của dòng. */
export function mockCatalogDrugDetail(n: NationalDrugRow, index: number) {
  const level = mockLeafletLevel(index)
  return {
    id: n.nationalDrugId, code: n.nationalDrugId, name: n.name, ingredients: n.activeIngredient, strength: n.strength,
    registrationNumber: n.registrationNumber, manufacturerName: n.manufacturerName ?? null,
    countryOfOrigin: n.countryOfOrigin ?? null, route: 'Uống', isPrescription: false, specialControlType: 0,
    source: 'DQG', drugGroup: 'Thuốc hóa dược', registeredAt: '2023-05-10', registrationExpiresAt: '2028-05-10',
    oldRegistrationNumber: null, status: 'ACTIVE', syncedAt: '2026-12-01T03:00:00.000Z', leafletLevel: level,
    units: [
      { position: 1, code: 'VIEN', name: n.unitName ?? 'Viên', gtin: null },
      { position: 2, code: 'HOP', name: 'Hộp', gtin: '08936000000017' },
    ],
    leaflet:
      level === 'NONE' ? null
        : { version: 1, attachedAt: '2026-11-20T02:00:00.000Z', fields: level === 'EXTRACTED' ? LEAFLET_FIELDS_MOCK : Object.fromEntries(Object.keys(LEAFLET_FIELDS_MOCK).map((k) => [k, null])) },
    products: n.nationalDrugId && store.drugs.some((d) => d.nationalDrugId === n.nationalDrugId)
      ? store.drugs.filter((d) => d.nationalDrugId === n.nationalDrugId).map((d) => ({ id: d.id, code: d.id, name: d.name, packagingSpec: null, status: 'ACTIVE' }))
      : [],
    _count: { packagings: 2 },
  }
}

/** Màn tra cứu danh mục Dược quốc gia (chỉ đọc). Picker vẫn dùng endpoint mảng cũ. */
export const nationalDrugHandlers = [
  http.get('/api/national-drugs', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const url = new URL(request.url)
    const q = url.searchParams.get('q') ?? ''
    const field = (url.searchParams.get('searchField') ?? 'name') as NationalSearchField
    const pick = (n: NationalDrugRow) =>
      field === 'registration' ? [n.registrationNumber]
        : field === 'generic' ? [n.activeIngredient, n.strength]
        : field === 'manufacturer' ? [n.manufacturerName ?? '']
        : [n.name, n.nationalDrugId]
    const linked = new Map(store.drugs.filter((d) => d.nationalDrugId).map((d) => [d.nationalDrugId!, d.id]))
    const rows: NationalDrugRow[] = store.dqgNationalDrugs
      .map((n, i) => ({ ...n, linkedDrugId: linked.get(n.nationalDrugId), leafletLevel: mockLeafletLevel(i) }))
      .filter((n) => !q || pick(n).some((f) => matchesText(f, q)))
    const result = applyLeafletQuery(
      rows,
      url.searchParams.get('leafletPriority') === 'true',
      url.searchParams.get('leafletLevels') ?? ''
    )
    return HttpResponse.json(
      paginate(result, Number(url.searchParams.get('page') ?? 1), Number(url.searchParams.get('pageSize') ?? 15))
    )
  }),
  http.get('/api/drug/:id', ({ request, params }) => {
    // Id không phải mã DQG mock (vd. id thuốc của domain `product` đang chạy BE thật) -> để request đi tiếp tới BE.
    const index = store.dqgNationalDrugs.findIndex((n) => n.nationalDrugId === params.id)
    if (index < 0) return passthrough()
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(mockCatalogDrugDetail(store.dqgNationalDrugs[index], index))
  }),
]
