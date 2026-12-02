import { http, HttpResponse } from 'msw'
import { can } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText } from '@/mocks/lib/paginate'
import { requireAuth } from './auth'

/**
 * Mock danh mục tương tác thuốc (domain `interaction-catalog`): vài dòng minh hoạ + ghi chú trong bộ nhớ, đủ để thử
 * tìm/lọc/phân trang và xung đột phiên bản (1807). BE thật có 235 nghìn cặp; mock không mô phỏng cỡ đó.
 */
type Kind = 'DRUG' | 'PAIR' | 'DISEASE' | 'FOOD' | 'MAPPING'
interface Note { content: string; version: number; updatedById: string; updatedByName: string; updatedAt: string; stale: boolean }

const drugs = [
  { ddinterId: 'DDInter1', name: 'Abacavir' },
  { ddinterId: 'DDInter2', name: 'Warfarin' },
  { ddinterId: 'DDInter3', name: 'Aspirin' },
]
const pairs = [
  { id: 1, ddinterIdA: 'DDInter2', drugA: 'Warfarin', ddinterIdB: 'DDInter3', drugB: 'Aspirin', level: 'Major', interaction: 'Tăng nguy cơ chảy máu.', management: 'Tránh phối hợp hoặc theo dõi INR.' },
  { id: 2, ddinterIdA: 'DDInter1', drugA: 'Abacavir', ddinterIdB: 'DDInter2', drugB: 'Warfarin', level: 'Unknown', interaction: null, management: null },
]
const diseases = [
  { id: 1, drugId: 'DDInter1', drugName: 'Abacavir', severity: 'Major', diseaseName: 'Bệnh gan', description: 'Nhiễm độc gan.', references: null },
]
const foods = [
  { id: 1, drugId: 'DDInter2', drugName: 'Warfarin', severity: 'Moderate', foodName: 'rau bina', description: 'Vitamin K làm giảm tác dụng.', management: 'Giữ lượng ăn ổn định.', mechanism: null, references: null },
]

const mappings = [
  {
    registrationNumber: 'VD-1-10',
    drugName: 'Warfarin 5mg',
    ingredients: [
      { order: 1, name: 'Warfarin', ddinterId: 'DDInter2', ddinterDrug: 'Warfarin', needsReview: false },
      { order: 2, name: 'Vitamin K', ddinterId: null, ddinterDrug: null, needsReview: true },
    ],
  },
  {
    registrationNumber: 'VN-2-20',
    drugName: 'Thuốc lạ',
    ingredients: [
      { order: 1, name: 'Cao dược liệu', ddinterId: null, ddinterDrug: null, needsReview: false },
    ],
  },
  {
    registrationNumber: 'VD-3-30',
    drugName: 'Aspirin 81mg',
    ingredients: [
      { order: 1, name: 'Acid acetylsalicylic', ddinterId: 'DDInter3', ddinterDrug: 'Aspirin', needsReview: false },
    ],
  },
]

/** Số đăng ký minh hoạ đang có trong hàng hoá. */
export const mockGoods = new Map([
  ['VD-1-10', [{ code: 'SP000001', name: 'Warfarin 5mg (hộp 3 vỉ)' }]],
  ['VD-3-30', [{ code: 'SP000002', name: 'Aspirin 81mg (hộp 10 vỉ)' }]],
])
export { mappings as mockMappings, pairs as mockPairs }

