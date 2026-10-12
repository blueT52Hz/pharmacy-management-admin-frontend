import { http, HttpResponse } from 'msw'
import type { NationalDrugRow, NationalSearchField } from '@/api/contract'
import { matchesText, paginate } from '@/mocks/lib/paginate'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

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
      .map((n) => ({ ...n, linkedDrugId: linked.get(n.nationalDrugId) }))
      .filter((n) => !q || pick(n).some((f) => matchesText(f, q)))
    return HttpResponse.json(
      paginate(rows, Number(url.searchParams.get('page') ?? 1), Number(url.searchParams.get('pageSize') ?? 15))
    )
  }),
]
