import { http, HttpResponse } from 'msw'
import { apiError } from '@/mocks/lib/crud-handlers'
import { matchesText } from '@/mocks/lib/paginate'
import { requireAuth } from './auth'
import { mockGoods, mockMappings, mockNotes, mockPairs } from './interaction-catalog'

/** Mock tra thuốc - thuốc trên dữ liệu minh hoạ của danh mục tương tác. */
const RANK: Record<string, number> = { Major: 3, Moderate: 2, Minor: 1, Unknown: 0 }

type Mapping = (typeof mockMappings)[number]

const idsOf = (m: Mapping) => m.ingredients.flatMap((i) => (i.ddinterId ? [i.ddinterId] : []))

function interactionsBetween(selected: Mapping, other: Mapping) {
  const own = idsOf(selected)
  const theirs = idsOf(other)
  return mockPairs.flatMap((p) => {
    const forward = own.includes(p.ddinterIdA) && theirs.includes(p.ddinterIdB)
    const backward = own.includes(p.ddinterIdB) && theirs.includes(p.ddinterIdA)
    if (!forward && !backward) return []
    const noteKey = [p.ddinterIdA, p.ddinterIdB].sort().join('|')
    return [
      {
        ingredientA: forward ? p.drugA : p.drugB,
        ingredientB: forward ? p.drugB : p.drugA,
        level: p.level,
        interaction: p.interaction,
        management: p.management,
        noteKey,
        note: mockNotes.get(`PAIR:${noteKey}`) ?? null,
      },
    ]
  })
}

export const interactionDrugPairHandlers = [
  http.get('/api/interaction-catalog/drug-pairs', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    const url = new URL(request.url)
    const selected = mockMappings.find((m) => m.registrationNumber === url.searchParams.get('registrationNumber'))
    if (!selected) return apiError(400, 'RECORD_NOT_FOUND', 'Thuốc không có trong dữ liệu ánh xạ')
    const goodsOnly = url.searchParams.get('goodsOnly') === 'true'
    const search = url.searchParams.get('search') ?? ''
    const level = url.searchParams.get('level')
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1))
    const limit = Math.max(1, Number(url.searchParams.get('limit') ?? 10))
    const all = mockMappings
      .filter((m) => m !== selected && (!goodsOnly || mockGoods.has(m.registrationNumber)))
      .filter((m) => !search || matchesText(`${m.registrationNumber} ${m.drugName}`, search))
      .flatMap((m) => {
        const interactions = interactionsBetween(selected, m).sort((a, b) => RANK[b.level] - RANK[a.level])
        if (!interactions.length) return []
        return [
          {
            registrationNumber: m.registrationNumber,
            drugName: m.drugName,
            level: interactions[0].level,
            interactions,
            products: goodsOnly ? (mockGoods.get(m.registrationNumber) ?? []) : [],
          },
        ]
      })
      .filter((h) => !level || h.level === level)
      .sort((a, b) => RANK[b.level] - RANK[a.level] || a.drugName.localeCompare(b.drugName))
    return HttpResponse.json({
      drug: { ...selected, inGoods: mockGoods.has(selected.registrationNumber) },
      hits: all.slice((page - 1) * limit, page * limit),
      total: all.length,
      page,
      totalPages: Math.ceil(all.length / limit),
      limit,
    })
  }),
]