const noteKeyOf = {
  drugs: (r: (typeof drugs)[number]) => r.ddinterId,
  pairs: (r: (typeof pairs)[number]) => [r.ddinterIdA, r.ddinterIdB].sort().join('|'),
  diseases: (r: (typeof diseases)[number]) => `${r.drugId}|${r.diseaseName}|1`,
  foods: (r: (typeof foods)[number]) => `${r.drugId}|${r.foodName}|1`,
  mappings: (r: (typeof mappings)[number]) => r.registrationNumber,
}
const searchText = {
  drugs: (r: (typeof drugs)[number]) => `${r.name} ${r.ddinterId}`,
  pairs: (r: (typeof pairs)[number]) => `${r.drugA} ${r.drugB}`,
  diseases: (r: (typeof diseases)[number]) => `${r.drugName} ${r.diseaseName}`,
  foods: (r: (typeof foods)[number]) => `${r.drugName} ${r.foodName}`,
  mappings: (r: (typeof mappings)[number]) =>
    `${r.registrationNumber} ${r.drugName} ${r.ingredients.map((i) => i.name ?? '').join(' ')}`,
}
const levelOf = (r: object) => ('level' in r ? (r.level as string) : 'severity' in r ? (r.severity as string) : undefined)
/** Lọc tab ánh xạ theo trạng thái (cùng quy ước với BE, tính trên tất cả hoạt chất của thuốc). */
const mappingStatusOk = (r: (typeof mappings)[number], status: string) =>
  status === 'MATCHED'
    ? r.ingredients.every((i) => i.ddinterId !== null)
    : status === 'UNMATCHED'
      ? r.ingredients.some((i) => i.ddinterId === null)
      : status === 'REVIEW'
        ? r.ingredients.some((i) => i.needsReview)
        : true

const notes = new Map<string, Note>()
export { notes as mockNotes }
let noteSeq = 0
const noteIds = new Map<string, string>()
const idOf = (key: string) => {
  if (!noteIds.has(key)) noteIds.set(key, `note-${++noteSeq}`)
  return noteIds.get(key)!
}
const mapKey = (kind: Kind, key: string) => `${kind}:${key}`

function list<R extends object>(tab: keyof typeof noteKeyOf, kind: Kind, rows: R[]) {
  return http.get(`/api/interaction-catalog/${tab}`, ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const url = new URL(request.url)
    const search = url.searchParams.get('search') ?? ''
    const level = url.searchParams.get('level')
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1))
    const limit = Math.max(1, Number(url.searchParams.get('limit') ?? 10))
    const goodsOnly = url.searchParams.get('goodsOnly') === 'true'
    const filtered = rows.filter(
      (r) =>
        (!goodsOnly || tab !== 'mappings' || mockGoods.has((r as (typeof mappings)[number]).registrationNumber)) &&
        (!search || matchesText((searchText[tab] as (x: R) => string)(r), search)) &&
        (!level || (tab === 'mappings' ? mappingStatusOk(r as (typeof mappings)[number], level) : levelOf(r) === level))
    )
    const hits = filtered.slice((page - 1) * limit, page * limit).map((r) => {
      const noteKey = (noteKeyOf[tab] as (x: R) => string)(r)
      return { ...r, noteKey, note: notes.get(mapKey(kind, noteKey)) ?? null }
    })
    return HttpResponse.json({ hits, total: filtered.length, page, totalPages: Math.ceil(filtered.length / limit), limit })
  })
}

export const interactionCatalogHandlers = [
  list('drugs', 'DRUG', drugs),
  list('pairs', 'PAIR', pairs),
  list('diseases', 'DISEASE', diseases),
  list('foods', 'FOOD', foods),
  list('mappings', 'MAPPING', mappings),
  http.put('/api/interaction-catalog/notes', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'interaction-note:update')) return apiError(403, 'PERMISSION_DENIED', 'Bạn không có quyền sửa ghi chú')
    const body = (await request.json()) as { kind: Kind; refKey: string; content: string; expectedVersion: number }
    const key = mapKey(body.kind, body.refKey)
    const current = notes.get(key)
    if ((current?.version ?? 0) !== body.expectedVersion) {
      return apiError(400, 'INTERACTION_NOTE_CONFLICT', `Ghi chú vừa được ${current?.updatedByName ?? 'người khác'} sửa, hãy tải lại để xem bản mới nhất`)
    }
    const content = body.content.trim()
    if (content === '') {
      notes.delete(key)
      return new HttpResponse(null, { status: 200 })
    }
    const next: Note = {
      content,
      version: (current?.version ?? 0) + 1,
      updatedById: auth.user.id,
      updatedByName: auth.user.fullName,
      updatedAt: new Date().toISOString(),
      stale: false,
    }
    notes.set(key, next)
    return HttpResponse.json(next)
  }),
]

