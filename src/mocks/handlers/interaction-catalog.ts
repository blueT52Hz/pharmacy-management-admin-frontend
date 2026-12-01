import { http, HttpResponse } from 'msw'
import { can } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText } from '@/mocks/lib/paginate'
import { requireAuth } from './auth'

/**
 * Mock danh mục tương tác thuốc (domain `interaction-catalog`): vài dòng minh hoạ + ghi chú trong bộ nhớ, đủ để thử
 * tìm/lọc/phân trang và xung đột phiên bản (1807). BE thật có 235 nghìn cặp; mock không mô phỏng cỡ đó.
 */
type Kind = 'DRUG' | 'PAIR' | 'DISEASE' | 'FOOD'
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

const noteKeyOf = {
  drugs: (r: (typeof drugs)[number]) => r.ddinterId,
  pairs: (r: (typeof pairs)[number]) => [r.ddinterIdA, r.ddinterIdB].sort().join('|'),
  diseases: (r: (typeof diseases)[number]) => `${r.drugId}|${r.diseaseName}|1`,
  foods: (r: (typeof foods)[number]) => `${r.drugId}|${r.foodName}|1`,
}
const searchText = {
  drugs: (r: (typeof drugs)[number]) => `${r.name} ${r.ddinterId}`,
  pairs: (r: (typeof pairs)[number]) => `${r.drugA} ${r.drugB}`,
  diseases: (r: (typeof diseases)[number]) => `${r.drugName} ${r.diseaseName}`,
  foods: (r: (typeof foods)[number]) => `${r.drugName} ${r.foodName}`,
}
const levelOf = (r: object) => ('level' in r ? (r.level as string) : 'severity' in r ? (r.severity as string) : undefined)

const notes = new Map<string, Note>()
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
    const filtered = rows.filter(
      (r) =>
        (!search || matchesText((searchText[tab] as (x: R) => string)(r), search)) &&
        (!level || levelOf(r) === level)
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

// Một ghi chú không còn dòng gốc (minh hoạ): khoá không trỏ tới dòng nào của dữ liệu mock.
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
  ])
const orphans = () => {
  const alive = aliveKeys()
  return [...notes.entries()].filter(([k]) => !alive.has(k))
}

/** Ảnh QR Zalo tuỳ chỉnh (data URL) trong bộ nhớ; null = dùng ảnh mặc định của FE. */
let customQr: { dataUrl: string; updatedAt: string } | null = null
const qrInfo = () => ({ hasCustom: customQr !== null, updatedAt: customQr?.updatedAt ?? null })

export const supportQrHandlers = [
  http.get('/api/support-qr', () => HttpResponse.json(qrInfo())),
  http.get('/api/support-qr/image', () => {
    if (!customQr) return apiError(400, 'RECORD_NOT_FOUND', 'Chưa có ảnh QR tuỳ chỉnh')
    const [head, b64] = customQr.dataUrl.split(',')
    const type = /data:([^;]+)/.exec(head)?.[1] ?? 'image/png'
    return new HttpResponse(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': type } })
  }),
  http.put('/api/support-qr', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'system-setting:update')) return apiError(403, 'PERMISSION_DENIED', 'Bạn không có quyền đổi ảnh QR')
    const { dataUrl } = (await request.json()) as { dataUrl: string }
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(dataUrl)) return apiError(400, 'HTTP_BAD_REQUEST', 'Ảnh phải là tệp PNG, JPEG hoặc WEBP')
    customQr = { dataUrl, updatedAt: new Date().toISOString() }
    return HttpResponse.json(qrInfo())
  }),
  http.delete('/api/support-qr', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'system-setting:update')) return apiError(403, 'PERMISSION_DENIED', 'Bạn không có quyền đổi ảnh QR')
    customQr = null
    return HttpResponse.json(qrInfo())
  }),
]

export const orphanNoteHandlers = [
  http.get('/api/interaction-catalog/orphan-notes', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    if (!can(auth.session, 'interaction-note:update')) return apiError(403, 'PERMISSION_DENIED', 'Bạn không có quyền xem ghi chú không còn dòng gốc')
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
