import { http, HttpResponse } from 'msw'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

export const unitHandlers = [
  http.get('/api/units', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(store.units)
  }),
]
