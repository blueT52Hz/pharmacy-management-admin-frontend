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