// Một ghi chú mất liên kết (minh hoạ): khoá không trỏ tới dòng nào của dữ liệu mock.
notes.set('PAIR:DDInter8|DDInter9', {
  content: 'Ghi chú cũ của một cặp không còn trong dữ liệu.',
  version: 1,
  updatedById: 'u1',
  updatedByName: 'Quản trị viên',
  updatedAt: '2026-11-20T08:00:00.000Z',
  stale: false,
})

const aliveKeys = () =>
  new Set([
    ...drugs.map((r) => mapKey('DRUG', noteKeyOf.drugs(r))),
    ...pairs.map((r) => mapKey('PAIR', noteKeyOf.pairs(r))),
    ...diseases.map((r) => mapKey('DISEASE', noteKeyOf.diseases(r))),
    ...foods.map((r) => mapKey('FOOD', noteKeyOf.foods(r))),
    ...mappings.map((r) => mapKey('MAPPING', noteKeyOf.mappings(r))),
  ])
const orphans = () => {
  const alive = aliveKeys()
  return [...notes.entries()].filter(([k]) => !alive.has(k))
}

/** Kênh hỗ trợ (nhãn + link) trong bộ nhớ; FE tự vẽ QR từ link. */
let supportLinks: { id: string; label: string; url: string }[] = []

export const supportLinkHandlers = [
  http.get('/api/support-links', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(supportLinks)
  }),
  http.put('/api/support-links', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'system-setting:update')) return apiError(403, 'PERMISSION_DENIED', 'Bạn không có quyền đổi kênh hỗ trợ')
    const { items } = (await request.json()) as { items: { label: string; url: string }[] }
    if (items.length > 6) return apiError(400, 'HTTP_BAD_REQUEST', 'Tối đa 6 kênh hỗ trợ')
    const urls = new Set<string>()
    for (const it of items) {
      if (!/^https?:\/\/[^\s/]+/.test(it.url.trim())) return apiError(400, 'HTTP_BAD_REQUEST', 'Link phải bắt đầu bằng http:// hoặc https://')
      if (urls.has(it.url.trim())) return apiError(400, 'HTTP_BAD_REQUEST', `Link bị trùng: ${it.url.trim()}`)
      urls.add(it.url.trim())
    }
    supportLinks = items.map((it, i) => ({ id: `sl-${i}-${Date.now()}`, label: it.label.trim(), url: it.url.trim() }))
    return HttpResponse.json(supportLinks)
  }),
]

export const orphanNoteHandlers = [
  http.get('/api/interaction-catalog/orphan-notes', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'interaction-note:update')) return apiError(403, 'PERMISSION_DENIED', 'Bạn không có quyền xem ghi chú mất liên kết')
    const url = new URL(request.url)
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1))
    const limit = Math.max(1, Number(url.searchParams.get('limit') ?? 10))
    const all = orphans()
    const hits = all.slice((page - 1) * limit, page * limit).map(([k, n]) => {
      const [kind, ...rest] = k.split(':')
      return { id: idOf(k), kind, refKey: rest.join(':'), content: n.content, version: n.version, updatedByName: n.updatedByName, updatedAt: n.updatedAt }
    })
    return HttpResponse.json({ hits, total: all.length, page, totalPages: Math.ceil(all.length / limit), limit })
  }),
  http.delete('/api/interaction-catalog/orphan-notes/:id', ({ request, params }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'interaction-note:update')) return apiError(403, 'PERMISSION_DENIED', 'Bạn không có quyền xoá ghi chú')
    const found = orphans().find(([k]) => idOf(k) === params.id)
    if (!found) return apiError(400, 'RECORD_NOT_FOUND', 'Ghi chú không tồn tại')
    const expected = Number(new URL(request.url).searchParams.get('expectedVersion'))
    if (found[1].version !== expected) return apiError(400, 'INTERACTION_NOTE_CONFLICT', `Ghi chú vừa được ${found[1].updatedByName} sửa, hãy tải lại để xem bản mới nhất`)
    notes.delete(found[0])
    return HttpResponse.json(null)
  }),
]
