import { http, HttpResponse } from 'msw'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

export const lotHandlers = [
  // Lô thuộc về thuốc, không thuộc chi nhánh — chỉ là danh mục tra cứu,
  // tồn theo chi nhánh nằm ở /api/stock (có kiểm quyền chi nhánh).
  http.get('/api/lots', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const drugId = new URL(request.url).searchParams.get('drugId')
    const lots = store.lots
      .filter((l) => !drugId || l.drugId === drugId)
      .sort((a, b) => a.expDate.localeCompare(b.expDate))
    return HttpResponse.json(lots)
  }),
]
